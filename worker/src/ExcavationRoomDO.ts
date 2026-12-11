/**
 * T5.2 — Durable Object `ExcavationRoomDO` (Co-op 2–4 Players).
 * Uses Cloudflare WebSocket Hibernation API (`ctx.acceptWebSocket`) for low idle cost.
 * Authoritatively manages deterministic `(chapterId, siteSeed)` + compact `WorldOp[]` log
 * and Instanced Chest Loot (`chest_award` broadcast to ALL connected teammates).
 */

import { DurableObject } from 'cloudflare:workers';
import type {
  ActiveToolId,
  ChapterId,
  ChestTier,
  EquipmentLevel,
  QualityGrade,
  Vec3Tuple,
  WorldOp,
} from '../../src/types/game';

export const MAX_ROOM_PLAYERS = 4;
export const MAX_WORLD_OPS = 5000;
const ROOM_IDLE_CLEANUP_MS = 30 * 60 * 1000; // 30 minutes
const MAX_CLAY_CLEAN_PER_PACKET = 40;
const CHEST_MIN_INTEGRITY = 20;
const PICKAXE_CHEST_DAMAGE = 20;
const BOMB_CHEST_DAMAGE = 40;

export interface ChestSharedState {
  id: string;
  tier: ChestTier;
  position: Vec3Tuple;
  clayRemaining: number;
  integrity: number;
  bufferTriggered: boolean;
  extracted: boolean;
}

export interface RemotePlayerSummary {
  playerId: string;
  displayName: string;
  pickaxeLevel: EquipmentLevel;
  colorIndex: number;
  isHost: boolean;
}

export interface RoomSessionState {
  code: string;
  chapterId: ChapterId;
  siteSeed: number;
  hostId: string;
  seq: number;
  ops: WorldOp[];
  chests: Record<string, ChestSharedState>;
  createdAt: number;
  lastActivityAt: number;
}

export type ClientToServerMsg =
  | { type: 'hello'; playerId: string; displayName: string; pickaxeLevel: EquipmentLevel }
  | {
      type: 'pose';
      pos: Vec3Tuple;
      yaw: number;
      pitch: number;
      activeTool: ActiveToolId;
      swinging: boolean;
      flashlightOn: boolean;
    }
  | { type: 'op'; clientOpId: string; op: Exclude<WorldOp, { type: 'chest_extracted' }> };

export type ServerToClientMsg =
  | {
      type: 'room_snapshot';
      code: string;
      chapterId: ChapterId;
      siteSeed: number;
      hostId: string;
      seq: number;
      ops: WorldOp[];
      chests: Record<string, ChestSharedState>;
      players: RemotePlayerSummary[];
    }
  | { type: 'op_broadcast'; clientOpId?: string; actorId: string; op: WorldOp }
  | {
      type: 'pose_update';
      playerId: string;
      pos: Vec3Tuple;
      yaw: number;
      pitch: number;
      activeTool: ActiveToolId;
      swinging: boolean;
      flashlightOn: boolean;
    }
  | { type: 'chest_update'; chest: ChestSharedState }
  | {
      type: 'chest_award';
      op: Extract<WorldOp, { type: 'chest_extracted' }>;
      chapterId: ChapterId;
      extractedBy: string;
    }
  | { type: 'player_joined'; player: RemotePlayerSummary }
  | { type: 'player_left'; playerId: string }
  | { type: 'error'; code: string; message: string };

interface SocketAttachment {
  playerId: string;
  displayName: string;
  pickaxeLevel: EquipmentLevel;
  colorIndex: number;
}

function gradeFromIntegrity(integrity: number): QualityGrade {
  if (integrity >= 90) return 'S';
  if (integrity >= 60) return 'A';
  return 'B';
}

export class ExcavationRoomDO extends DurableObject {
  private room: RoomSessionState | null = null;

  private async ensureLoaded(): Promise<RoomSessionState | null> {
    if (this.room) return this.room;
    const stored = await this.ctx.storage.get<RoomSessionState>('room');
    if (stored) {
      this.room = stored;
    }
    return this.room;
  }

  private async persistRoom(): Promise<void> {
    if (!this.room) return;
    this.room.lastActivityAt = Date.now();
    await this.ctx.storage.put('room', this.room);
  }

  private getConnectedPlayers(): RemotePlayerSummary[] {
    if (!this.room) return [];
    const sockets = this.ctx.getWebSockets();
    const list: RemotePlayerSummary[] = [];
    for (const ws of sockets) {
      const att = ws.deserializeAttachment() as SocketAttachment | null;
      if (!att) continue;
      list.push({
        playerId: att.playerId,
        displayName: att.displayName,
        pickaxeLevel: att.pickaxeLevel,
        colorIndex: att.colorIndex,
        isHost: att.playerId === this.room.hostId,
      });
    }
    return list;
  }

  private pickFreeColorIndex(): number {
    const used = new Set<number>();
    for (const ws of this.ctx.getWebSockets()) {
      const att = ws.deserializeAttachment() as SocketAttachment | null;
      if (att) used.add(att.colorIndex);
    }
    for (let i = 0; i < MAX_ROOM_PLAYERS; i++) {
      if (!used.has(i)) return i;
    }
    return 0;
  }

  private broadcast(msg: ServerToClientMsg, excludeWs?: WebSocket): void {
    const raw = JSON.stringify(msg);
    for (const ws of this.ctx.getWebSockets()) {
      if (excludeWs && ws === excludeWs) continue;
      try {
        ws.send(raw);
      } catch {
        // Ignore dead socket; webSocketClose will clean up
      }
    }
  }

  private sendTo(ws: WebSocket, msg: ServerToClientMsg): void {
    try {
      ws.send(JSON.stringify(msg));
    } catch {
      // Ignore closed socket
    }
  }

  override async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    // Internal room creation endpoint called by Worker router
    if (url.pathname === '/init' && request.method === 'POST') {
      const body = (await request.json()) as {
        code: string;
        chapterId: ChapterId;
        siteSeed: number;
        hostId: string;
        initialChests?: ChestSharedState[];
      };

      const chests: Record<string, ChestSharedState> = {};
      if (Array.isArray(body.initialChests)) {
        for (const c of body.initialChests) {
          chests[c.id] = {
            id: c.id,
            tier: c.tier,
            position: [c.position[0], c.position[1], c.position[2]],
            clayRemaining: 100,
            integrity: 100,
            bufferTriggered: false,
            extracted: false,
          };
        }
      }

      const now = Date.now();
      this.room = {
        code: body.code,
        chapterId: body.chapterId,
        siteSeed: body.siteSeed,
        hostId: body.hostId,
        seq: 0,
        ops: [],
        chests,
        createdAt: now,
        lastActivityAt: now,
      };
      await this.persistRoom();
      await this.ctx.storage.setAlarm(now + ROOM_IDLE_CLEANUP_MS);

      return Response.json({
        ok: true,
        roomCode: this.room.code,
        chapterId: this.room.chapterId,
        siteSeed: this.room.siteSeed,
      });
    }

    // Room metadata probe (used by REST validation)
    if (url.pathname === '/info' && request.method === 'GET') {
      const room = await this.ensureLoaded();
      if (!room) {
        return Response.json({ exists: false }, { status: 404 });
      }
      return Response.json({
        exists: true,
        code: room.code,
        chapterId: room.chapterId,
        siteSeed: room.siteSeed,
        playerCount: this.ctx.getWebSockets().length,
        maxPlayers: MAX_ROOM_PLAYERS,
      });
    }

    // WebSocket upgrade for Co-op players
    if (request.headers.get('Upgrade')?.toLowerCase() === 'websocket') {
      const room = await this.ensureLoaded();
      if (!room) {
        return Response.json({ error: 'Không tìm thấy phòng khai quật.' }, { status: 404 });
      }

      const currentSockets = this.ctx.getWebSockets();
      const playerId = (url.searchParams.get('playerId') || crypto.randomUUID()).slice(0, 64);
      const displayName = (url.searchParams.get('name') || 'Nhà Khảo Cổ').trim().slice(0, 24) || 'Nhà Khảo Cổ';
      const pickaxeRaw = Number(url.searchParams.get('pickaxeLevel') ?? '1');
      const pickaxeLevel = (
        Number.isInteger(pickaxeRaw) && pickaxeRaw >= 1 && pickaxeRaw <= 5 ? pickaxeRaw : 1
      ) as EquipmentLevel;

      // Close stale duplicate socket from the same playerId on reconnect
      for (const existing of currentSockets) {
        const att = existing.deserializeAttachment() as SocketAttachment | null;
        if (att?.playerId === playerId) {
          try {
            existing.close(4002, 'Reconnected from another session');
          } catch {
            // ignore
          }
        }
      }

      const activeCount = this.ctx.getWebSockets().filter((ws) => {
        const att = ws.deserializeAttachment() as SocketAttachment | null;
        return att?.playerId !== playerId;
      }).length;

      if (activeCount >= MAX_ROOM_PLAYERS) {
        const pair = new WebSocketPair();
        const [client, server] = Object.values(pair);
        server.accept();
        server.close(4001, 'Phòng đã đủ 4 người');
        return new Response(null, { status: 101, webSocket: client });
      }

      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair);
      const attachment: SocketAttachment = {
        playerId,
        displayName,
        pickaxeLevel,
        colorIndex: this.pickFreeColorIndex(),
      };

      this.ctx.acceptWebSocket(server);
      server.serializeAttachment(attachment);

      // Cancel idle cleanup while players are active
      await this.ctx.storage.deleteAlarm();

      const summary: RemotePlayerSummary = {
        playerId: attachment.playerId,
        displayName: attachment.displayName,
        pickaxeLevel: attachment.pickaxeLevel,
        colorIndex: attachment.colorIndex,
        isHost: attachment.playerId === room.hostId,
      };

      // Send authoritative room snapshot immediately to joiner
      this.sendTo(server, {
        type: 'room_snapshot',
        code: room.code,
        chapterId: room.chapterId,
        siteSeed: room.siteSeed,
        hostId: room.hostId,
        seq: room.seq,
        ops: room.ops,
        chests: room.chests,
        players: this.getConnectedPlayers(),
      });

      // Notify existing teammates
      this.broadcast({ type: 'player_joined', player: summary }, server);

      return new Response(null, { status: 101, webSocket: client });
    }

    return new Response('Not Found', { status: 404 });
  }

  override async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    if (typeof message !== 'string') return;
    const room = await this.ensureLoaded();
    if (!room) return;

    const att = ws.deserializeAttachment() as SocketAttachment | null;
    if (!att) return;

    let msg: ClientToServerMsg;
    try {
      msg = JSON.parse(message) as ClientToServerMsg;
    } catch {
      this.sendTo(ws, { type: 'error', code: 'BAD_JSON', message: 'Invalid message payload.' });
      return;
    }

    if (msg.type === 'hello') {
      const nextName = msg.displayName.trim().slice(0, 24) || att.displayName;
      const nextLv = (
        Number.isInteger(msg.pickaxeLevel) && msg.pickaxeLevel >= 1 && msg.pickaxeLevel <= 5
          ? msg.pickaxeLevel
          : att.pickaxeLevel
      ) as EquipmentLevel;
      const updated: SocketAttachment = {
        ...att,
        displayName: nextName,
        pickaxeLevel: nextLv,
      };
      ws.serializeAttachment(updated);
      this.broadcast(
        {
          type: 'player_joined',
          player: {
            playerId: updated.playerId,
            displayName: updated.displayName,
            pickaxeLevel: updated.pickaxeLevel,
            colorIndex: updated.colorIndex,
            isHost: updated.playerId === room.hostId,
          },
        },
        ws,
      );
      return;
    }

    if (msg.type === 'pose') {
      this.broadcast(
        {
          type: 'pose_update',
          playerId: att.playerId,
          pos: msg.pos,
          yaw: msg.yaw,
          pitch: msg.pitch,
          activeTool: msg.activeTool,
          swinging: Boolean(msg.swinging),
          flashlightOn: Boolean(msg.flashlightOn),
        },
        ws,
      );
      return;
    }

    if (msg.type === 'op') {
      await this.handleWorldOp(ws, att, room, msg.clientOpId, msg.op);
    }
  }

  private async handleWorldOp(
    _ws: WebSocket,
    att: SocketAttachment,
    room: RoomSessionState,
    clientOpId: string,
    rawOp: Exclude<WorldOp, { type: 'chest_extracted' }>,
  ): Promise<void> {
    // Handle authoritative chest mutations
    if (rawOp.type === 'chest_damage') {
      const chest = this.ensureChestEntry(room, rawOp.chestId);
      if (chest.extracted) return;

      if (rawOp.source === 'pickaxe') {
        if (!chest.bufferTriggered) {
          chest.bufferTriggered = true;
          // Buffer Safety: 1st pickaxe hit causes 0 integrity damage
        } else {
          chest.integrity = Math.max(CHEST_MIN_INTEGRITY, chest.integrity - PICKAXE_CHEST_DAMAGE);
        }
      } else {
        chest.integrity = Math.max(CHEST_MIN_INTEGRITY, chest.integrity - BOMB_CHEST_DAMAGE);
      }

      const seqOp: WorldOp = { ...rawOp, seq: ++room.seq };
      this.appendOp(room, seqOp);
      await this.persistRoom();

      this.broadcast({ type: 'op_broadcast', clientOpId, actorId: att.playerId, op: seqOp });
      this.broadcast({ type: 'chest_update', chest });
      return;
    }

    if (rawOp.type === 'chest_clean') {
      const chest = this.ensureChestEntry(room, rawOp.chestId);
      if (chest.extracted) return;

      const clampedDelta = Math.max(0, Math.min(MAX_CLAY_CLEAN_PER_PACKET, rawOp.deltaClay));
      chest.clayRemaining = Math.max(0, chest.clayRemaining - clampedDelta);

      const cleanOp: WorldOp = {
        seq: ++room.seq,
        type: 'chest_clean',
        chestId: rawOp.chestId,
        deltaClay: clampedDelta,
      };
      this.appendOp(room, cleanOp);

      this.broadcast({ type: 'op_broadcast', clientOpId, actorId: att.playerId, op: cleanOp });
      this.broadcast({ type: 'chest_update', chest });

      // Atomic Instanced Chest Loot Trigger: EVERY connected teammate gets an independent chest!
      if (chest.clayRemaining <= 0 && !chest.extracted) {
        chest.extracted = true;
        const grade = gradeFromIntegrity(chest.integrity);
        const extractedOp: Extract<WorldOp, { type: 'chest_extracted' }> = {
          seq: ++room.seq,
          type: 'chest_extracted',
          chestId: chest.id,
          tier: chest.tier,
          integrity: chest.integrity,
          grade,
        };
        this.appendOp(room, extractedOp);
        await this.persistRoom();

        this.broadcast({
          type: 'chest_award',
          op: extractedOp,
          chapterId: room.chapterId,
          extractedBy: att.displayName,
        });
      } else {
        await this.persistRoom();
      }
      return;
    }

    // Standard deterministic world op (carve, ladder, illuminator, spray, bomb)
    const seqOp: WorldOp = { ...rawOp, seq: ++room.seq };
    this.appendOp(room, seqOp);
    await this.persistRoom();

    this.broadcast({
      type: 'op_broadcast',
      clientOpId,
      actorId: att.playerId,
      op: seqOp,
    });
  }

  private ensureChestEntry(room: RoomSessionState, chestId: string): ChestSharedState {
    if (!room.chests[chestId]) {
      // Fallback if room was created without pre-seeded chest list
      const inferredTier: ChestTier = chestId.includes('royal')
        ? 'royal_chest'
        : chestId.includes('rare')
          ? 'rare_chest'
          : 'common_chest';
      room.chests[chestId] = {
        id: chestId,
        tier: inferredTier,
        position: [0, 0, 0],
        clayRemaining: 100,
        integrity: 100,
        bufferTriggered: false,
        extracted: false,
      };
    }
    return room.chests[chestId];
  }

  private appendOp(room: RoomSessionState, op: WorldOp): void {
    room.ops.push(op);
    if (room.ops.length > MAX_WORLD_OPS) {
      room.ops.splice(0, room.ops.length - MAX_WORLD_OPS);
    }
  }

  override async webSocketClose(ws: WebSocket): Promise<void> {
    const att = ws.deserializeAttachment() as SocketAttachment | null;
    if (att) {
      this.broadcast({ type: 'player_left', playerId: att.playerId }, ws);
    }
    if (this.ctx.getWebSockets().length === 0) {
      await this.ctx.storage.setAlarm(Date.now() + ROOM_IDLE_CLEANUP_MS);
    }
  }

  override async webSocketError(ws: WebSocket): Promise<void> {
    await this.webSocketClose(ws);
  }

  override async alarm(): Promise<void> {
    if (this.ctx.getWebSockets().length === 0) {
      this.room = null;
      await this.ctx.storage.deleteAll();
    }
  }
}

/**
 * T5.3 — Co-op 2–4 Players WebSocket Client + Cloud Save & Leaderboard REST Client.
 * Gracefully degrades to offline Solo play when VITE_API_BASE_URL is unconfigured or offline.
 */

import { getChapter } from '../data/chapters';
import { useGameStore, type CoopPeerSummary } from '../store/useGameStore';
import { worldRuntime } from '../store/worldRuntime';
import type {
  ActiveToolId,
  ChapterId,
  ChestTier,
  PlayerProgress,
  Vec3Tuple,
  WorldOp,
} from '../types/game';

export interface LeaderboardEntry {
  rank: number;
  displayName: string;
  artifactCount: number;
  sGradeCount: number;
  kp: number;
  updatedAt: number;
}

interface ChestSharedState {
  id: string;
  tier: ChestTier;
  position: Vec3Tuple;
  clayRemaining: number;
  integrity: number;
  bufferTriggered: boolean;
  extracted: boolean;
}

type ServerToClientMsg =
  | {
      type: 'room_snapshot';
      code: string;
      chapterId: ChapterId;
      siteSeed: number;
      hostId: string;
      seq: number;
      ops: WorldOp[];
      chests: Record<string, ChestSharedState>;
      players: CoopPeerSummary[];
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
  | { type: 'player_joined'; player: CoopPeerSummary }
  | { type: 'player_left'; playerId: string }
  | { type: 'error'; code: string; message: string };

const IDENTITY_STORAGE_KEY = 'geovault_player_identity_v1';
const POSE_INTERVAL_MS = 55; // ~18 Hz
const CLOUD_SAVE_DEBOUNCE_MS = 5000;
const RECONNECT_DELAYS_MS = [1000, 2000, 4000, 8000];

interface LocalIdentity {
  playerId: string;
  authToken: string;
  displayName: string;
}

function getApiBaseUrl(): string {
  const raw = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim() ?? '';
  if (raw) return raw.replace(/\/+$/, '');
  if (import.meta.env.VITE_SAME_ORIGIN_API === 'true' && typeof window !== 'undefined') {
    return window.location.origin.replace(/\/+$/, '');
  }
  return '';
}

function getWsBaseUrl(): string {
  const explicit = (import.meta.env.VITE_WS_BASE_URL as string | undefined)?.trim() ?? '';
  if (explicit) return explicit.replace(/\/+$/, '');
  const api = getApiBaseUrl();
  if (!api) return '';
  return api.replace(/^http:/i, 'ws:').replace(/^https:/i, 'wss:');
}

function makeUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `gv_${Math.random().toString(36).slice(2)}_${Date.now().toString(36)}`;
}

function loadOrCreateIdentity(): LocalIdentity {
  try {
    const raw = localStorage.getItem(IDENTITY_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LocalIdentity>;
      if (parsed.playerId && parsed.authToken) {
        return {
          playerId: parsed.playerId,
          authToken: parsed.authToken,
          displayName: parsed.displayName || 'Nhà Khảo Cổ',
        };
      }
    }
  } catch {
    // ignore storage errors
  }

  const created: LocalIdentity = {
    playerId: makeUuid(),
    authToken: `${makeUuid()}-${makeUuid()}`,
    displayName: 'Nhà Khảo Cổ',
  };
  try {
    localStorage.setItem(IDENTITY_STORAGE_KEY, JSON.stringify(created));
  } catch {
    // ignore
  }
  return created;
}

class CoopClient {
  private identity: LocalIdentity;
  private ws: WebSocket | null = null;
  private roomCode: string | null = null;
  private lastAppliedSeq = 0;
  private pendingClientOpIds = new Set<string>();
  private reconnectAttempt = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private cloudSaveTimer: ReturnType<typeof setTimeout> | null = null;
  private manualDisconnect = false;
  private lastPoseSentAt = 0;
  private lastPose: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    pitch: number;
    tool: ActiveToolId;
    swinging: boolean;
    flashlightOn: boolean;
  } | null = null;

  constructor() {
    this.identity = loadOrCreateIdentity();
    useGameStore.getState().setDisplayName(this.identity.displayName);

    worldRuntime.localOpHandler = (op) => {
      this.sendLocalOp(op);
    };
  }

  isBackendConfigured(): boolean {
    return getApiBaseUrl().length > 0;
  }

  getIdentity(): LocalIdentity {
    return this.identity;
  }

  setDisplayName(name: string): void {
    const clean = name.trim().slice(0, 24) || 'Nhà Khảo Cổ';
    this.identity = { ...this.identity, displayName: clean };
    try {
      localStorage.setItem(IDENTITY_STORAGE_KEY, JSON.stringify(this.identity));
    } catch {
      // ignore
    }
    useGameStore.getState().setDisplayName(clean);

    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(
        JSON.stringify({
          type: 'hello',
          playerId: this.identity.playerId,
          displayName: clean,
          pickaxeLevel: useGameStore.getState().equipment.pickaxeLevel,
        }),
      );
    }
  }

  async createRoom(chapterId: ChapterId, siteSeed?: number): Promise<{ ok: boolean; roomCode?: string; error?: string }> {
    const api = getApiBaseUrl();
    if (!api) {
      return {
        ok: false,
        error: 'Chưa cấu hình VITE_API_BASE_URL (Cloudflare Worker). Bạn vẫn có thể chơi Chơi Đơn 100% offline!',
      };
    }

    const seed = siteSeed ?? Math.floor(100000 + Math.random() * 899999);
    // Pre-generate deterministic chests on client so DO has authoritative chest states immediately
    worldRuntime.initSite(chapterId, seed);
    const initialChests: ChestSharedState[] = worldRuntime.buriedChests.map((c) => ({
      id: c.id,
      tier: c.tier,
      position: [...c.position],
      clayRemaining: c.clayRemaining,
      integrity: c.integrity,
      bufferTriggered: c.bufferTriggered,
      extracted: c.extracted,
    }));

    try {
      const res = await fetch(`${api}/api/rooms`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chapterId,
          siteSeed: seed,
          hostId: this.identity.playerId,
          initialChests,
        }),
      });
      const data = (await res.json()) as { roomCode?: string; error?: string };
      if (!res.ok || !data.roomCode) {
        return { ok: false, error: data.error || 'Không thể tạo phòng Co-op.' };
      }
      await this.joinRoom(data.roomCode);
      return { ok: true, roomCode: data.roomCode };
    } catch {
      return { ok: false, error: 'Không thể kết nối máy chủ Co-op. Kiểm tra mạng hoặc Worker.' };
    }
  }

  async joinRoom(rawCode: string): Promise<{ ok: boolean; error?: string }> {
    const code = rawCode.trim().toUpperCase();
    if (code.length !== 6) {
      return { ok: false, error: 'Mã phòng phải gồm đúng 6 ký tự.' };
    }
    const wsBase = getWsBaseUrl();
    if (!wsBase) {
      return {
        ok: false,
        error: 'Chưa cấu hình VITE_API_BASE_URL / VITE_WS_BASE_URL cho máy chủ Co-op.',
      };
    }

    this.closeSocketOnly();
    this.manualDisconnect = false;
    this.roomCode = code;
    this.lastAppliedSeq = 0;
    this.reconnectAttempt = 0;

    useGameStore.getState().setCoopState({
      status: 'connecting',
      roomCode: code,
      errorMessage: null,
    });

    this.openWebSocket(code);
    return { ok: true };
  }

  leaveRoom(): void {
    this.manualDisconnect = true;
    this.clearReconnectTimer();
    this.closeSocketOnly();
    this.roomCode = null;
    this.lastAppliedSeq = 0;
    this.pendingClientOpIds.clear();
    worldRuntime.remotePlayers.clear();

    useGameStore.getState().setCoopState({
      status: 'solo',
      roomCode: null,
      hostId: null,
      peers: [],
      peerIds: [],
      errorMessage: null,
    });
  }

  sendLocalOp(op: Exclude<WorldOp, { type: 'chest_extracted' }>): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    const clientOpId = makeUuid();
    this.pendingClientOpIds.add(clientOpId);
    if (this.pendingClientOpIds.size > 256) {
      const oldest = this.pendingClientOpIds.values().next().value;
      if (oldest) this.pendingClientOpIds.delete(oldest);
    }
    this.ws.send(JSON.stringify({ type: 'op', clientOpId, op }));
  }

  sendPoseIfNeeded(
    pos: Vec3Tuple,
    yaw: number,
    pitch: number,
    activeTool: ActiveToolId,
    swinging: boolean,
    flashlightOn: boolean,
  ): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    const now = performance.now();
    if (now - this.lastPoseSentAt < POSE_INTERVAL_MS) return;

    const prev = this.lastPose;
    if (prev) {
      const distSq =
        (pos[0] - prev.x) * (pos[0] - prev.x) +
        (pos[1] - prev.y) * (pos[1] - prev.y) +
        (pos[2] - prev.z) * (pos[2] - prev.z);
      const rotDelta = Math.abs(yaw - prev.yaw) + Math.abs(pitch - prev.pitch);
      if (
        distSq < 0.0004 &&
        rotDelta < 0.02 &&
        prev.tool === activeTool &&
        prev.swinging === swinging &&
        prev.flashlightOn === flashlightOn
      ) {
        return;
      }
    }

    this.lastPoseSentAt = now;
    this.lastPose = {
      x: pos[0],
      y: pos[1],
      z: pos[2],
      yaw,
      pitch,
      tool: activeTool,
      swinging,
      flashlightOn,
    };

    this.ws.send(
      JSON.stringify({
        type: 'pose',
        pos: [
          Math.round(pos[0] * 100) / 100,
          Math.round(pos[1] * 100) / 100,
          Math.round(pos[2] * 100) / 100,
        ],
        yaw: Math.round(yaw * 1000) / 1000,
        pitch: Math.round(pitch * 1000) / 1000,
        activeTool,
        swinging,
        flashlightOn,
      }),
    );
  }

  scheduleCloudSave(): void {
    if (!this.isBackendConfigured()) return;
    if (this.cloudSaveTimer) clearTimeout(this.cloudSaveTimer);
    this.cloudSaveTimer = setTimeout(() => {
      this.cloudSaveTimer = null;
      void this.syncCloudSaveNow();
    }, CLOUD_SAVE_DEBOUNCE_MS);
  }

  async syncCloudSaveNow(): Promise<{ ok: boolean; updatedAt?: number; error?: string }> {
    const api = getApiBaseUrl();
    if (!api) {
      return { ok: false, error: 'Chưa cấu hình máy chủ Cloud Save (VITE_API_BASE_URL).' };
    }

    const s = useGameStore.getState();
    const progress: PlayerProgress = {
      rf: s.rf,
      kp: s.kp,
      unlockedChapters: s.unlockedChapters,
      currentChapter: s.currentChapter,
      currentSiteSeed: s.currentSiteSeed,
      equipment: s.equipment,
      consumables: s.consumables,
      chestBag: s.chestBag,
      museum: s.museum,
      hintedChestId: s.hintedChestId,
    };

    try {
      const res = await fetch(`${api}/api/save`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'X-Player-Id': this.identity.playerId,
          'X-Player-Token': this.identity.authToken,
        },
        body: JSON.stringify({
          displayName: this.identity.displayName,
          progress,
          clientUpdatedAt: s.coop.lastCloudSavedAt ?? 0,
          schemaVersion: 1,
        }),
      });

      if (res.status === 409) {
        const conflictData = (await res.json()) as {
          serverProgress?: PlayerProgress;
          serverUpdatedAt?: number;
        };
        if (conflictData.serverProgress) {
          useGameStore.getState().applyCloudProgress(conflictData.serverProgress);
        }
        useGameStore.getState().setCoopState({
          lastCloudSavedAt: conflictData.serverUpdatedAt ?? Date.now(),
        });
        return { ok: true, updatedAt: conflictData.serverUpdatedAt };
      }

      const data = (await res.json()) as { ok?: boolean; updatedAt?: number; error?: string };
      if (!res.ok) {
        return { ok: false, error: data.error || 'Lỗi đồng bộ Cloud Save.' };
      }

      const ts = data.updatedAt ?? Date.now();
      useGameStore.getState().setCoopState({ lastCloudSavedAt: ts });
      return { ok: true, updatedAt: ts };
    } catch {
      return { ok: false, error: 'Không thể kết nối Cloud Save. Tiến trình vẫn an toàn ở máy cục bộ.' };
    }
  }

  async fetchLeaderboard(limit = 30): Promise<{ entries: LeaderboardEntry[]; error?: string }> {
    const api = getApiBaseUrl();
    if (!api) {
      return {
        entries: [],
        error: 'Chưa kết nối máy chủ Cloudflare Worker (VITE_API_BASE_URL).',
      };
    }
    try {
      const res = await fetch(`${api}/api/leaderboard?limit=${limit}`);
      const data = (await res.json()) as { entries?: LeaderboardEntry[]; error?: string };
      if (!res.ok) {
        return { entries: [], error: data.error || 'Không thể tải bảng xếp hạng.' };
      }
      return { entries: data.entries ?? [] };
    } catch {
      return { entries: [], error: 'Không thể kết nối Bảng Xếp Hạng.' };
    }
  }

  private openWebSocket(code: string): void {
    const wsBase = getWsBaseUrl();
    const pickaxeLevel = useGameStore.getState().equipment.pickaxeLevel;
    const params = new URLSearchParams({
      playerId: this.identity.playerId,
      name: this.identity.displayName,
      pickaxeLevel: String(pickaxeLevel),
    });
    const url = `${wsBase}/api/rooms/${encodeURIComponent(code)}/ws?${params.toString()}`;
    const socket = new WebSocket(url);
    this.ws = socket;

    socket.onopen = () => {
      this.reconnectAttempt = 0;
      useGameStore.getState().setCoopState({
        status: 'connected',
        roomCode: code,
        errorMessage: null,
      });
    };

    socket.onmessage = (ev) => {
      if (typeof ev.data !== 'string') return;
      try {
        const msg = JSON.parse(ev.data) as ServerToClientMsg;
        this.handleServerMessage(msg);
      } catch {
        // ignore malformed packets
      }
    };

    socket.onclose = (ev) => {
      if (this.ws === socket) {
        this.ws = null;
      }
      if (this.manualDisconnect) return;

      if (ev.code === 4001) {
        useGameStore.getState().setCoopState({
          status: 'solo',
          roomCode: null,
          errorMessage: 'Phòng đã đầy (tối đa 4 người).',
        });
        return;
      }

      if (this.reconnectAttempt < RECONNECT_DELAYS_MS.length && this.roomCode) {
        const delay = RECONNECT_DELAYS_MS[this.reconnectAttempt++];
        useGameStore.getState().setCoopState({
          status: 'reconnecting',
          errorMessage: `Mất kết nối — đang thử nối lại (${this.reconnectAttempt}/${RECONNECT_DELAYS_MS.length})...`,
        });
        this.clearReconnectTimer();
        this.reconnectTimer = setTimeout(() => {
          if (this.roomCode && !this.manualDisconnect) {
            this.openWebSocket(this.roomCode);
          }
        }, delay);
      } else {
        worldRuntime.remotePlayers.clear();
        useGameStore.getState().setCoopState({
          status: 'solo',
          roomCode: null,
          peers: [],
          peerIds: [],
          errorMessage: 'Đã chuyển về Chơi Đơn an toàn (tiến trình và Rương được giữ nguyên).',
        });
      }
    };
  }

  private handleServerMessage(msg: ServerToClientMsg): void {
    const store = useGameStore.getState();

    switch (msg.type) {
      case 'room_snapshot': {
        // Load exact deterministic site if not already on this (chapterId, siteSeed)
        if (
          worldRuntime.voxelWorld.chapterId !== msg.chapterId ||
          worldRuntime.voxelWorld.siteSeed !== msg.siteSeed ||
          this.lastAppliedSeq === 0
        ) {
          worldRuntime.initSite(msg.chapterId, msg.siteSeed);
          this.lastAppliedSeq = 0;
        }

        // Deterministic replay of all ops > lastAppliedSeq
        for (const op of msg.ops) {
          const opSeq = op.seq ?? 0;
          if (opSeq > this.lastAppliedSeq) {
            worldRuntime.applyWorldOp(op);
            this.lastAppliedSeq = opSeq;
          }
        }

        // Sync authoritative chest states
        for (const chest of worldRuntime.buriedChests) {
          const auth = msg.chests[chest.id];
          if (auth) {
            chest.clayRemaining = auth.clayRemaining;
            chest.integrity = auth.integrity;
            chest.bufferTriggered = auth.bufferTriggered;
            chest.extracted = auth.extracted;
          }
        }
        worldRuntime.worldEntitiesVersion++;

        // Populate peers (excluding self from remotePlayers 3D map)
        worldRuntime.remotePlayers.clear();
        for (const p of msg.players) {
          if (p.playerId === this.identity.playerId) continue;
          worldRuntime.remotePlayers.set(p.playerId, {
            playerId: p.playerId,
            displayName: p.displayName,
            pickaxeLevel: p.pickaxeLevel,
            colorIndex: p.colorIndex,
            position: [...worldRuntime.spawnPoint],
            yaw: 0,
            pitch: 0,
            activeTool: 'pickaxe',
            swinging: false,
            flashlightOn: true,
            updatedAtMs: performance.now(),
          });
        }

        store.setCoopState({
          status: 'connected',
          roomCode: msg.code,
          hostId: msg.hostId,
          peers: msg.players,
          peerIds: msg.players
            .filter((p) => p.playerId !== this.identity.playerId)
            .map((p) => p.playerId),
          errorMessage: null,
        });
        break;
      }

      case 'op_broadcast': {
        const opSeq = msg.op.seq ?? 0;
        if (opSeq > 0 && opSeq <= this.lastAppliedSeq) return;
        if (opSeq > this.lastAppliedSeq) this.lastAppliedSeq = opSeq;

        if (msg.clientOpId && this.pendingClientOpIds.has(msg.clientOpId)) {
          this.pendingClientOpIds.delete(msg.clientOpId);
          return; // Already applied optimistically on local client
        }

        worldRuntime.applyWorldOp(msg.op);
        if (msg.op.type === 'carve') {
          const pp = worldRuntime.playerPhysics.position;
          const dx = msg.op.x - pp[0];
          const dy = msg.op.y - pp[1];
          const dz = msg.op.z - pp[2];
          if (dx * dx + dy * dy + dz * dz < 18 * 18) {
            const chapter = getChapter(worldRuntime.voxelWorld.chapterId);
            worldRuntime.pushFx({
              kind: 'debris',
              position: [msg.op.x, msg.op.y, msg.op.z],
              colorHex: chapter.palette.ancient_limestone,
              count: 6,
            });
            worldRuntime.pushAudio({ kind: 'dig_carve', stratumId: 'ancient_limestone' });
          }
        }
        break;
      }

      case 'pose_update': {
        if (msg.playerId === this.identity.playerId) return;
        const existing = worldRuntime.remotePlayers.get(msg.playerId);
        if (existing) {
          existing.position[0] = msg.pos[0];
          existing.position[1] = msg.pos[1];
          existing.position[2] = msg.pos[2];
          existing.yaw = msg.yaw;
          existing.pitch = msg.pitch;
          existing.activeTool = msg.activeTool;
          existing.swinging = msg.swinging;
          existing.flashlightOn = msg.flashlightOn;
          existing.updatedAtMs = performance.now();
        }
        break;
      }

      case 'chest_update': {
        const chest = worldRuntime.buriedChests.find((c) => c.id === msg.chest.id);
        if (chest) {
          chest.clayRemaining = msg.chest.clayRemaining;
          chest.integrity = msg.chest.integrity;
          chest.bufferTriggered = msg.chest.bufferTriggered;
          chest.extracted = msg.chest.extracted;
          worldRuntime.worldEntitiesVersion++;
        }
        break;
      }

      case 'chest_award': {
        const awardSeq = msg.op.seq ?? 0;
        if (awardSeq > this.lastAppliedSeq) {
          this.lastAppliedSeq = awardSeq;
        }
        worldRuntime.applyWorldOp(msg.op);
        // INSTANCED CHEST LOOT: every teammate gets an independent UnopenedChestItem!
        store.receiveInstancedChestAward(
          {
            uid: `coop_${msg.op.chestId}_${makeUuid().slice(0, 8)}`,
            chapterId: msg.chapterId,
            tier: msg.op.tier,
            integrity: msg.op.integrity,
            grade: msg.op.grade,
          },
          msg.extractedBy,
        );
        break;
      }

      case 'player_joined': {
        const currentPeers = store.coop.peers.filter((p) => p.playerId !== msg.player.playerId);
        const nextPeers = [...currentPeers, msg.player];
        if (msg.player.playerId !== this.identity.playerId) {
          const prevPose = worldRuntime.remotePlayers.get(msg.player.playerId);
          worldRuntime.remotePlayers.set(msg.player.playerId, {
            playerId: msg.player.playerId,
            displayName: msg.player.displayName,
            pickaxeLevel: msg.player.pickaxeLevel,
            colorIndex: msg.player.colorIndex,
            position: prevPose ? [...prevPose.position] : [...worldRuntime.spawnPoint],
            yaw: prevPose?.yaw ?? 0,
            pitch: prevPose?.pitch ?? 0,
            activeTool: prevPose?.activeTool ?? 'pickaxe',
            swinging: false,
            flashlightOn: true,
            updatedAtMs: performance.now(),
          });
        }
        store.setCoopState({
          peers: nextPeers,
          peerIds: nextPeers
            .filter((p) => p.playerId !== this.identity.playerId)
            .map((p) => p.playerId),
        });
        break;
      }

      case 'player_left': {
        worldRuntime.remotePlayers.delete(msg.playerId);
        const nextPeers = store.coop.peers.filter((p) => p.playerId !== msg.playerId);
        store.setCoopState({
          peers: nextPeers,
          peerIds: nextPeers
            .filter((p) => p.playerId !== this.identity.playerId)
            .map((p) => p.playerId),
        });
        break;
      }

      case 'error': {
        store.setCoopState({ errorMessage: msg.message });
        break;
      }
    }
  }

  private closeSocketOnly(): void {
    if (this.ws) {
      try {
        this.ws.close(1000, 'Client leave');
      } catch {
        // ignore
      }
      this.ws = null;
    }
  }

  private clearReconnectTimer(): void {
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }
}

export const coopClient = new CoopClient();

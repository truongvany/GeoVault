# Phase M5 Implementation Plan — Cloud Save, Leaderboards & Co-op 2–4 Players (Cloudflare)

> **Milestone:** M5 (`T5.1` → `T5.4`)  
> **Tracks:** Edge Backend (`worker/`) + Network Client (`src/net/`) + Track B (`src/scene/RemotePlayers.tsx`) + Track C (`src/ui/CoopLobbyModal.tsx`)  
> **Source of Truth:** [spec.md](../spec.md), [PLAN.md](../PLAN.md) §3.6, [TASK.md](../TASK.md) M5, [SKILL.md](../SKILL.md) §7  
> **Hard Guardrails:**
> - **Solo Remains 100% Playable Offline:** Cloud Save & Co-op are additive enhancements; network failure must degrade gracefully to local `localStorage` Solo play without losing `chestBag`, `rf`, or `museum`.
> - **Zero Mesh Streaming:** Never send `BufferGeometry` or voxel arrays over WebSocket. Synchronize only deterministic `(chapterId, siteSeed)` + compact `WorldOp` events (`< 60 bytes` each).
> - **Instanced Chest Loot:** One player cleaning a chest awards an independent `UnopenedChestItem` to **every** teammate in the room (2–4 players) — zero loot stealing.
> - **60 FPS Remote Players:** Remote player updates live in `worldRuntime.remotePlayers` (zero Zustand updates at 15–20 Hz) and use **zero** dynamic `SpotLight` / `PointLight` (only emissive headlamp bead).

---

## 1. Task T5.1 — Cloudflare Worker, D1 Schema & Cloud Save / Leaderboard API

### 1.1 Target Files
- `worker/package.json`
- `worker/tsconfig.json`
- `worker/wrangler.jsonc`
- `worker/schema.sql`
- `worker/src/index.ts`

### 1.2 Wrangler Configuration (`worker/wrangler.jsonc`)
```jsonc
{
  "$schema": "node_modules/wrangler/config-schema.json",
  "name": "geovault-api",
  "main": "src/index.ts",
  "compatibility_date": "2026-10-01",
  "d1_databases": [
    {
      "binding": "DB",
      "database_name": "geovault-db",
      "database_id": "<PROVISIONED_D1_ID>"
    }
  ],
  "durable_objects": {
    "bindings": [
      {
        "name": "EXCAVATION_ROOM",
        "class_name": "ExcavationRoomDO"
      }
    ]
  },
  "migrations": [
    {
      "tag": "v1",
      "new_sqlite_classes": ["ExcavationRoomDO"]
    }
  ]
}
```

### 1.3 D1 Relational Schema (`worker/schema.sql`)
```sql
CREATE TABLE IF NOT EXISTS players (
  player_id TEXT PRIMARY KEY,
  auth_token_hash TEXT NOT NULL,       -- SHA-256 of client-generated secret token (prevents ID spoofing)
  display_name TEXT NOT NULL,
  progress_json TEXT NOT NULL,         -- Serialized PlayerProgress snapshot
  rf INTEGER NOT NULL DEFAULT 0,
  kp INTEGER NOT NULL DEFAULT 0,
  artifact_count INTEGER NOT NULL DEFAULT 0,
  s_grade_count INTEGER NOT NULL DEFAULT 0,
  schema_version INTEGER NOT NULL DEFAULT 1,
  updated_at INTEGER NOT NULL,         -- Epoch ms for optimistic concurrency
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS museum_entries (
  player_id TEXT NOT NULL,
  artifact_id TEXT NOT NULL,
  best_grade TEXT NOT NULL CHECK (best_grade IN ('S', 'A', 'B')),
  discovered_count INTEGER NOT NULL DEFAULT 1,
  first_found_at INTEGER NOT NULL,
  PRIMARY KEY (player_id, artifact_id),
  FOREIGN KEY (player_id) REFERENCES players(player_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_players_leaderboard
  ON players (artifact_count DESC, kp DESC, s_grade_count DESC, updated_at ASC);
```

### 1.4 Worker REST & Upgrade Endpoints (`worker/src/index.ts`)
All responses carry clean CORS headers (`Access-Control-Allow-Origin` configurable per env, allowing Vite dev `localhost:5173` & production domain).

| Method & Route | Auth / Input | Behavior & Safety |
| :--- | :--- | :--- |
| `GET /api/health` | Public | Returns `{ ok: true, version: 1, ts }` |
| `GET /api/save` | Headers: `X-Player-Id`, `X-Player-Token` | Verifies `SHA-256(token) === auth_token_hash`; returns `{ progress, updatedAt }` or `404` if new player |
| `PUT /api/save` | Headers + JSON `{ displayName, progress, clientUpdatedAt, schemaVersion }` | Validates JSON size (`< 64 KB`), bounds (`0 <= artifactCount <= 24`, finite `rf/kp`), checks optimistic lock: if existing row has `updated_at > clientUpdatedAt`, returns **`409 Conflict`** with `{ serverProgress, serverUpdatedAt }` so client can safely merge higher progress! Otherwise upserts `players` + `museum_entries` in a single `env.DB.batch([...])` call. |
| `GET /api/leaderboard?limit=50` | Public (`limit` clamped `1..100`) | Queries top players by `artifact_count DESC, kp DESC, s_grade_count DESC`; returns `{ entries: [{ rank, displayName, artifactCount, sGradeCount, kp, updatedAt }] }` with `Cache-Control: public, max-age=30`. |
| `POST /api/rooms` | JSON `{ chapterId, siteSeed, hostId, hostName }` | Generates collision-free 6-char room code from unambiguous alphabet `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` (no `0/O/1/I`), initializes DO stub via internal `/init`, returns `{ roomCode, chapterId, siteSeed }`. |
| `GET /api/rooms/:code/ws` | WebSocket Upgrade + query `?playerId=...&name=...` | Validates 6-char uppercase room code, forwards WebSocket upgrade directly to `env.EXCAVATION_ROOM.get(env.EXCAVATION_ROOM.idFromName(code))`. |

- **Client Sync Policy (`SKILL.md` §7.3):**
  - Debounce `PUT /api/save` by **5 seconds** triggered only by milestone mutations (`openChest`, `upgradeEquipment`, `unlockChapter`, `claimLoreQuizReward`, manual save button) — **NEVER** on every pickaxe swing or position frame.

---

## 2. Task T5.2 — Durable Object `ExcavationRoomDO.ts` (Co-op 2–4 Players)

### 2.1 Target File
- `worker/src/ExcavationRoomDO.ts`

### 2.2 Authoritative Room State
Uses Cloudflare **WebSocket Hibernation API** (`ctx.acceptWebSocket(server)`) for low idle cost and clean lifecycle management:

```ts
export interface ChestSharedState {
  id: string;
  tier: ChestTier;
  position: [number, number, number];
  clayRemaining: number;     // 100 -> 0
  integrity: number;         // 20 -> 100
  bufferTriggered: boolean;
  extracted: boolean;
}

export interface RoomSessionState {
  code: string;
  chapterId: ChapterId;
  siteSeed: number;
  hostId: string;
  seq: number;
  ops: WorldOp[];                              // Capped at MAX_OPS = 5000
  chests: Record<string, ChestSharedState>;    // Authoritative chest status
  createdAt: number;
  lastActivityAt: number;
}
```
- **Initialization:** On `/init`, `ExcavationRoomDO` accepts `{ code, chapterId, siteSeed, hostId, initialChests }` (or imports shared Track A deterministic `generateChestsForSeed(chapterId, siteSeed)` directly since Track A has zero Three.js/DOM dependencies — huge architectural payoff of the 3-Track boundary!).
- **Capacity & Cleanup:** Max **4 concurrent players** (`MAX_PLAYERS = 4`). Rejects 5th joiner with close code `4001 ("Phòng đã đủ 4 người")`. Schedules DO `alarm()` for `+30 minutes` whenever room drops to 0 active sockets to purge stale storage cleanly.

### 2.3 Compact Wire Protocol (`Client ↔ ExcavationRoomDO`)

#### Client → Server Messages (Aligned with `WorldOp` in `src/types/game.ts`)
```ts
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
```

#### Server → Client Messages
```ts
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
  | { type: 'pose_update'; playerId: string; pos: Vec3Tuple; yaw: number; pitch: number; activeTool: ActiveToolId; swinging: boolean; flashlightOn: boolean }
  | { type: 'chest_update'; chest: ChestSharedState }
  | {
      type: 'chest_award'; // INSTANCED CHEST LOOT — broadcast to ALL connected clients!
      op: Extract<WorldOp, { type: 'chest_extracted' }>;
      chapterId: ChapterId;
      extractedBy: string;
    }
  | { type: 'player_joined'; player: RemotePlayerSummary }
  | { type: 'player_left'; playerId: string }
  | { type: 'error'; code: string; message: string };
```

### 2.4 WorldOp Compact Payload & Deterministic Convergence
Uses the exact `WorldOp` discriminated union locked in `src/types/game.ts` (`< 60 bytes` for `carve`):
- `{ seq, type: 'carve', x, y, z, radius, maxRecLv }`
- `{ seq, type: 'place_illuminator', illuminator: PlacedIlluminator }`
- `{ seq, type: 'place_ladder', ladder: PlacedLadder }`
- `{ seq, type: 'remove_ladder', ladderId }`
- `{ seq, type: 'place_spray', spray: SprayMark }`
- `{ seq, type: 'place_bomb', bomb: ActiveBomb }`
- `{ seq, type: 'chest_damage', chestId, source: 'pickaxe' | 'bomb' }`
- `{ seq, type: 'chest_clean', chestId, deltaClay }`
- `{ seq, type: 'chest_extracted', chestId, tier, integrity, grade }` (server-authoritative only — emitted by `ExcavationRoomDO` when `clayRemaining <= 0`)

**Why tunnels never diverge between 2–4 clients:**
1. Every client starts with the exact same `(chapterId, siteSeed)` deterministic `VoxelWorld` (from `mulberry32`).
2. `carveSphere` only reduces scalar `density` (`Math.min(oldDensity, carvedDensity)`), which is both **commutative** and **idempotent**!
3. Late joiners receive `room_snapshot` containing `ops[]` and replay every `WorldOp` sequentially against `worldRuntime.voxelWorld` in pure TypeScript (`< 50ms` for 1,000+ ops) **before** `VoxelWorldRenderer` builds chunks — producing bit-identical Smooth Voxel tunnels!

### 2.5 Authoritative Instanced Chest Loot Flow
1. **Pickaxe Hit (`{ type: 'chest_damage', chestId, source: 'pickaxe' }`):**
   - If `chest.extracted` → ignore.
   - If `!chest.bufferTriggered` → set `chest.bufferTriggered = true`, **0 integrity damage**, broadcast `chest_update` (all teammates see the golden Buffer rim & hear warning if nearby).
   - Else → `chest.integrity = Math.max(20, chest.integrity - 20)`, broadcast `chest_update`.
2. **Bomb Detonation (`{ type: 'chest_damage', chestId, source: 'bomb' }` — verified on DO against blast radius `3.5m`):**
   - For every unextracted chest within `3.5m` of blast center: `chest.integrity = Math.max(20, chest.integrity - 40)`, broadcast `chest_update`.
3. **Trowel & Brush Clean (`{ type: 'chest_clean', chestId, deltaClay }`):**
   - Clamps `deltaClay` per packet (`<= 40` anti-cheat sanity bound), decrements `chest.clayRemaining = Math.max(0, chest.clayRemaining - deltaClay)`.
   - Broadcasts `chest_update`.
   - **Atomic Extraction Trigger:** On the exact transition where `chest.clayRemaining <= 0 && !chest.extracted`:
     - Set `chest.extracted = true`.
     - Compute `grade: QualityGrade = chest.integrity >= 90 ? 'S' : chest.integrity >= 60 ? 'A' : 'B'`.
     - Append authoritative `{ seq: ++seq, type: 'chest_extracted', chestId, tier: chest.tier, integrity: chest.integrity, grade }` to `ops[]` and broadcast **`chest_award`** to **ALL connected sockets** in the room (including players currently at Camp or in another branch of the mine!).
     - Each client receives its own independent `UnopenedChestItem` with a freshly generated local `uid`. If a teammate's `chestBag` is currently full, the award is stored in a `pendingCampChests` overflow queue (auto-delivered to `chestBag` when opening chests at Base Camp) so cooperative teammates NEVER lose loot!

---

## 3. Task T5.3 — `coopClient.ts`, `RemotePlayers.tsx` & `CoopLobbyModal.tsx`

### 3.1 Target Files
- `src/net/coopClient.ts`
- `src/scene/RemotePlayers.tsx`
- `src/ui/CoopLobbyModal.tsx`

### 3.2 `src/net/coopClient.ts` — WebSocket Client & Local Prediction
- **State Managed:**
  - Connection status (`'solo' | 'connecting' | 'connected' | 'reconnecting'`), `roomCode`, `hostId`, `peersSummary[]`, `rttMs` → mirrored into lightweight Zustand slice `useGameStore.coop` for UI badges.
  - High-frequency peer poses (`Map<string, RemotePlayerPose>`) → written directly to **`worldRuntime.remotePlayers`** (zero React re-renders!).
- **Local Prediction & Dedup:**
  - When local player carves or places an item while in Co-op:
    1. Apply immediately to local `worldRuntime.voxelWorld` for `0ms` tactile feel.
    2. Attach `clientOpId = crypto.randomUUID()`, add to `pendingClientOpIds: Set<string>`, send `{ type: 'op', clientOpId, op }`.
    3. When `op_broadcast` returns: if `pendingClientOpIds.has(msg.clientOpId)` → remove from set and skip re-applying; else apply peer's `WorldOp` directly into `worldRuntime` (`carveSphere`, `addLightSource`, `placedLadders`, `sprayMarks`, `activeBombs`) and push particle/audio feedback if within `18m` of local camera!
- **Pose Throttling (`15–20 Hz`):**
  - Sends `pose` at most every `55ms` (~18 Hz) and only when position delta `> 0.02m`, yaw/pitch delta `> 0.02 rad`, or `swinging`/`activeTool` changed.
- **Reconnect & Solo Resilience:**
  - Exponential backoff (`1s → 2s → 4s → 8s`, max 4 retries) on unexpected drop; re-fetches `room_snapshot` and replays only ops `> lastAppliedSeq`.
  - Clicking "Rời Phòng về Chơi Đơn" closes WebSocket (`1000`), clears `worldRuntime.remotePlayers`, keeps player's `rf`, `kp`, `chestBag`, and `museum` completely intact.

### 3.3 `src/scene/RemotePlayers.tsx` — Interpolated Low-Poly Teammate Avatars
- Reconciles only when peer count changes (`peerIds` atomic selector from `useGameStore.coop.peerIds`).
- All motion updates run in **one shared `useFrame`** reading `worldRuntime.remotePlayers`:
  - Position interpolation: `group.position.lerp(targetPos, 1 - Math.exp(-14 * dt))`.
  - Yaw interpolation: shortest-angle delta lerp (`1 - Math.exp(-14 * dt)`).
  - Right arm swing animation when `peer.swinging === true`.
- **Low-Poly Avatar Geometry (`< 280 tris` per player, max 3 peers = `< 840 tris` total):**
  - Explorer jacket torso (distinct teammate accent color from 4-color palette: `#38BDF8`, `#F59E0B`, `#34D399`, `#F472B6`).
  - Backpack box on back.
  - Head + explorer hard-hat with **emissive headlamp lens** (`#FEF08A`, `emissiveIntensity: 1.8`, `toneMapped={false}`) — **STRICTLY NO dynamic `SpotLight` or `PointLight`** (upholds 1-SpotLight WebGL2 rule!).
  - Simplified held tool silhouette in right hand (`pickaxe`, `trowel_brush`, `radar`, etc.).
  - Floating billboard sprite (`CanvasTexture` nameplate rendered once per peer join/rename, disposed on peer leave) showing `displayName` — avoids `<Html>` DOM layout thrashing in Three.js!

### 3.4 `src/ui/CoopLobbyModal.tsx` — Room Management & Leaderboard UI
- Accessible via Base Camp Radio Station / Pause Menu / Top-Right Co-op pill (`"Chơi Đơn"` / `"Co-op: ABCD12 · 3/4"`).
- **3 Clean Tabs:**
  1. **Tạo Phòng (Host):**
     - Choose any unlocked Chapter (`dong_son`, `cham_pa`, `imperial_citadel`).
     - Set display name (persisted in `localStorage`).
     - Click **"Tạo Phòng Co-op (2–4 người)"** → calls `POST /api/rooms`, connects WebSocket, displays large 6-character code (`e.g. K7M4P9`) with 1-click **"Sao chép mã"** button.
  2. **Vào Phòng (Join):**
     - Auto-uppercased 6-character code input + **"Tham Gia Tổ Đội"** button.
     - Displays clear Vietnamese status/errors (`"Không tìm thấy phòng"`, `"Phòng đã đầy (4/4)"`, `"Đang đồng bộ địa đạo..."`).
  3. **Tổ Đội & Bảng Xếp Hạng:**
     - Active room roster (1–4 members with color dot, Host crown, Pickaxe tier, connection status) + **"Rời Phòng về Chơi Đơn"** button.
     - Global **Bảng Xếp Hạng Khảo Cổ** table fetched from `GET /api/leaderboard` showing Rank, Tên Nhà Khảo Cổ, Cổ Vật (`X/24`), Hạng S (`★`), and `KP`, plus manual **"Đồng bộ Cloud Save"** button with last-saved timestamp.

---

## 4. Task T5.4 — Production Deploy & End-to-End Verification

### 4.1 Target Files
- `worker/wrangler.jsonc` (production bindings)
- `README.md` (concise local dev, D1/DO deploy, and optional BlenderMCP guide)

### 4.2 Deployment Pipeline
1. **Provision & Migrate Cloudflare D1:**
   ```powershell
   cd worker
   npx wrangler d1 create geovault-db
   npx wrangler d1 execute geovault-db --local --file=./schema.sql
   npx wrangler d1 execute geovault-db --remote --file=./schema.sql
   ```
2. **Deploy Worker + Durable Objects:**
   ```powershell
   npx wrangler deploy
   ```
3. **Deploy Frontend (Cloudflare Pages):**
   - Set `VITE_API_BASE_URL=https://geovault-api.<subdomain>.workers.dev` and `VITE_WS_BASE_URL=wss://geovault-api.<subdomain>.workers.dev`.
   - Run `npm run build` → verify `< 2 MB` bundle → deploy `dist/` to Cloudflare Pages.

### 4.3 End-to-End Verification Matrix (`T5.4` Quality Gate)

| # | Test Scenario | Steps | Pass Condition |
| :-: | :--- | :--- | :--- |
| 1 | **Cloud Save & Conflict Guard** | Play Solo, unbox 1 chest, verify debounced `PUT /api/save`; simulate stale `clientUpdatedAt` | `200 OK` on normal save; `409 Conflict` returns server snapshot and client resolves without losing artifacts |
| 2 | **Leaderboard Live Update** | Refresh `/api/leaderboard` after unlocking new artifact | Player appears ranked accurately by `artifact_count DESC, kp DESC` |
| 3 | **2–4 Browser Co-op Tunnel Sync** | Open 2–4 tabs, Host creates room, peers join via 6-char code, dig same limestone wall simultaneously | All clients converge to identical Smooth Voxel mesh, zero seams, smooth 60 FPS remote avatar interpolation |
| 4 | **Late-Joiner Deterministic Replay** | Tab 1 & 2 carve 50+ pockets, place 4 Illuminators, 2 Ladders, 3 Spray Marks; Tab 3 joins late | Tab 3 replays `ops[]` in `< 50ms` and sees exact tunnel, lights, ladders, and decals |
| 5 | **Instanced Chest Loot** | Tab 1 triggers Buffer & cleans a Rare Chest to `0%` clay while Tab 2 is 20m away | Both Tab 1 and Tab 2 receive `chest_award` toast & independent Grade S Rare Chest in their own `chestBag`; each opens their own independent roll at Camp |
| 6 | **Disconnect & Graceful Solo Fallback** | Kill network / close Worker temporarily while mining | Client shows non-blocking reconnect banner, preserves `chestBag` & `rf`, allows clean switch back to Solo |
| 7 | **Final Technical Gate** | Run `npx tsc --noEmit`, `npx vitest run`, `npm run build`, and `wrangler dev` local integration tests | 0 TypeScript errors, 100% unit tests green, clean production build, steady 60 FPS WebGL2 |

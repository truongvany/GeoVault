/**
 * T2.4 — Mutable Voxel & Entity Runtime Container (outside React/Zustand state).
 * Track A Pure TypeScript: ZERO Three.js, ZERO DOM.
 */

import { getChapter } from '../data/chapters';
import { CHEST_INTEGRITY_RULES } from '../data/dropTables';
import { applyBlastDamageToChest, applyPickaxeHitToChest } from '../engine/chestEngine';
import {
  createInitialPhysicsState,
  type PlayerPhysicsState,
  type StaticPhysicsRegion,
} from '../engine/fpsPhysics';
import { createDigAccumulator, type DigAccumulator } from '../engine/miningEngine';
import { generateSite, generateTestSite } from '../engine/siteGenerator';
import { addLightSource, recomputeLightAround } from '../engine/voxelLighting';
import { VoxelWorld } from '../engine/voxelWorld';
import type {
  ActiveBomb,
  ActiveToolId,
  ArtifactRarity,
  BuriedChest,
  ChapterId,
  ChestTier,
  EquipmentLevel,
  PlacedIlluminator,
  PlacedLadder,
  SprayMark,
  StratumId,
  Vec3Tuple,
  WorldOp,
} from '../types/game';

export interface RemotePlayerPose {
  playerId: string;
  displayName: string;
  pickaxeLevel: EquipmentLevel;
  colorIndex: number;
  position: Vec3Tuple;
  yaw: number;
  pitch: number;
  activeTool: ActiveToolId;
  swinging: boolean;
  flashlightOn: boolean;
  updatedAtMs: number;
}

export interface DigFxEvent {
  kind: 'debris' | 'spark' | 'coin' | 'shard' | 'clay_dust' | 'explosion';
  position: Vec3Tuple;
  normal?: Vec3Tuple;
  colorHex: string;
  count: number;
  amountRf?: number;
  amountKp?: number;
}

export interface AudioEvent {
  kind:
    | 'dig_hit'
    | 'dig_carve'
    | 'clay_buffer'
    | 'clay_damage'
    | 'brush_sweep'
    | 'chest_extracted'
    | 'radar_ping'
    | 'coin_drop'
    | 'shard_drop'
    | 'bomb_tick'
    | 'bomb_explode'
    | 'unbox_fanfare'
    | 'tool_switch'
    | 'flashlight_toggle'
    | 'ladder_place'
    | 'illuminator_place'
    | 'spray_use'
    | 'ui_click';
  stratumId?: StratumId;
  proximity?: number; // 0..1 for radar_ping
  progress?: number; // 0..1 for bomb_tick
  isSeismic?: boolean;
  rarity?: ArtifactRarity;
}

export type ActiveModalId =
  | null
  | 'chest_unbox'
  | 'forge_shop'
  | 'lore_desk'
  | 'chapter_map'
  | 'artifact_inspect'
  | 'coop_lobby';

export type InteractableKind =
  | 'appraisal_desk'
  | 'forge_shop'
  | 'lore_desk'
  | 'museum_portal'
  | 'chapter_map'
  | 'museum_pedestal'
  | 'placed_ladder'
  | 'return_hub';

export interface WorldInteractable {
  id: string;
  kind: InteractableKind;
  position: Vec3Tuple;
  radiusM: number;
  labelVi: string;
  artifactId?: string;
}

export type MobileQuickAction =
  | 'interact_or_flashlight'
  | 'tool_pickaxe'
  | 'tool_trowel_brush'
  | 'tool_radar'
  | 'tool_ladder'
  | 'tool_illuminator'
  | 'tool_spray_paint'
  | 'tool_bomb'
  | 'use_battery_pack'
  | 'cycle_tool_variant';

export interface TouchInputState {
  moveX: number; // -1..1 strafe
  moveY: number; // -1..1 forward/back
  sprint: boolean;
  jump: boolean;
  primaryHeld: boolean;
  primaryJustPressed: boolean;
  recallHeld: boolean;
  lookDeltaX: number;
  lookDeltaY: number;
  pendingActions: MobileQuickAction[];
}

export interface CrosshairTarget {
  kind: 'none' | 'stratum' | 'chest_clay' | 'interactable';
  distance: number;
  stratumId?: StratumId;
  digProgress?: number; // 0..1
  chestId?: string;
  chestTier?: ChestTier;
  clayRemaining?: number; // 0..100
  integrity?: number; // 20..100
  interactableKind?: InteractableKind;
  interactableId?: string;
  labelVi?: string;
}

const MAX_FX_QUEUE = 512;
const MAX_AUDIO_QUEUE = 128;

export class WorldRuntime {
  voxelWorld: VoxelWorld;
  buriedChests: BuriedChest[];
  placedLadders: PlacedLadder[];
  placedIlluminators: PlacedIlluminator[];
  sprayMarks: SprayMark[];
  activeBombs: ActiveBomb[];
  interactables: WorldInteractable[];
  staticRegion: StaticPhysicsRegion | null;
  remotePlayers: Map<string, RemotePlayerPose>;
  localOpHandler: ((op: Exclude<WorldOp, { type: 'chest_extracted' }>) => void) | null;
  playerPhysics: PlayerPhysicsState;
  digAccumulator: DigAccumulator;
  surfaceY: number;
  spawnPoint: Vec3Tuple;
  campCenter: Vec3Tuple;
  entrancePoint: Vec3Tuple;
  isTestIsland: boolean;
  /** Current world-space raycast impact point & outward normal while digging terrain (for DigCrackOverlay). */
  digHitPoint: Vec3Tuple | null;
  digHitNormal: Vec3Tuple | null;
  /** Buried chest IDs spotted by Radar GPR (pinned on the 3D Topographic Wireframe Mountain Map). */
  discoveredChestIds: Set<string>;

  /** Bumped on site/chapter reset so Track B disposes old GPU buffers cleanly. */
  worldVersion: number;
  /** Bumped when entity lists mutate (chests, ladders, illuminators, sprays, bombs). */
  worldEntitiesVersion: number;

  readonly fxQueue: DigFxEvent[];
  readonly audioQueue: AudioEvent[];
  readonly touchInput: TouchInputState;

  constructor() {
    const defaultChapter = getChapter('dong_son');
    const site = generateSite(defaultChapter.id, defaultChapter.defaultSeed);

    this.voxelWorld = site.world;
    this.buriedChests = site.chests;
    this.placedLadders = [];
    this.placedIlluminators = [];
    this.sprayMarks = [];
    this.activeBombs = [];
    this.interactables = [];
    this.staticRegion = null;
    this.remotePlayers = new Map();
    this.localOpHandler = null;
    this.surfaceY = site.surfaceY;
    this.spawnPoint = [...site.spawnPoint];
    this.campCenter = [...site.campCenter];
    this.entrancePoint = [...site.entrancePoint];
    this.isTestIsland = false;
    this.digHitPoint = null;
    this.digHitNormal = null;
    this.discoveredChestIds = new Set();
    this.playerPhysics = createInitialPhysicsState(this.spawnPoint);
    this.digAccumulator = createDigAccumulator();

    this.worldVersion = 1;
    this.worldEntitiesVersion = 1;
    this.fxQueue = [];
    this.audioQueue = [];
    this.touchInput = {
      moveX: 0,
      moveY: 0,
      sprint: false,
      jump: false,
      primaryHeld: false,
      primaryJustPressed: false,
      recallHeld: false,
      lookDeltaX: 0,
      lookDeltaY: 0,
      pendingActions: [],
    };
  }

  /** Clears all active touch stick / button / look deltas (called on pause, modal open, or site reset). */
  resetTouchInput(): void {
    const t = this.touchInput;
    t.moveX = 0;
    t.moveY = 0;
    t.sprint = false;
    t.jump = false;
    t.primaryHeld = false;
    t.primaryJustPressed = false;
    t.recallHeld = false;
    t.lookDeltaX = 0;
    t.lookDeltaY = 0;
    t.pendingActions.length = 0;
  }

  /** Alias for digAccumulator to support concise runtime access. */
  get digState(): DigAccumulator {
    return this.digAccumulator;
  }

  /** Regenerates the deterministic excavation site for `(chapterId, seed)` and resets transient entities. */
  initSite(chapterId: ChapterId, seed: number): void {
    const site = generateSite(chapterId, seed);
    this.voxelWorld = site.world;
    this.buriedChests = site.chests;
    this.placedLadders = [];
    this.placedIlluminators = [];
    this.sprayMarks = [];
    this.activeBombs = [];
    this.surfaceY = site.surfaceY;
    this.spawnPoint = [...site.spawnPoint];
    this.campCenter = [...site.campCenter];
    this.entrancePoint = [...site.entrancePoint];
    this.isTestIsland = false;
    this.digHitPoint = null;
    this.digHitNormal = null;
    this.discoveredChestIds.clear();
    this.playerPhysics = createInitialPhysicsState(this.spawnPoint);
    this.digAccumulator = createDigAccumulator();
    this.fxQueue.length = 0;
    this.audioQueue.length = 0;
    this.resetTouchInput();
    this.worldVersion++;
    this.worldEntitiesVersion++;
  }

  /** Initializes the deterministic 4-cave Testing Sandbox Island (Đảo Test). */
  initTestSite(): void {
    const site = generateTestSite();
    this.voxelWorld = site.world;
    this.buriedChests = site.chests;
    this.placedLadders = [];
    this.placedIlluminators = [];
    this.sprayMarks = [];
    this.activeBombs = [];
    this.surfaceY = site.surfaceY;
    this.spawnPoint = [...site.spawnPoint];
    this.campCenter = [...site.campCenter];
    this.entrancePoint = [...site.entrancePoint];
    this.isTestIsland = true;
    this.digHitPoint = null;
    this.digHitNormal = null;
    this.discoveredChestIds.clear();
    this.playerPhysics = createInitialPhysicsState(this.spawnPoint);
    this.digAccumulator = createDigAccumulator();
    this.fxQueue.length = 0;
    this.audioQueue.length = 0;
    this.resetTouchInput();
    this.worldVersion++;
    this.worldEntitiesVersion++;
  }

  /** Alias of `initSite` for Co-op / loader ergonomics. */
  loadSite(chapterId: ChapterId, seed: number): void {
    this.initSite(chapterId, seed);
  }

  /**
   * Deterministically applies a compact `WorldOp` to this runtime (used for M5 Co-op replay & sync).
   * Returns deduplicated dirty chunk keys affected by the operation.
   */
  applyWorldOp(op: WorldOp): number[] {
    switch (op.type) {
      case 'carve': {
        const carveRes = this.voxelWorld.carveSphere(op.x, op.y, op.z, op.radius, op.maxRecLv, {
          excludeClay: true,
        });
        const lightChunks = recomputeLightAround(
          this.voxelWorld,
          op.x,
          op.y,
          op.z,
          op.radius,
          this.placedIlluminators,
        );
        return mergeUniqueChunks(carveRes.affectedChunks, lightChunks);
      }

      case 'place_ladder': {
        if (!this.placedLadders.some((l) => l.id === op.ladder.id)) {
          this.placedLadders.push({
            ...op.ladder,
            position: [...op.ladder.position],
            normal: [...op.ladder.normal],
          });
          this.worldEntitiesVersion++;
        }
        return [];
      }

      case 'remove_ladder': {
        const prevLen = this.placedLadders.length;
        this.placedLadders = this.placedLadders.filter((l) => l.id !== op.ladderId);
        if (this.placedLadders.length !== prevLen) {
          this.worldEntitiesVersion++;
        }
        return [];
      }

      case 'place_illuminator': {
        if (!this.placedIlluminators.some((il) => il.id === op.illuminator.id)) {
          this.placedIlluminators.push({
            ...op.illuminator,
            position: [...op.illuminator.position],
            normal: [...op.illuminator.normal],
          });
          this.worldEntitiesVersion++;
        }
        const [ix, iy, iz] = op.illuminator.position;
        return addLightSource(this.voxelWorld, ix, iy, iz, op.illuminator.lightLevel);
      }

      case 'place_spray': {
        if (!this.sprayMarks.some((s) => s.id === op.spray.id)) {
          this.sprayMarks.push({
            ...op.spray,
            position: [...op.spray.position],
            normal: [...op.spray.normal],
          });
          this.worldEntitiesVersion++;
        }
        return [];
      }

      case 'place_bomb': {
        if (!this.activeBombs.some((b) => b.id === op.bomb.id)) {
          this.activeBombs.push({
            ...op.bomb,
            position: [...op.bomb.position],
            normal: [...op.bomb.normal],
          });
          this.worldEntitiesVersion++;
        }
        return [];
      }

      case 'chest_damage': {
        const chest = this.buriedChests.find((c) => c.id === op.chestId);
        if (chest && !chest.extracted) {
          if (op.source === 'pickaxe') {
            applyPickaxeHitToChest(chest);
          } else {
            applyBlastDamageToChest(chest);
          }
          this.worldEntitiesVersion++;
        }
        return [];
      }

      case 'chest_clean': {
        const chest = this.buriedChests.find((c) => c.id === op.chestId);
        if (chest && !chest.extracted) {
          chest.clayRemaining = Math.max(0, chest.clayRemaining - Math.max(0, op.deltaClay));
          this.worldEntitiesVersion++;
        }
        return [];
      }

      case 'chest_extracted': {
        const chest = this.buriedChests.find((c) => c.id === op.chestId);
        if (!chest) return [];
        chest.clayRemaining = 0;
        chest.integrity = Math.max(
          CHEST_INTEGRITY_RULES.minIntegrity,
          Math.min(CHEST_INTEGRITY_RULES.initialIntegrity, op.integrity),
        );
        chest.extracted = true;
        this.worldEntitiesVersion++;

        const [px, py, pz] = chest.position;
        const clearRadius = CHEST_INTEGRITY_RULES.clayShellRadiusM + 0.15;
        const carveRes = this.voxelWorld.carveSphere(px, py, pz, clearRadius, 4, {
          excludeClay: false,
        });
        const lightChunks = recomputeLightAround(
          this.voxelWorld,
          px,
          py,
          pz,
          clearRadius,
          this.placedIlluminators,
        );
        return mergeUniqueChunks(carveRes.affectedChunks, lightChunks);
      }
    }
  }

  emitLocalOp(op: Exclude<WorldOp, { type: 'chest_extracted' }>): void {
    this.localOpHandler?.(op);
  }

  registerInteractables(items: WorldInteractable[]): void {
    this.interactables = items.map((item) => ({
      ...item,
      position: [...item.position],
    }));
  }

  pushFx(ev: DigFxEvent): void {
    if (this.fxQueue.length >= MAX_FX_QUEUE) {
      this.fxQueue.shift();
    }
    this.fxQueue.push(ev);
  }

  pushAudio(ev: AudioEvent): void {
    if (this.audioQueue.length >= MAX_AUDIO_QUEUE) {
      this.audioQueue.shift();
    }
    this.audioQueue.push(ev);
  }

  drainFxQueue(): DigFxEvent[] {
    if (this.fxQueue.length === 0) return [];
    const batch = this.fxQueue.slice();
    this.fxQueue.length = 0;
    return batch;
  }

  drainAudioQueue(): AudioEvent[] {
    if (this.audioQueue.length === 0) return [];
    const batch = this.audioQueue.slice();
    this.audioQueue.length = 0;
    return batch;
  }
}

function mergeUniqueChunks(a: readonly number[], b: readonly number[]): number[] {
  if (b.length === 0) return a.slice();
  if (a.length === 0) return b.slice();
  const seen = new Set<number>(a);
  for (let i = 0; i < b.length; i++) {
    seen.add(b[i]);
  }
  return Array.from(seen);
}

export const worldRuntime = new WorldRuntime();

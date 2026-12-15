/**
 * T2.4 — Zustand Game Store, Economy Actions & Schema-Versioned Persistence.
 * Track A Pure TypeScript: ZERO Three.js, ZERO direct browser global references
 * (storage is isolated behind an injectable `StorageAdapter`).
 */

import { create } from 'zustand';
import { CHAPTERS_BY_ID, getChapter, isChapterUnlockable } from '../data/chapters';
import {
  calcRepairCostRf,
  CONSUMABLES_BY_ID,
  getBackpackTier,
  getFlashlightTier,
  getPickaxeTier,
  getRadarTier,
  getTrowelTier,
  REPAIR_COST_PER_DURABILITY,
  SPRAY_COLORS,
  SPRAY_SYMBOLS,
} from '../data/equipment';
import { LORE_QUIZZES_BY_ID } from '../data/loreQuizzes';
import { ARTIFACT_STORIES_BY_ID } from '../data/historicalStories';
import { openChest, type UnboxResult } from '../engine/chestEngine';
import { applyBatteryPack } from '../engine/fieldToolsEngine';
import { mulberry32, type Rng } from '../engine/prng';
import type { RadarScanResult } from '../engine/radarEngine';
import { TEST_ISLAND_SEED } from '../engine/siteGenerator';
import type {
  ActiveToolId,
  BombVariant,
  ChapterId,
  ChestTier,
  ConsumableId,
  ConsumablesInventory,
  EquipmentLevel,
  EquipmentState,
  ExpeditionChestRecord,
  ExpeditionSummary,
  MuseumEntry,
  PlayerProgress,
  QualityGrade,
  UiMode,
  UnopenedChestItem,
} from '../types/game';
import {
  worldRuntime,
  type ActiveModalId,
  type CrosshairTarget,
} from './worldRuntime';

export const SAVE_STORAGE_KEY = 'geovault_save_v1';
export const CURRENT_SAVE_SCHEMA_VERSION = 1;

export type AppScreen = 'landing' | 'auth' | 'hub' | 'island' | 'museum_3d' | 'audio_studio';
export type HubSection = 'home' | 'islands' | 'warehouse' | 'museum';

export interface StorageAdapter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface PersistedSaveEnvelope {
  schemaVersion: number;
  savedAt: number;
  progress: PlayerProgress;
  answeredQuizIds: string[];
  readStoryIds?: string[];
}

export type UpgradeSlot = 'pickaxe' | 'trowel' | 'radar' | 'flashlight' | 'backpack';

export interface DropToast {
  rf: number;
  kp: number;
  kind: 'coin' | 'shard';
  atMs: number;
}

export interface ExtractedChestBanner {
  tier: ChestTier;
  grade: QualityGrade;
  integrity: number;
  chapterId: ChapterId;
  bagCount: number;
  maxBagSlots: number;
  atMs: number;
}

export type CoopStatus = 'solo' | 'connecting' | 'connected' | 'reconnecting';

export interface CoopPeerSummary {
  playerId: string;
  displayName: string;
  pickaxeLevel: EquipmentLevel;
  colorIndex: number;
  isHost: boolean;
}

export interface CoopAwardBanner {
  extractedBy: string;
  tier: ChestTier;
  grade: QualityGrade;
  queuedToCamp: boolean;
  atMs: number;
}

export interface CoopSliceState {
  status: CoopStatus;
  roomCode: string | null;
  hostId: string | null;
  peers: CoopPeerSummary[];
  peerIds: string[];
  errorMessage: string | null;
  lastCloudSavedAt: number | null;
  lastAwardBanner: CoopAwardBanner | null;
}

export interface ActiveExpeditionStats {
  chapterId: ChapterId;
  siteSeed: number;
  startedAt: number;
  maxDepthM: number;
  voxelsCarved: number;
  rfEarned: number;
  chestsExtracted: ExpeditionChestRecord[];
}

export interface GameStoreState extends PlayerProgress {
  answeredQuizIds: string[];
  readStoryIds: string[];
  displayName: string;
  pendingCampChests: UnopenedChestItem[];
  coop: CoopSliceState;

  // Transient HUD/session state (not persisted)
  appScreen: AppScreen;
  hubSection: HubSection;
  showHubIntro: boolean;
  isTestIsland: boolean;
  savedRealProgressSnapshot: PlayerProgress | null;
  activeTool: ActiveToolId;
  bombVariant: BombVariant;
  spraySymbolIndex: number;
  sprayColorIndex: number;
  uiMode: UiMode;
  activeModal: ActiveModalId;
  inspectedArtifactId: string | null;
  soundMuted: boolean;
  crosshairTarget: CrosshairTarget;
  digProgress: number;
  bufferBannerUntilMs: number;
  lastDropToast: DropToast | null;
  lastExtractedChestBanner: ExtractedChestBanner | null;
  lastRadarScan: RadarScanResult | null;
  retreatHoldProgress: number; // 0..1
  activeExpedition: ActiveExpeditionStats | null;
  lastExpeditionSummary: ExpeditionSummary | null;

  // Navigation & Account Switching Actions
  setAppScreen(screen: AppScreen): void;
  setHubSection(section: HubSection): void;
  setShowHubIntro(show: boolean): void;
  switchActiveUser(userId: string | null, displayName?: string): boolean;

  // Expedition Stats Actions (Track A ephemeral session tracking)
  recordExpeditionDig(depthM: number): void;
  updateExpeditionMaxDepth(depthM: number): void;
  dismissExpeditionSummary(): void;

  // Testing Sandbox Island (Đảo Test) Actions
  enterTestIsland(): void;
  exitTestIsland(): void;
  setSandboxEquipmentLevel(slot: UpgradeSlot, level: EquipmentLevel): void;
  refillSandboxSupplies(): void;
  resetTestIsland(): void;

  // UI & Tool Actions
  setActiveTool(tool: ActiveToolId): void;
  cycleSecondaryMode(shiftHeld?: boolean): void;
  setUiMode(mode: UiMode): void;
  openModal(modal: Exclude<ActiveModalId, null>, artifactId?: string): void;
  closeModal(): void;
  toggleSoundMuted(): void;
  toggleFlashlight(): void;

  // Low-frequency HUD mirror setters (called by Track B rig when values meaningfully change)
  setCrosshairTarget(target: CrosshairTarget): void;
  setDigProgress(progress: number): void;
  setRetreatHoldProgress(progress: number): void;
  setLastRadarScan(scan: RadarScanResult | null): void;
  triggerBufferBanner(durationMs?: number, nowMs?: number): void;
  setLastDropToast(toast: DropToast | null): void;
  clearExtractedChestBanner(): void;
  setEquipmentDurability(durability: number): void;
  setFlashlightBattery(battery: number): void;

  // Economy & Progression Actions
  addRewards(rf: number, kp?: number): void;
  getPickaxeRepairCost(): number;
  repairPickaxe(): { repaired: number; costRf: number };
  upgradeEquipment(slot: UpgradeSlot): boolean;
  buyConsumable(itemId: ConsumableId, qty?: number): boolean;
  useBatteryPackAction(): boolean;
  consumeInventoryItem(itemId: ConsumableId): boolean;
  refundLadder(): void;
  addExtractedChest(item: UnopenedChestItem): boolean;
  openNextChest(uid?: string, rng?: Rng): UnboxResult | null;
  unlockChapter(chapterId: ChapterId): boolean;
  selectChapter(chapterId: ChapterId, seed?: number): boolean;
  generateNewSiteSeed(seed?: number): number;
  claimLoreQuizReward(
    quizId: string,
    answerIndex: number,
  ): {
    correct: boolean;
    kpGained: number;
    hintedChestId: string | null;
  };
  claimStoryReadReward(artifactId: string): {
    awarded: boolean;
    kpGained: number;
  };

  // Co-op & Cloud Save Actions
  setDisplayName(name: string): void;
  setCoopState(partial: Partial<CoopSliceState>): void;
  receiveInstancedChestAward(
    item: UnopenedChestItem,
    extractedBy: string,
  ): { queuedToCamp: boolean };
  applyCloudProgress(serverProgress: PlayerProgress): void;

  // Persistence
  saveToLocalStorage(): void;
  loadFromLocalStorage(): boolean;
  saveToStorage(): void;
  loadFromStorage(): boolean;
  resetProgress(seed?: number): void;
}

const DEFAULT_CROSSHAIR_TARGET: CrosshairTarget = {
  kind: 'none',
  distance: 0,
};

function createDefaultStorageAdapter(): StorageAdapter {
  return {
    getItem(key: string): string | null {
      try {
        const storage = (globalThis as { localStorage?: StorageAdapter }).localStorage;
        return storage ? storage.getItem(key) : null;
      } catch {
        return null;
      }
    },
    setItem(key: string, value: string): void {
      try {
        const storage = (globalThis as { localStorage?: StorageAdapter }).localStorage;
        storage?.setItem(key, value);
      } catch {
        // Ignore quota or restricted storage failures
      }
    },
    removeItem(key: string): void {
      try {
        const storage = (globalThis as { localStorage?: StorageAdapter }).localStorage;
        storage?.removeItem(key);
      } catch {
        // Ignore restricted storage failures
      }
    },
  };
}

let activeStorageAdapter: StorageAdapter = createDefaultStorageAdapter();
let activeSaveStorageKey: string = SAVE_STORAGE_KEY;

export function setStorageAdapter(adapter: StorageAdapter): void {
  activeStorageAdapter = adapter;
}

export function getSaveStorageKeyForUser(userId?: string | null): string {
  const clean = userId?.trim();
  return clean ? `${SAVE_STORAGE_KEY}_${clean}` : SAVE_STORAGE_KEY;
}

export function setActiveUserSaveKey(userId: string | null): string {
  activeSaveStorageKey = getSaveStorageKeyForUser(userId);
  return activeSaveStorageKey;
}

export function getActiveSaveStorageKey(): string {
  return activeSaveStorageKey;
}

export function createDefaultProgress(initialSeed?: number): PlayerProgress {
  const startChapter = getChapter('dong_son');
  return {
    rf: 0,
    kp: 0,
    unlockedChapters: ['dong_son'],
    currentChapter: 'dong_son',
    currentSiteSeed: initialSeed !== undefined ? initialSeed >>> 0 : startChapter.defaultSeed,
    equipment: {
      pickaxeLevel: 1,
      pickaxeDurability: getPickaxeTier(1).maxDurability,
      trowelLevel: 1,
      radarLevel: 1,
      flashlightLevel: 1,
      flashlightBattery: 100,
      flashlightOn: true,
      backpackLevel: 1,
    },
    consumables: {
      battery_pack: 1,
      illuminator: 2,
      ladder: 2,
      spray_paint_charges: 0,
      bomb_standard: 0,
      bomb_seismic: 0,
    },
    chestBag: [],
    museum: {},
    hintedChestId: null,
  };
}

function clampLevel(val: unknown): EquipmentLevel {
  if (typeof val !== 'number' || !Number.isFinite(val)) return 1;
  const rounded = Math.round(val);
  if (rounded <= 1) return 1;
  if (rounded >= 5) return 5;
  return rounded as EquipmentLevel;
}

function clampNonNegInt(val: unknown, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(0, Math.floor(val));
}

function clampFiniteRange(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, val));
}

function isValidChapterId(val: unknown): val is ChapterId {
  return typeof val === 'string' && val in CHAPTERS_BY_ID;
}

function isValidChestTier(val: unknown): val is ChestTier {
  return val === 'common_chest' || val === 'rare_chest' || val === 'royal_chest';
}

function isValidQualityGrade(val: unknown): val is QualityGrade {
  return val === 'S' || val === 'A' || val === 'B';
}

export function serializeSave(
  progress: PlayerProgress,
  answeredQuizIds: string[],
  nowMs = Date.now(),
  readStoryIds: string[] = [],
): string {
  const envelope: PersistedSaveEnvelope = {
    schemaVersion: CURRENT_SAVE_SCHEMA_VERSION,
    savedAt: nowMs,
    progress,
    answeredQuizIds: [...answeredQuizIds],
    readStoryIds: [...readStoryIds],
  };
  return JSON.stringify(envelope);
}

export function deserializeSave(
  raw: string,
): { progress: PlayerProgress; answeredQuizIds: string[]; readStoryIds: string[] } | null {
  if (typeof raw !== 'string' || raw.trim().length === 0) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }

  if (!parsed || typeof parsed !== 'object') return null;
  const env = parsed as Partial<PersistedSaveEnvelope>;

  if (
    typeof env.schemaVersion !== 'number' ||
    !Number.isInteger(env.schemaVersion) ||
    env.schemaVersion < 1 ||
    env.schemaVersion > CURRENT_SAVE_SCHEMA_VERSION
  ) {
    return null;
  }

  if (!env.progress || typeof env.progress !== 'object') return null;

  const rawProg = env.progress as Partial<PlayerProgress>;
  const defaults = createDefaultProgress();

  const unlockedSet = new Set<ChapterId>(['dong_son']);
  if (Array.isArray(rawProg.unlockedChapters)) {
    for (const ch of rawProg.unlockedChapters) {
      if (isValidChapterId(ch)) unlockedSet.add(ch);
    }
  }
  const unlockedChapters = Array.from(unlockedSet);

  const currentChapter: ChapterId =
    isValidChapterId(rawProg.currentChapter) && unlockedSet.has(rawProg.currentChapter)
      ? rawProg.currentChapter
      : 'dong_son';

  const currentSiteSeed =
    typeof rawProg.currentSiteSeed === 'number' && Number.isFinite(rawProg.currentSiteSeed)
      ? rawProg.currentSiteSeed >>> 0
      : getChapter(currentChapter).defaultSeed;

  const rawEq = (rawProg.equipment ?? {}) as Partial<EquipmentState>;
  const pickaxeLevel = clampLevel(rawEq.pickaxeLevel);
  const maxDur = getPickaxeTier(pickaxeLevel).maxDurability;

  const equipment: EquipmentState = {
    pickaxeLevel,
    pickaxeDurability: clampFiniteRange(rawEq.pickaxeDurability, 0, maxDur, maxDur),
    trowelLevel: clampLevel(rawEq.trowelLevel),
    radarLevel: clampLevel(rawEq.radarLevel),
    flashlightLevel: clampLevel(rawEq.flashlightLevel),
    flashlightBattery: clampFiniteRange(rawEq.flashlightBattery, 0, 100, 100),
    flashlightOn: typeof rawEq.flashlightOn === 'boolean' ? rawEq.flashlightOn : true,
    backpackLevel: clampLevel(rawEq.backpackLevel),
  };

  const rawCons = (rawProg.consumables ?? {}) as Partial<ConsumablesInventory>;
  const consumables: ConsumablesInventory = {
    battery_pack: clampNonNegInt(rawCons.battery_pack, defaults.consumables.battery_pack),
    illuminator: clampNonNegInt(rawCons.illuminator, defaults.consumables.illuminator),
    ladder: clampNonNegInt(rawCons.ladder, defaults.consumables.ladder),
    spray_paint_charges: clampNonNegInt(
      rawCons.spray_paint_charges,
      defaults.consumables.spray_paint_charges,
    ),
    bomb_standard: clampNonNegInt(rawCons.bomb_standard, defaults.consumables.bomb_standard),
    bomb_seismic: clampNonNegInt(rawCons.bomb_seismic, defaults.consumables.bomb_seismic),
  };

  const chestBag: UnopenedChestItem[] = [];
  if (Array.isArray(rawProg.chestBag)) {
    for (const item of rawProg.chestBag) {
      if (
        item &&
        typeof item === 'object' &&
        typeof item.uid === 'string' &&
        isValidChapterId(item.chapterId) &&
        isValidChestTier(item.tier) &&
        isValidQualityGrade(item.grade)
      ) {
        chestBag.push({
          uid: item.uid,
          chapterId: item.chapterId,
          tier: item.tier,
          integrity: clampFiniteRange(item.integrity, 20, 100, 100),
          grade: item.grade,
        });
      }
    }
  }

  const museum: Record<string, MuseumEntry> = {};
  if (rawProg.museum && typeof rawProg.museum === 'object') {
    for (const [artifactId, entry] of Object.entries(rawProg.museum)) {
      if (
        entry &&
        typeof entry === 'object' &&
        typeof entry.artifactId === 'string' &&
        isValidQualityGrade(entry.bestGrade)
      ) {
        museum[artifactId] = {
          artifactId: entry.artifactId,
          bestGrade: entry.bestGrade,
          discoveredCount: Math.max(1, clampNonNegInt(entry.discoveredCount, 1)),
          firstFoundAt:
            typeof entry.firstFoundAt === 'number' && Number.isFinite(entry.firstFoundAt)
              ? entry.firstFoundAt
              : 0,
        };
      }
    }
  }

  const answeredQuizIds: string[] = [];
  if (Array.isArray(env.answeredQuizIds)) {
    const seen = new Set<string>();
    for (const qid of env.answeredQuizIds) {
      if (typeof qid === 'string' && qid in LORE_QUIZZES_BY_ID && !seen.has(qid)) {
        seen.add(qid);
        answeredQuizIds.push(qid);
      }
    }
  }

  const readStoryIds: string[] = [];
  if (Array.isArray(env.readStoryIds)) {
    const seenStories = new Set<string>();
    for (const sid of env.readStoryIds) {
      if (typeof sid === 'string' && sid in ARTIFACT_STORIES_BY_ID && !seenStories.has(sid)) {
        seenStories.add(sid);
        readStoryIds.push(sid);
      }
    }
  }

  const progress: PlayerProgress = {
    rf: clampNonNegInt(rawProg.rf, 0),
    kp: clampNonNegInt(rawProg.kp, 0),
    unlockedChapters,
    currentChapter,
    currentSiteSeed,
    equipment,
    consumables,
    chestBag,
    museum,
    hintedChestId: typeof rawProg.hintedChestId === 'string' ? rawProg.hintedChestId : null,
  };

  return { progress, answeredQuizIds, readStoryIds };
}

function extractProgress(state: GameStoreState): PlayerProgress {
  return {
    rf: state.rf,
    kp: state.kp,
    unlockedChapters: state.unlockedChapters,
    currentChapter: state.currentChapter,
    currentSiteSeed: state.currentSiteSeed,
    equipment: state.equipment,
    consumables: state.consumables,
    chestBag: state.chestBag,
    museum: state.museum,
    hintedChestId: state.hintedChestId,
  };
}

function clonePlayerProgress(progress: PlayerProgress): PlayerProgress {
  const museumCopy: Record<string, MuseumEntry> = {};
  for (const [id, entry] of Object.entries(progress.museum)) {
    museumCopy[id] = { ...entry };
  }
  return {
    rf: progress.rf,
    kp: progress.kp,
    unlockedChapters: [...progress.unlockedChapters],
    currentChapter: progress.currentChapter,
    currentSiteSeed: progress.currentSiteSeed,
    equipment: { ...progress.equipment },
    consumables: { ...progress.consumables },
    chestBag: progress.chestBag.map((item) => ({ ...item })),
    museum: museumCopy,
    hintedChestId: progress.hintedChestId,
  };
}

const SANDBOX_CONSUMABLES: ConsumablesInventory = {
  battery_pack: 20,
  illuminator: 20,
  ladder: 20,
  spray_paint_charges: 50,
  bomb_standard: 20,
  bomb_seismic: 20,
};

const DEFAULT_COOP_STATE: CoopSliceState = {
  status: 'solo',
  roomCode: null,
  hostId: null,
  peers: [],
  peerIds: [],
  errorMessage: null,
  lastCloudSavedAt: null,
  lastAwardBanner: null,
};

function createActiveExpedition(
  chapterId: ChapterId,
  siteSeed: number,
  startedAt = Date.now(),
): ActiveExpeditionStats {
  return {
    chapterId,
    siteSeed,
    startedAt,
    maxDepthM: 0,
    voxelsCarved: 0,
    rfEarned: 0,
    chestsExtracted: [],
  };
}

function createInitialSessionState(seed?: number) {
  return {
    ...createDefaultProgress(seed),
    answeredQuizIds: [] as string[],
    readStoryIds: [] as string[],
    displayName: 'Nhà Khảo Cổ',
    pendingCampChests: [] as UnopenedChestItem[],
    coop: { ...DEFAULT_COOP_STATE },
    appScreen: 'landing' as AppScreen,
    hubSection: 'home' as HubSection,
    showHubIntro: false,
    isTestIsland: false,
    savedRealProgressSnapshot: null as PlayerProgress | null,
    activeTool: 'pickaxe' as ActiveToolId,
    bombVariant: 'bomb_standard' as BombVariant,
    spraySymbolIndex: 0,
    sprayColorIndex: 0,
    uiMode: 'exploring' as UiMode,
    activeModal: null as ActiveModalId,
    inspectedArtifactId: null as string | null,
    soundMuted: false,
    crosshairTarget: DEFAULT_CROSSHAIR_TARGET,
    digProgress: 0,
    bufferBannerUntilMs: 0,
    lastDropToast: null as DropToast | null,
    lastExtractedChestBanner: null as ExtractedChestBanner | null,
    lastRadarScan: null as RadarScanResult | null,
    retreatHoldProgress: 0,
    activeExpedition: null as ActiveExpeditionStats | null,
    lastExpeditionSummary: null as ExpeditionSummary | null,
  };
}

let unboxRollCounter = 1;

export const useGameStore = create<GameStoreState>((set, get) => ({
  ...createInitialSessionState(),

  setAppScreen(screen) {
    const prev = get();
    if (screen !== 'island' && prev.isTestIsland) {
      get().exitTestIsland();
      if (screen === 'hub') return;
    }

    const current = get();
    let nextActiveExpedition: ActiveExpeditionStats | null = current.activeExpedition;
    let nextLastSummary: ExpeditionSummary | null = current.lastExpeditionSummary;

    if (screen === 'island') {
      if (!current.isTestIsland) {
        nextActiveExpedition = createActiveExpedition(
          current.currentChapter,
          current.currentSiteSeed,
        );
        nextLastSummary = null;
      } else {
        nextActiveExpedition = null;
      }
    } else if (screen === 'hub') {
      if (prev.appScreen === 'island' && !prev.isTestIsland && prev.activeExpedition) {
        const exp = prev.activeExpedition;
        const hasActivity =
          exp.voxelsCarved > 0 ||
          exp.rfEarned > 0 ||
          exp.chestsExtracted.length > 0 ||
          exp.maxDepthM >= 3;

        if (hasActivity) {
          const maxDur = getPickaxeTier(prev.equipment.pickaxeLevel).maxDurability;
          const pickaxeDurabilityEndPct = Math.max(
            0,
            Math.min(100, Math.round((prev.equipment.pickaxeDurability / maxDur) * 100)),
          );
          nextLastSummary = {
            chapterId: exp.chapterId,
            siteSeed: exp.siteSeed,
            startedAt: exp.startedAt,
            durationSec: Math.max(0, Math.round((Date.now() - exp.startedAt) / 1000)),
            maxDepthM: exp.maxDepthM,
            voxelsCarved: exp.voxelsCarved,
            rfEarned: exp.rfEarned,
            chestsExtracted: exp.chestsExtracted.map((c) => ({ ...c })),
            pickaxeDurabilityEndPct,
          };
        } else {
          nextLastSummary = null;
        }
      }
      nextActiveExpedition = null;
    } else {
      nextActiveExpedition = null;
      nextLastSummary = null;
    }

    set({
      appScreen: screen,
      activeModal: null,
      inspectedArtifactId: null,
      uiMode: screen === 'island' || screen === 'museum_3d' ? 'exploring' : 'modal',
      digProgress: 0,
      retreatHoldProgress: 0,
      crosshairTarget: DEFAULT_CROSSHAIR_TARGET,
      activeExpedition: nextActiveExpedition,
      lastExpeditionSummary: nextLastSummary,
    });
  },

  recordExpeditionDig(depthM) {
    const state = get();
    if (state.isTestIsland || state.appScreen !== 'island') return;
    const cleanDepth = Number.isFinite(depthM) ? Math.max(0, Math.round(depthM)) : 0;
    const exp =
      state.activeExpedition ??
      createActiveExpedition(state.currentChapter, state.currentSiteSeed);
    set({
      activeExpedition: {
        ...exp,
        voxelsCarved: exp.voxelsCarved + 1,
        maxDepthM: Math.max(exp.maxDepthM, cleanDepth),
      },
    });
  },

  updateExpeditionMaxDepth(depthM) {
    const state = get();
    if (state.isTestIsland || state.appScreen !== 'island') return;
    const cleanDepth = Number.isFinite(depthM) ? Math.max(0, Math.round(depthM)) : 0;
    const exp =
      state.activeExpedition ??
      createActiveExpedition(state.currentChapter, state.currentSiteSeed);
    if (cleanDepth <= exp.maxDepthM) return;
    set({
      activeExpedition: {
        ...exp,
        maxDepthM: cleanDepth,
      },
    });
  },

  dismissExpeditionSummary() {
    set({ lastExpeditionSummary: null });
  },

  setHubSection(section) {
    set({
      hubSection: section,
      activeModal: null,
      inspectedArtifactId: null,
    });
  },

  setShowHubIntro(show) {
    set({ showHubIntro: show });
  },

  enterTestIsland() {
    const state = get();
    const snapshot = state.isTestIsland
      ? state.savedRealProgressSnapshot
      : clonePlayerProgress(extractProgress(state));
    const maxDur = getPickaxeTier(state.equipment.pickaxeLevel).maxDurability;

    worldRuntime.initTestSite();
    set({
      savedRealProgressSnapshot: snapshot,
      isTestIsland: true,
      appScreen: 'island',
      uiMode: 'exploring',
      activeModal: null,
      inspectedArtifactId: null,
      currentChapter: 'dong_son',
      currentSiteSeed: TEST_ISLAND_SEED,
      hintedChestId: null,
      chestBag: [],
      equipment: {
        ...state.equipment,
        pickaxeDurability: maxDur,
        flashlightBattery: 100,
      },
      consumables: { ...SANDBOX_CONSUMABLES },
      lastRadarScan: null,
      digProgress: 0,
      retreatHoldProgress: 0,
      crosshairTarget: DEFAULT_CROSSHAIR_TARGET,
      activeExpedition: null,
      lastExpeditionSummary: null,
    });
  },

  exitTestIsland() {
    const state = get();
    const snapshot = state.savedRealProgressSnapshot;
    if (snapshot) {
      const restored = clonePlayerProgress(snapshot);
      worldRuntime.initSite(restored.currentChapter, restored.currentSiteSeed);
      set({
        ...restored,
        isTestIsland: false,
        savedRealProgressSnapshot: null,
        appScreen: 'hub',
        uiMode: 'modal',
        activeModal: null,
        inspectedArtifactId: null,
        lastRadarScan: null,
        digProgress: 0,
        retreatHoldProgress: 0,
        crosshairTarget: DEFAULT_CROSSHAIR_TARGET,
        activeExpedition: null,
        lastExpeditionSummary: null,
      });
    } else {
      worldRuntime.isTestIsland = false;
      set({
        isTestIsland: false,
        savedRealProgressSnapshot: null,
        appScreen: 'hub',
        uiMode: 'modal',
        activeModal: null,
        inspectedArtifactId: null,
        lastRadarScan: null,
        digProgress: 0,
        retreatHoldProgress: 0,
        crosshairTarget: DEFAULT_CROSSHAIR_TARGET,
        activeExpedition: null,
        lastExpeditionSummary: null,
      });
    }
  },

  setSandboxEquipmentLevel(slot, level) {
    const state = get();
    if (!state.isTestIsland) return;
    const lv = clampLevel(level);
    const eq = state.equipment;

    if (slot === 'pickaxe') {
      set({
        equipment: {
          ...eq,
          pickaxeLevel: lv,
          pickaxeDurability: getPickaxeTier(lv).maxDurability,
        },
      });
    } else if (slot === 'trowel') {
      set({ equipment: { ...eq, trowelLevel: lv } });
    } else if (slot === 'radar') {
      set({ equipment: { ...eq, radarLevel: lv } });
    } else if (slot === 'flashlight') {
      set({ equipment: { ...eq, flashlightLevel: lv, flashlightBattery: 100 } });
    } else {
      set({ equipment: { ...eq, backpackLevel: lv } });
    }
    worldRuntime.pushAudio({ kind: 'ui_click' });
  },

  refillSandboxSupplies() {
    const state = get();
    if (!state.isTestIsland) return;
    const maxDur = getPickaxeTier(state.equipment.pickaxeLevel).maxDurability;
    const c = state.consumables;
    set({
      equipment: {
        ...state.equipment,
        pickaxeDurability: maxDur,
        flashlightBattery: 100,
      },
      consumables: {
        battery_pack: Math.min(99, c.battery_pack + 20),
        illuminator: Math.min(99, c.illuminator + 20),
        ladder: Math.min(99, c.ladder + 20),
        spray_paint_charges: Math.min(99, c.spray_paint_charges + 50),
        bomb_standard: Math.min(99, c.bomb_standard + 20),
        bomb_seismic: Math.min(99, c.bomb_seismic + 20),
      },
    });
    worldRuntime.pushAudio({ kind: 'ui_click' });
  },

  resetTestIsland() {
    const state = get();
    if (!state.isTestIsland) return;
    const maxDur = getPickaxeTier(state.equipment.pickaxeLevel).maxDurability;
    worldRuntime.initTestSite();
    set({
      chestBag: [],
      hintedChestId: null,
      lastRadarScan: null,
      digProgress: 0,
      retreatHoldProgress: 0,
      crosshairTarget: DEFAULT_CROSSHAIR_TARGET,
      equipment: {
        ...state.equipment,
        pickaxeDurability: maxDur,
        flashlightBattery: 100,
      },
    });
    worldRuntime.pushAudio({ kind: 'ui_click' });
  },

  switchActiveUser(userId, displayName) {
    set({
      isTestIsland: false,
      savedRealProgressSnapshot: null,
      activeExpedition: null,
      lastExpeditionSummary: null,
    });
    setActiveUserSaveKey(userId);
    const loaded = get().loadFromLocalStorage();
    const cleanName = displayName?.trim().slice(0, 24);
    if (loaded) {
      if (cleanName) {
        set({ displayName: cleanName });
      }
      return true;
    }

    const prev = get();
    const fresh = createDefaultProgress();
    worldRuntime.initSite(fresh.currentChapter, fresh.currentSiteSeed);
    set({
      ...fresh,
      answeredQuizIds: [],
      readStoryIds: [],
      pendingCampChests: [],
      displayName: cleanName || 'Nhà Khảo Cổ',
      coop: { ...DEFAULT_COOP_STATE },
      activeTool: 'pickaxe',
      lastRadarScan: null,
      digProgress: 0,
      retreatHoldProgress: 0,
      crosshairTarget: DEFAULT_CROSSHAIR_TARGET,
      appScreen: prev.appScreen,
      hubSection: prev.hubSection,
      soundMuted: prev.soundMuted,
    });
    get().saveToLocalStorage();
    return false;
  },

  setActiveTool(tool) {
    if (get().activeTool === tool) return;
    set({ activeTool: tool });
    worldRuntime.pushAudio({ kind: 'tool_switch' });
  },

  cycleSecondaryMode(shiftHeld = false) {
    const state = get();
    if (state.activeTool === 'bomb') {
      set({
        bombVariant: state.bombVariant === 'bomb_standard' ? 'bomb_seismic' : 'bomb_standard',
      });
      worldRuntime.pushAudio({ kind: 'ui_click' });
      return;
    }
    if (state.activeTool === 'spray_paint') {
      if (shiftHeld) {
        set({ sprayColorIndex: (state.sprayColorIndex + 1) % SPRAY_COLORS.length });
      } else {
        set({ spraySymbolIndex: (state.spraySymbolIndex + 1) % SPRAY_SYMBOLS.length });
      }
      worldRuntime.pushAudio({ kind: 'ui_click' });
    }
  },

  setUiMode(mode) {
    set({ uiMode: mode });
  },

  openModal(modal, artifactId) {
    set({
      activeModal: modal,
      uiMode: 'modal',
      inspectedArtifactId: artifactId ?? null,
    });
    worldRuntime.pushAudio({ kind: 'ui_click' });
  },

  closeModal() {
    set({
      activeModal: null,
      uiMode: 'exploring',
      inspectedArtifactId: null,
    });
  },

  toggleSoundMuted() {
    set((s) => ({ soundMuted: !s.soundMuted }));
  },

  toggleFlashlight() {
    set((s) => ({
      equipment: {
        ...s.equipment,
        flashlightOn: !s.equipment.flashlightOn,
      },
    }));
    worldRuntime.pushAudio({ kind: 'flashlight_toggle' });
  },

  setCrosshairTarget(target) {
    set({ crosshairTarget: target });
  },

  setDigProgress(progress) {
    set({ digProgress: Math.max(0, Math.min(1, progress)) });
  },

  setRetreatHoldProgress(progress) {
    set({ retreatHoldProgress: Math.max(0, Math.min(1, progress)) });
  },

  setLastRadarScan(scan) {
    set({ lastRadarScan: scan });
  },

  triggerBufferBanner(durationMs = 3500, nowMs = Date.now()) {
    set({ bufferBannerUntilMs: nowMs + durationMs });
  },

  setLastDropToast(toast) {
    set({ lastDropToast: toast });
  },

  clearExtractedChestBanner() {
    set({ lastExtractedChestBanner: null });
  },

  setEquipmentDurability(durability) {
    set((s) => {
      const maxDur = getPickaxeTier(s.equipment.pickaxeLevel).maxDurability;
      return {
        equipment: {
          ...s.equipment,
          pickaxeDurability: Math.max(0, Math.min(maxDur, durability)),
        },
      };
    });
  },

  setFlashlightBattery(battery) {
    set((s) => ({
      equipment: {
        ...s.equipment,
        flashlightBattery: Math.max(0, Math.min(100, battery)),
      },
    }));
  },

  addRewards(rf, kp = 0) {
    const addRf = Math.max(0, Math.floor(rf));
    const addKp = Math.max(0, Math.floor(kp));
    if (addRf === 0 && addKp === 0) return;
    set((s) => {
      const shouldTrackExpedition = addRf > 0 && s.appScreen === 'island' && !s.isTestIsland;
      const nextExp = shouldTrackExpedition
        ? {
            ...(s.activeExpedition ?? createActiveExpedition(s.currentChapter, s.currentSiteSeed)),
            rfEarned: (s.activeExpedition?.rfEarned ?? 0) + addRf,
          }
        : s.activeExpedition;
      return {
        rf: s.rf + addRf,
        kp: s.kp + addKp,
        activeExpedition: nextExp,
      };
    });
  },

  getPickaxeRepairCost() {
    const { equipment } = get();
    return calcRepairCostRf(equipment.pickaxeLevel, equipment.pickaxeDurability);
  },

  repairPickaxe() {
    const state = get();
    const maxDur = getPickaxeTier(state.equipment.pickaxeLevel).maxDurability;
    const missing = Math.max(0, maxDur - state.equipment.pickaxeDurability);
    if (missing <= 0) {
      return { repaired: 0, costRf: 0 };
    }

    const fullCost = calcRepairCostRf(state.equipment.pickaxeLevel, state.equipment.pickaxeDurability);
    let repaired = 0;
    let costRf = 0;

    if (state.rf >= fullCost) {
      repaired = missing;
      costRf = fullCost;
    } else if (state.rf > 0) {
      // Partial repair anti-softlock fallback
      const affordable = Math.min(missing, Math.floor(state.rf / REPAIR_COST_PER_DURABILITY));
      if (affordable <= 0) {
        return { repaired: 0, costRf: 0 };
      }
      repaired = affordable;
      costRf = Math.min(state.rf, Math.ceil(affordable * REPAIR_COST_PER_DURABILITY));
    } else {
      return { repaired: 0, costRf: 0 };
    }

    set({
      rf: state.rf - costRf,
      equipment: {
        ...state.equipment,
        pickaxeDurability: Math.min(maxDur, state.equipment.pickaxeDurability + repaired),
      },
    });
    get().saveToLocalStorage();
    return { repaired, costRf };
  },

  upgradeEquipment(slot) {
    const state = get();
    const eq = state.equipment;

    if (slot === 'pickaxe') {
      if (eq.pickaxeLevel >= 5) return false;
      const nextLv = (eq.pickaxeLevel + 1) as EquipmentLevel;
      const nextTier = getPickaxeTier(nextLv);
      if (state.rf < nextTier.upgradeCostRf) return false;
      set({
        rf: state.rf - nextTier.upgradeCostRf,
        equipment: {
          ...eq,
          pickaxeLevel: nextLv,
          pickaxeDurability: nextTier.maxDurability,
        },
      });
      get().saveToLocalStorage();
      return true;
    }

    if (slot === 'trowel') {
      if (eq.trowelLevel >= 5) return false;
      const nextLv = (eq.trowelLevel + 1) as EquipmentLevel;
      const nextTier = getTrowelTier(nextLv);
      if (state.rf < nextTier.upgradeCostRf) return false;
      set({
        rf: state.rf - nextTier.upgradeCostRf,
        equipment: { ...eq, trowelLevel: nextLv },
      });
      get().saveToLocalStorage();
      return true;
    }

    if (slot === 'radar') {
      if (eq.radarLevel >= 5) return false;
      const nextLv = (eq.radarLevel + 1) as EquipmentLevel;
      const nextTier = getRadarTier(nextLv);
      if (state.rf < nextTier.upgradeCostRf) return false;
      set({
        rf: state.rf - nextTier.upgradeCostRf,
        equipment: { ...eq, radarLevel: nextLv },
      });
      get().saveToLocalStorage();
      return true;
    }

    if (slot === 'flashlight') {
      if (eq.flashlightLevel >= 5) return false;
      const nextLv = (eq.flashlightLevel + 1) as EquipmentLevel;
      const nextTier = getFlashlightTier(nextLv);
      if (state.rf < nextTier.upgradeCostRf) return false;
      set({
        rf: state.rf - nextTier.upgradeCostRf,
        equipment: {
          ...eq,
          flashlightLevel: nextLv,
          flashlightBattery: 100,
        },
      });
      get().saveToLocalStorage();
      return true;
    }

    // backpack
    if (eq.backpackLevel >= 5) return false;
    const nextLv = (eq.backpackLevel + 1) as EquipmentLevel;
    const nextTier = getBackpackTier(nextLv);
    if (state.rf < nextTier.upgradeCostRf) return false;
    set({
      rf: state.rf - nextTier.upgradeCostRf,
      equipment: { ...eq, backpackLevel: nextLv },
    });
    get().saveToLocalStorage();
    return true;
  },

  buyConsumable(itemId, qty = 1) {
    const count = Math.floor(qty);
    if (count <= 0) return false;
    const def = CONSUMABLES_BY_ID[itemId];
    if (!def) return false;

    const state = get();
    const totalCost = def.costRf * count;
    if (state.rf < totalCost) return false;

    const key = def.inventoryKey;
    set({
      rf: state.rf - totalCost,
      consumables: {
        ...state.consumables,
        [key]: state.consumables[key] + def.grantAmount * count,
      },
    });
    get().saveToLocalStorage();
    return true;
  },

  useBatteryPackAction() {
    const state = get();
    const res = applyBatteryPack(state.equipment, state.consumables);
    if (!res.applied) return false;
    set({
      equipment: {
        ...state.equipment,
        flashlightBattery: res.newBattery,
      },
      consumables: {
        ...state.consumables,
        battery_pack: res.remainingPacks,
      },
    });
    worldRuntime.pushAudio({ kind: 'ui_click' });
    return true;
  },

  consumeInventoryItem(itemId) {
    const def = CONSUMABLES_BY_ID[itemId];
    if (!def) return false;
    const state = get();
    const key = def.inventoryKey;
    if (state.consumables[key] <= 0) return false;
    set({
      consumables: {
        ...state.consumables,
        [key]: state.consumables[key] - 1,
      },
    });
    return true;
  },

  refundLadder() {
    set((s) => ({
      consumables: {
        ...s.consumables,
        ladder: s.consumables.ladder + 1,
      },
    }));
  },

  addExtractedChest(item) {
    const state = get();
    const capacity = getBackpackTier(state.equipment.backpackLevel).chestSlots;
    if (state.chestBag.length >= capacity) return false;
    const nextBag = [...state.chestBag, item];
    const shouldTrackExpedition = state.appScreen === 'island' && !state.isTestIsland;
    const nextExp = shouldTrackExpedition
      ? {
          ...(state.activeExpedition ??
            createActiveExpedition(state.currentChapter, state.currentSiteSeed)),
          chestsExtracted: [
            ...(state.activeExpedition?.chestsExtracted ?? []),
            { tier: item.tier, grade: item.grade },
          ],
        }
      : state.activeExpedition;
    set({
      chestBag: nextBag,
      activeExpedition: nextExp,
      hintedChestId:
        state.hintedChestId && item.uid.includes(state.hintedChestId)
          ? null
          : state.hintedChestId,
      lastExtractedChestBanner: {
        tier: item.tier,
        grade: item.grade,
        integrity: item.integrity,
        chapterId: item.chapterId,
        bagCount: nextBag.length,
        maxBagSlots: capacity,
        atMs: Date.now(),
      },
    });
    get().saveToLocalStorage();
    return true;
  },

  openNextChest(uid, rng) {
    const state = get();
    if (state.chestBag.length === 0) return null;

    const idx = uid !== undefined ? state.chestBag.findIndex((c) => c.uid === uid) : 0;
    if (idx < 0) return null;

    const item = state.chestBag[idx];
    const activeRng =
      rng ??
      mulberry32(
        ((state.currentSiteSeed ^ (unboxRollCounter++ * 0x9e3779b1) ^ Date.now()) >>> 0) || 1,
      );

    const result = openChest(item, state.museum, activeRng);
    const nextBag = state.chestBag.filter((_, i) => i !== idx);
    let nextPending = state.pendingCampChests;
    const capacity = getBackpackTier(state.equipment.backpackLevel).chestSlots;
    if (nextPending.length > 0 && nextBag.length < capacity) {
      const [promoted, ...restPending] = nextPending;
      nextBag.push(promoted);
      nextPending = restPending;
    }

    set({
      chestBag: nextBag,
      pendingCampChests: nextPending,
      rf: state.rf + result.rfGained,
      kp: state.kp + result.kpGained,
      museum: {
        ...state.museum,
        [result.artifact.id]: result.updatedEntry,
      },
    });

    worldRuntime.pushAudio({ kind: 'unbox_fanfare', rarity: result.rolledRarity });
    get().saveToLocalStorage();
    return result;
  },

  unlockChapter(chapterId) {
    const state = get();
    if (state.unlockedChapters.includes(chapterId)) return true;
    if (!isChapterUnlockable(chapterId, state.kp)) return false;

    set({
      unlockedChapters: [...state.unlockedChapters, chapterId],
    });
    get().saveToLocalStorage();
    return true;
  },

  selectChapter(chapterId, seed) {
    const state = get();
    if (!state.unlockedChapters.includes(chapterId)) return false;
    const nextSeed = seed !== undefined ? seed >>> 0 : getChapter(chapterId).defaultSeed;

    worldRuntime.initSite(chapterId, nextSeed);
    set({
      currentChapter: chapterId,
      currentSiteSeed: nextSeed,
      hintedChestId: null,
      lastRadarScan: null,
      digProgress: 0,
      crosshairTarget: DEFAULT_CROSSHAIR_TARGET,
      equipment: {
        ...state.equipment,
        flashlightBattery: 100,
      },
    });
    get().saveToLocalStorage();
    return true;
  },

  generateNewSiteSeed(seed) {
    const state = get();
    const nextSeed =
      seed !== undefined
        ? seed >>> 0
        : ((Math.imul(state.currentSiteSeed, 1664525) + 1013904223) >>> 0) || 1;

    worldRuntime.initSite(state.currentChapter, nextSeed);
    set({
      currentSiteSeed: nextSeed,
      hintedChestId: null,
      lastRadarScan: null,
      digProgress: 0,
      crosshairTarget: DEFAULT_CROSSHAIR_TARGET,
      equipment: {
        ...state.equipment,
        flashlightBattery: 100,
      },
    });
    get().saveToLocalStorage();
    return nextSeed;
  },

  claimLoreQuizReward(quizId, answerIndex) {
    const state = get();
    const quiz = LORE_QUIZZES_BY_ID[quizId];
    if (!quiz || answerIndex !== quiz.correctIndex) {
      return {
        correct: false,
        kpGained: 0,
        hintedChestId: state.hintedChestId,
      };
    }

    if (state.answeredQuizIds.includes(quizId)) {
      return {
        correct: true,
        kpGained: 0,
        hintedChestId: state.hintedChestId,
      };
    }

    // M13: Lore quizzes award Knowledge Points (+KP) purely; Radar stays Hot-Cold with no free hints.
    set({
      kp: state.kp + quiz.kpReward,
      answeredQuizIds: [...state.answeredQuizIds, quizId],
      hintedChestId: null,
    });
    get().saveToLocalStorage();

    return {
      correct: true,
      kpGained: quiz.kpReward,
      hintedChestId: null,
    };
  },

  claimStoryReadReward(artifactId) {
    const state = get();
    const story = ARTIFACT_STORIES_BY_ID[artifactId];
    if (!story) {
      return { awarded: false, kpGained: 0 };
    }
    // Must own the artifact in museum (and not be in Test Island sandbox)
    if (state.isTestIsland || !state.museum[artifactId]) {
      return { awarded: false, kpGained: 0 };
    }
    if (state.readStoryIds.includes(artifactId)) {
      return { awarded: false, kpGained: 0 };
    }
    set({
      kp: state.kp + story.storyKpReward,
      readStoryIds: [...state.readStoryIds, artifactId],
    });
    get().saveToLocalStorage();
    return {
      awarded: true,
      kpGained: story.storyKpReward,
    };
  },

  setDisplayName(name) {
    const clean = name.trim().slice(0, 24) || 'Nhà Khảo Cổ';
    set({ displayName: clean });
  },

  setCoopState(partial) {
    set((s) => {
      const nextPeers = partial.peers ?? s.coop.peers;
      return {
        coop: {
          ...s.coop,
          ...partial,
          peers: nextPeers,
          peerIds: partial.peerIds ?? nextPeers.map((p) => p.playerId),
        },
      };
    });
  },

  receiveInstancedChestAward(item, extractedBy) {
    const state = get();
    const capacity = getBackpackTier(state.equipment.backpackLevel).chestSlots;
    const queuedToCamp = state.chestBag.length >= capacity;
    const shouldTrackExpedition = state.appScreen === 'island' && !state.isTestIsland;
    const nextExp = shouldTrackExpedition
      ? {
          ...(state.activeExpedition ??
            createActiveExpedition(state.currentChapter, state.currentSiteSeed)),
          chestsExtracted: [
            ...(state.activeExpedition?.chestsExtracted ?? []),
            { tier: item.tier, grade: item.grade },
          ],
        }
      : state.activeExpedition;

    const nowMs = Date.now();
    if (queuedToCamp) {
      set({
        pendingCampChests: [...state.pendingCampChests, item],
        activeExpedition: nextExp,
        lastExtractedChestBanner: {
          tier: item.tier,
          grade: item.grade,
          integrity: item.integrity,
          chapterId: item.chapterId,
          bagCount: state.chestBag.length,
          maxBagSlots: capacity,
          atMs: nowMs,
        },
        coop: {
          ...state.coop,
          lastAwardBanner: {
            extractedBy,
            tier: item.tier,
            grade: item.grade,
            queuedToCamp: true,
            atMs: nowMs,
          },
        },
      });
    } else {
      const nextBag = [...state.chestBag, item];
      set({
        chestBag: nextBag,
        activeExpedition: nextExp,
        lastExtractedChestBanner: {
          tier: item.tier,
          grade: item.grade,
          integrity: item.integrity,
          chapterId: item.chapterId,
          bagCount: nextBag.length,
          maxBagSlots: capacity,
          atMs: nowMs,
        },
        coop: {
          ...state.coop,
          lastAwardBanner: {
            extractedBy,
            tier: item.tier,
            grade: item.grade,
            queuedToCamp: false,
            atMs: nowMs,
          },
        },
      });
    }
    worldRuntime.pushAudio({ kind: 'chest_extracted' });
    get().saveToLocalStorage();
    return { queuedToCamp };
  },

  applyCloudProgress(serverProgress) {
    const local = get();
    // Safe merge: keep the higher RF/KP, union unlockedChapters, and merge best museum grades
    const mergedMuseum: Record<string, MuseumEntry> = { ...local.museum };
    const gradeRank: Record<QualityGrade, number> = { S: 3, A: 2, B: 1 };
    for (const [id, sEntry] of Object.entries(serverProgress.museum ?? {})) {
      const lEntry = mergedMuseum[id];
      if (!lEntry) {
        mergedMuseum[id] = sEntry;
      } else {
        const bestGrade =
          gradeRank[sEntry.bestGrade] > gradeRank[lEntry.bestGrade]
            ? sEntry.bestGrade
            : lEntry.bestGrade;
        mergedMuseum[id] = {
          artifactId: id,
          bestGrade,
          discoveredCount: Math.max(lEntry.discoveredCount, sEntry.discoveredCount),
          firstFoundAt: Math.min(lEntry.firstFoundAt, sEntry.firstFoundAt),
        };
      }
    }
    const unlockedSet = new Set<ChapterId>([
      ...local.unlockedChapters,
      ...(serverProgress.unlockedChapters ?? ['dong_son']),
    ]);
    set({
      rf: Math.max(local.rf, serverProgress.rf ?? 0),
      kp: Math.max(local.kp, serverProgress.kp ?? 0),
      unlockedChapters: Array.from(unlockedSet),
      museum: mergedMuseum,
    });
    get().saveToLocalStorage();
  },

  saveToLocalStorage() {
    const state = get();
    if (state.isTestIsland) return;
    const raw = serializeSave(
      extractProgress(state),
      state.answeredQuizIds,
      Date.now(),
      state.readStoryIds,
    );
    activeStorageAdapter.setItem(activeSaveStorageKey, raw);
  },

  loadFromLocalStorage() {
    const raw = activeStorageAdapter.getItem(activeSaveStorageKey);
    if (!raw) return false;
    const loaded = deserializeSave(raw);
    if (!loaded) return false;

    worldRuntime.initSite(loaded.progress.currentChapter, loaded.progress.currentSiteSeed);
    set({
      ...loaded.progress,
      answeredQuizIds: loaded.answeredQuizIds,
      readStoryIds: loaded.readStoryIds,
      lastRadarScan: null,
      digProgress: 0,
      crosshairTarget: DEFAULT_CROSSHAIR_TARGET,
    });
    return true;
  },

  saveToStorage() {
    get().saveToLocalStorage();
  },

  loadFromStorage() {
    return get().loadFromLocalStorage();
  },

  resetProgress(seed) {
    activeStorageAdapter.removeItem(activeSaveStorageKey);
    const prev = get();
    const next = createInitialSessionState(seed);
    worldRuntime.initSite(next.currentChapter, next.currentSiteSeed);
    set({
      ...next,
      appScreen: prev.appScreen,
      hubSection: prev.hubSection,
      displayName: prev.displayName,
    });
  },
}));

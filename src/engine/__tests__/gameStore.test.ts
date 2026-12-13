import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { LORE_QUIZZES_BY_CHAPTER } from '../../data/loreQuizzes';
import {
  deserializeSave,
  SAVE_STORAGE_KEY,
  setStorageAdapter,
  useGameStore,
  type StorageAdapter,
} from '../../store/useGameStore';
import { worldRuntime } from '../../store/worldRuntime';
import { tickTrowelClean } from '../chestEngine';
import { createDigAccumulator, tickMining } from '../miningEngine';
import { mulberry32 } from '../prng';
import { scanRadar } from '../radarEngine';

function createMemoryStorage(): { adapter: StorageAdapter; map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    adapter: {
      getItem: (key) => map.get(key) ?? null,
      setItem: (key, val) => {
        map.set(key, val);
      },
      removeItem: (key) => {
        map.delete(key);
      },
    },
  };
}

function collectNonTestTsFiles(dirPath: string): string[] {
  const entries = readdirSync(dirPath, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    if (entry.name === '__tests__') continue;
    const fullPath = join(dirPath, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectNonTestTsFiles(fullPath));
    } else if (entry.isFile() && entry.name.endsWith('.ts')) {
      files.push(fullPath);
    }
  }
  return files;
}

function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');
}

describe('M2 — Track A Purity Audit (src/engine/ & src/store/)', () => {
  it('has zero three, @react-three, window, or document imports/references across src/engine and src/store', () => {
    const root = resolve(process.cwd(), 'src');
    const files = [
      ...collectNonTestTsFiles(join(root, 'engine')),
      ...collectNonTestTsFiles(join(root, 'store')),
    ];
    expect(files.length).toBeGreaterThanOrEqual(14);

    const forbidden: ReadonlyArray<{ label: string; regex: RegExp }> = [
      { label: 'three import', regex: /from\s+['"]three(?:\/[^'"]*)?['"]/ },
      { label: 'three require', regex: /require\(\s*['"]three(?:\/[^'"]*)?['"]\s*\)/ },
      { label: '@react-three import', regex: /from\s+['"]@react-three\/[^'"]+['"]/ },
      { label: 'window reference', regex: /\bwindow\b/ },
      { label: 'document reference', regex: /\bdocument\b/ },
    ];

    for (const filePath of files) {
      const code = stripComments(readFileSync(filePath, 'utf8'));
      for (const { label, regex } of forbidden) {
        expect(code, `${filePath} must not contain ${label}`).not.toMatch(regex);
      }
    }
  });
});

describe('T2.4 — WorldRuntime & Zustand Game Store (worldRuntime.ts, useGameStore.ts)', () => {
  let mem: ReturnType<typeof createMemoryStorage>;

  beforeEach(() => {
    mem = createMemoryStorage();
    setStorageAdapter(mem.adapter);
    useGameStore.getState().resetProgress(1001);
  });

  it('manages FX/Audio queues and applies deterministic WorldOps in worldRuntime', () => {
    worldRuntime.drainFxQueue();
    worldRuntime.drainAudioQueue();

    worldRuntime.pushFx({
      kind: 'spark',
      position: [10, 10, 10],
      colorHex: '#7DD3FC',
      count: 12,
    });
    worldRuntime.pushAudio({ kind: 'coin_drop' });

    const fx = worldRuntime.drainFxQueue();
    const audio = worldRuntime.drainAudioQueue();
    expect(fx).toHaveLength(1);
    expect(fx[0].kind).toBe('spark');
    expect(audio).toHaveLength(1);
    expect(audio[0].kind).toBe('coin_drop');
    expect(worldRuntime.drainFxQueue()).toHaveLength(0);
    expect(worldRuntime.drainAudioQueue()).toHaveLength(0);

    const startEntitiesVer = worldRuntime.worldEntitiesVersion;
    worldRuntime.applyWorldOp({
      type: 'place_ladder',
      ladder: {
        id: 'lad_op_1',
        position: [32, 30, 48],
        normal: [0, 0, -1],
        heightM: 3,
        placedAt: 1,
      },
    });
    expect(worldRuntime.placedLadders).toHaveLength(1);
    expect(worldRuntime.worldEntitiesVersion).toBe(startEntitiesVer + 1);

    worldRuntime.applyWorldOp({ type: 'remove_ladder', ladderId: 'lad_op_1' });
    expect(worldRuntime.placedLadders).toHaveLength(0);

    const chest = worldRuntime.buriedChests[0];
    worldRuntime.applyWorldOp({ type: 'chest_damage', chestId: chest.id, source: 'pickaxe' });
    expect(chest.bufferTriggered).toBe(true);
    expect(chest.integrity).toBe(100);
    worldRuntime.applyWorldOp({ type: 'chest_damage', chestId: chest.id, source: 'pickaxe' });
    expect(chest.integrity).toBe(80);
    worldRuntime.applyWorldOp({ type: 'chest_clean', chestId: chest.id, deltaClay: 40 });
    expect(chest.clayRemaining).toBe(60);
    const extractedChunks = worldRuntime.applyWorldOp({
      type: 'chest_extracted',
      chestId: chest.id,
      tier: chest.tier,
      integrity: 80,
      grade: 'A',
    });
    expect(chest.extracted).toBe(true);
    expect(extractedChunks.length).toBeGreaterThan(0);
  });

  it('executes the complete economy loop: repair, upgrade, consumables, bag limit, unboxing, chapters & quizzes', () => {
    const store = useGameStore.getState();
    expect(store.unlockedChapters).toEqual(['dong_son']);
    expect(store.equipment.pickaxeLevel).toBe(1);
    expect(store.equipment.pickaxeDurability).toBe(100);

    // 1. Repair pickaxe (50 missing * 0.4 = 20 RF)
    store.addRewards(400, 0);
    store.setEquipmentDurability(50);
    expect(useGameStore.getState().getPickaxeRepairCost()).toBe(20);
    const repairRes = useGameStore.getState().repairPickaxe();
    expect(repairRes).toEqual({ repaired: 50, costRf: 20 });
    expect(useGameStore.getState().rf).toBe(380);
    expect(useGameStore.getState().equipment.pickaxeDurability).toBe(100);

    // 2. Upgrade Pickaxe Lv.1 -> Lv.2 (300 RF, refills maxDurability to 180)
    expect(useGameStore.getState().upgradeEquipment('pickaxe')).toBe(true);
    expect(useGameStore.getState().equipment.pickaxeLevel).toBe(2);
    expect(useGameStore.getState().equipment.pickaxeDurability).toBe(180);
    expect(useGameStore.getState().rf).toBe(80);

    // 3. Consumables: buy spray_paint (30 RF -> +12 charges); bomb_seismic (180 RF) rejected
    expect(useGameStore.getState().buyConsumable('spray_paint')).toBe(true);
    expect(useGameStore.getState().consumables.spray_paint_charges).toBe(12);
    expect(useGameStore.getState().rf).toBe(50);
    expect(useGameStore.getState().buyConsumable('bomb_seismic')).toBe(false);

    // 4. Battery pack use
    useGameStore.getState().setFlashlightBattery(40);
    expect(useGameStore.getState().useBatteryPackAction()).toBe(true);
    expect(useGameStore.getState().equipment.flashlightBattery).toBe(90);

    // 5. Chest bag capacity (3 slots at Backpack Lv.1) & unboxing
    for (let i = 0; i < 3; i++) {
      expect(
        useGameStore.getState().addExtractedChest({
          uid: `bag_${i}`,
          chapterId: 'dong_son',
          tier: 'common_chest',
          integrity: 100,
          grade: 'S',
        }),
      ).toBe(true);
    }
    expect(
      useGameStore.getState().addExtractedChest({
        uid: 'bag_overflow',
        chapterId: 'dong_son',
        tier: 'common_chest',
        integrity: 100,
        grade: 'S',
      }),
    ).toBe(false);

    worldRuntime.drainAudioQueue();
    const unbox = useGameStore.getState().openNextChest('bag_0', mulberry32(123));
    expect(unbox).not.toBeNull();
    expect(useGameStore.getState().chestBag).toHaveLength(2);
    expect(Object.keys(useGameStore.getState().museum)).toHaveLength(1);
    expect(useGameStore.getState().kp).toBeGreaterThan(0);
    expect(worldRuntime.drainAudioQueue().some((a) => a.kind === 'unbox_fanfare')).toBe(true);

    // 6. Lore quiz anti-double-claim & radar hint assignment
    const quiz = LORE_QUIZZES_BY_CHAPTER.dong_son[0];
    const wrongAns = useGameStore
      .getState()
      .claimLoreQuizReward(quiz.id, (quiz.correctIndex + 1) % 4);
    expect(wrongAns.correct).toBe(false);
    expect(wrongAns.kpGained).toBe(0);

    const rightAns = useGameStore.getState().claimLoreQuizReward(quiz.id, quiz.correctIndex);
    expect(rightAns.correct).toBe(true);
    expect(rightAns.kpGained).toBe(quiz.kpReward);
    expect(rightAns.hintedChestId).not.toBeNull();
    expect(worldRuntime.buriedChests.some((c) => c.id === rightAns.hintedChestId)).toBe(true);

    const repeatAns = useGameStore.getState().claimLoreQuizReward(quiz.id, quiz.correctIndex);
    expect(repeatAns.kpGained).toBe(0);

    // 7. Chapter unlock at 350 KP (cumulative, does NOT deduct KP) & new site seed
    useGameStore.getState().resetProgress(1001);
    useGameStore.getState().addRewards(0, 349);
    expect(useGameStore.getState().unlockChapter('cham_pa')).toBe(false);
    useGameStore.getState().addRewards(0, 1);
    expect(useGameStore.getState().unlockChapter('cham_pa')).toBe(true);
    expect(useGameStore.getState().kp).toBe(350);

    const prevVer = worldRuntime.worldVersion;
    expect(useGameStore.getState().selectChapter('cham_pa', 5555)).toBe(true);
    expect(useGameStore.getState().currentChapter).toBe('cham_pa');
    expect(worldRuntime.worldVersion).toBe(prevVer + 1);

    const newSeed = useGameStore.getState().generateNewSiteSeed(7777);
    expect(newSeed).toBe(7777);
    expect(useGameStore.getState().currentSiteSeed).toBe(7777);
    expect(worldRuntime.worldVersion).toBe(prevVer + 2);
  });

  it('round-trips geovault_save_v1 persistence cleanly and survives corrupt payloads', () => {
    useGameStore.getState().addRewards(650, 400);
    useGameStore.getState().upgradeEquipment('pickaxe'); // 300 RF -> 350 RF left, Lv.2
    useGameStore.getState().unlockChapter('cham_pa');
    useGameStore.getState().addExtractedChest({
      uid: 'persist_chest_1',
      chapterId: 'dong_son',
      tier: 'rare_chest',
      integrity: 95,
      grade: 'S',
    });
    useGameStore.getState().saveToStorage();

    expect(mem.map.has(SAVE_STORAGE_KEY)).toBe(true);
    const savedSnapshot = mem.map.get(SAVE_STORAGE_KEY)!;

    // Wipe in-memory state, restore saved string, and reload
    useGameStore.getState().resetProgress(9999);
    mem.map.set(SAVE_STORAGE_KEY, savedSnapshot);
    expect(useGameStore.getState().loadFromStorage()).toBe(true);

    const restored = useGameStore.getState();
    expect(restored.rf).toBe(350);
    expect(restored.kp).toBe(400);
    expect(restored.equipment.pickaxeLevel).toBe(2);
    expect(restored.unlockedChapters).toContain('cham_pa');
    expect(restored.chestBag).toHaveLength(1);
    expect(restored.chestBag[0].uid).toBe('persist_chest_1');

    // Corrupt payloads fail gracefully without throwing
    expect(deserializeSave('not valid json {{{')).toBeNull();
    expect(deserializeSave(JSON.stringify({ schemaVersion: 999, progress: {} }))).toBeNull();
  });

  it('runs a full headless M2 gameplay loop (radar -> mine -> buffer -> trowel -> unbox -> upgrade)', () => {
    useGameStore.getState().resetProgress(1001);
    const chest = worldRuntime.buriedChests.find((c) => c.tier === 'common_chest')!;
    expect(chest).toBeDefined();

    // 1. Scan Radar from 3m away from chest
    const scanOrigin: [number, number, number] = [
      chest.position[0],
      chest.position[1],
      chest.position[2] - 3.0,
    ];
    const scan = scanRadar({
      playerPos: scanOrigin,
      playerYaw: Math.PI,
      chests: worldRuntime.buriedChests,
      radarLevel: useGameStore.getState().equipment.radarLevel,
      hintedChestId: null,
    });
    expect(scan.nearestPing?.chestId).toBe(chest.id);

    // 2. Carve small approach air pocket just outside clay shell, then strike chest with Pickaxe -> Buffer triggers (0 damage)
    worldRuntime.voxelWorld.carveSphere(
      chest.position[0],
      chest.position[1],
      chest.position[2] - 2.2,
      1.3,
      4,
      { excludeClay: true },
    );

    const acc = createDigAccumulator();
    const hitRes = tickMining({
      dt: 0.1,
      isHoldingDig: true,
      origin: [chest.position[0], chest.position[1], chest.position[2] - 2.2],
      direction: [0, 0, 1],
      world: worldRuntime.voxelWorld,
      chests: worldRuntime.buriedChests,
      illuminators: worldRuntime.placedIlluminators,
      equipment: useGameStore.getState().equipment,
      chapterId: useGameStore.getState().currentChapter,
      accumulator: acc,
      rng: mulberry32(42),
    });
    expect(hitRes.status).toBe('chest_buffer_triggered');
    expect(chest.bufferTriggered).toBe(true);
    expect(chest.integrity).toBe(100);

    // 3. Switch to Trowel & Brush -> extract 100% Integrity Grade S chest
    const cleanRes = tickTrowelClean({
      chest,
      dt: 3.1,
      trowelLevel: useGameStore.getState().equipment.trowelLevel,
      currentBagCount: useGameStore.getState().chestBag.length,
      bagCapacity: 3,
      chapterId: useGameStore.getState().currentChapter,
      world: worldRuntime.voxelWorld,
      illuminators: worldRuntime.placedIlluminators,
    });
    expect(cleanRes.status).toBe('extracted');
    expect(cleanRes.extractedItem?.grade).toBe('S');

    // 4. Add to bag & unbox at camp -> receive Dong Son artifact + KP
    expect(useGameStore.getState().addExtractedChest(cleanRes.extractedItem!)).toBe(true);
    const unboxRes = useGameStore.getState().openNextChest(undefined, mulberry32(99));
    expect(unboxRes?.outcome).toBe('new');
    expect(unboxRes?.artifact.chapterId).toBe('dong_son');
    expect(useGameStore.getState().kp).toBeGreaterThan(0);
  });

  it('tracks ExpeditionSummary on normal island runs, snapshots on island -> hub, and excludes localStorage & isTestIsland', () => {
    const store = useGameStore.getState();
    store.setAppScreen('hub');
    expect(useGameStore.getState().activeExpedition).toBeNull();
    expect(useGameStore.getState().lastExpeditionSummary).toBeNull();

    // Enter normal island -> initializes ephemeral activeExpedition
    useGameStore.getState().setAppScreen('island');
    const started = useGameStore.getState().activeExpedition;
    expect(started).not.toBeNull();
    expect(started?.chapterId).toBe('dong_son');
    expect(started?.voxelsCarved).toBe(0);
    expect(started?.rfEarned).toBe(0);
    expect(started?.maxDepthM).toBe(0);
    expect(started?.chestsExtracted).toEqual([]);

    // Accumulate digs, max depth (monotonic), RF earned, extracted chests, and pickaxe wear
    useGameStore.getState().recordExpeditionDig(5);
    useGameStore.getState().recordExpeditionDig(12);
    useGameStore.getState().updateExpeditionMaxDepth(16);
    useGameStore.getState().updateExpeditionMaxDepth(8); // Must not decrease maxDepthM
    useGameStore.getState().addRewards(60, 5);
    useGameStore.getState().addRewards(45, 0);
    expect(
      useGameStore.getState().addExtractedChest({
        uid: 'exp_chest_1',
        chapterId: 'dong_son',
        tier: 'rare_chest',
        integrity: 96,
        grade: 'S',
      }),
    ).toBe(true);
    expect(
      useGameStore.getState().addExtractedChest({
        uid: 'exp_chest_2',
        chapterId: 'dong_son',
        tier: 'common_chest',
        integrity: 75,
        grade: 'A',
      }),
    ).toBe(true);
    useGameStore.getState().setEquipmentDurability(30); // 30 / 100 = 30%

    // Return from normal island -> hub produces ExpeditionSummary snapshot
    useGameStore.getState().setAppScreen('hub');
    expect(useGameStore.getState().activeExpedition).toBeNull();
    const summary = useGameStore.getState().lastExpeditionSummary;
    expect(summary).not.toBeNull();
    expect(summary?.chapterId).toBe('dong_son');
    expect(summary?.siteSeed).toBe(1001);
    expect(summary?.voxelsCarved).toBe(2);
    expect(summary?.maxDepthM).toBe(16);
    expect(summary?.rfEarned).toBe(105);
    expect(summary?.chestsExtracted).toEqual([
      { tier: 'rare_chest', grade: 'S' },
      { tier: 'common_chest', grade: 'A' },
    ]);
    expect(summary?.pickaxeDurabilityEndPct).toBe(30);
    expect(summary?.durationSec).toBeGreaterThanOrEqual(0);

    // Ephemeral session fields must NOT be persisted to localStorage
    useGameStore.getState().saveToStorage();
    const savedRaw = mem.map.get(SAVE_STORAGE_KEY)!;
    expect(savedRaw).toBeDefined();
    expect(savedRaw).not.toContain('activeExpedition');
    expect(savedRaw).not.toContain('lastExpeditionSummary');

    // Dismiss clears summary cleanly
    useGameStore.getState().dismissExpeditionSummary();
    expect(useGameStore.getState().lastExpeditionSummary).toBeNull();

    // Returning from island with zero meaningful activity (< 3m depth, 0 digs/RF/chests) does NOT generate a summary
    useGameStore.getState().setAppScreen('island');
    useGameStore.getState().updateExpeditionMaxDepth(2);
    useGameStore.getState().setAppScreen('hub');
    expect(useGameStore.getState().lastExpeditionSummary).toBeNull();

    // Reaching depth >= 3m counts as expedition activity and resets cleanly when re-entering island
    useGameStore.getState().setAppScreen('island');
    useGameStore.getState().updateExpeditionMaxDepth(4);
    useGameStore.getState().setAppScreen('hub');
    expect(useGameStore.getState().lastExpeditionSummary?.maxDepthM).toBe(4);

    // Starting a new island run clears previous summary and resets counters
    useGameStore.getState().setAppScreen('island');
    expect(useGameStore.getState().lastExpeditionSummary).toBeNull();
    expect(useGameStore.getState().activeExpedition?.voxelsCarved).toBe(0);
    expect(useGameStore.getState().activeExpedition?.maxDepthM).toBe(0);
    useGameStore.getState().setAppScreen('hub');

    // Test Island (isTestIsland === true) MUST NEVER track or emit ExpeditionSummary
    useGameStore.getState().enterTestIsland();
    expect(useGameStore.getState().isTestIsland).toBe(true);
    expect(useGameStore.getState().activeExpedition).toBeNull();
    useGameStore.getState().recordExpeditionDig(22);
    useGameStore.getState().updateExpeditionMaxDepth(30);
    useGameStore.getState().addRewards(250, 0);
    useGameStore.getState().addExtractedChest({
      uid: 'sandbox_chest_1',
      chapterId: 'dong_son',
      tier: 'royal_chest',
      integrity: 100,
      grade: 'S',
    });
    expect(useGameStore.getState().activeExpedition).toBeNull();

    useGameStore.getState().setAppScreen('hub');
    expect(useGameStore.getState().isTestIsland).toBe(false);
    expect(useGameStore.getState().lastExpeditionSummary).toBeNull();

    // Direct exitTestIsland() also never produces a summary
    useGameStore.getState().enterTestIsland();
    useGameStore.getState().recordExpeditionDig(15);
    useGameStore.getState().exitTestIsland();
    expect(useGameStore.getState().lastExpeditionSummary).toBeNull();
  });
});

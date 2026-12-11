import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { PICKAXE_TIERS } from '../../data/equipment';
import {
  SAVE_STORAGE_KEY,
  setActiveUserSaveKey,
  setStorageAdapter,
  useGameStore,
  type StorageAdapter,
} from '../../store/useGameStore';
import { worldRuntime } from '../../store/worldRuntime';
import { createInitialPhysicsState, stepFpsPhysics } from '../fpsPhysics';
import { generateTestSite, TEST_ISLAND_SEED } from '../siteGenerator';
import { WORLD_D, WORLD_H, WORLD_W } from '../voxelWorld';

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

const IDLE = {
  forward: 0,
  right: 0,
  jump: false,
  sprint: false,
  holdingTrowel: false,
  recallHeld: false,
} as const;

describe('Test Island (Đảo Test) — generateTestSite()', () => {
  const site = generateTestSite();

  it('has the specified world size, plaza anchors and exactly 4 chests of the right tiers', () => {
    expect(site.world.density.length).toBe(WORLD_W * WORLD_H * WORLD_D);
    expect(site.surfaceY).toBe(43);
    expect(site.spawnPoint).toEqual([32, 43.2, 32]);
    expect(site.campCenter).toEqual([32, 43, 32]);
    expect(site.chests).toHaveLength(4);
    const tiers = site.chests.map((c) => c.tier).sort();
    expect(tiers).toEqual(['common_chest', 'common_chest', 'rare_chest', 'royal_chest']);
    expect(new Set(site.chests.map((c) => c.id)).size).toBe(4);
    for (const c of site.chests) {
      expect(c.extracted).toBe(false);
      expect(c.bufferTriggered).toBe(false);
      expect(c.clayRemaining).toBeGreaterThan(0);
    }
  });

  it('is 100% deterministic (identical density/material/chests on every call)', () => {
    const again = generateTestSite();
    expect(again.world.material).toEqual(site.world.material);
    expect(again.world.density).toEqual(site.world.density);
    expect(again.chests).toEqual(site.chests);
    expect(TEST_ISLAND_SEED).toBe(999999);
  });

  it('keeps all chests >= 8 m apart and wraps each in a preservation_clay shell', () => {
    for (let i = 0; i < 4; i++) {
      for (let j = i + 1; j < 4; j++) {
        const a = site.chests[i].position;
        const b = site.chests[j].position;
        const d = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
        expect(d, `${site.chests[i].id} ↔ ${site.chests[j].id}`).toBeGreaterThanOrEqual(8);
      }
    }
    for (const c of site.chests) {
      let clayVoxels = 0;
      for (let dz = -2; dz <= 2; dz++) {
        for (let dy = -2; dy <= 2; dy++) {
          for (let dx = -2; dx <= 2; dx++) {
            const x = Math.round(c.position[0]) + dx;
            const y = Math.round(c.position[1]) + dy;
            const z = Math.round(c.position[2]) + dz;
            if (
              site.world.sampleDensity(x, y, z) >= 0.5 &&
              site.world.getStratumAt(x, y, z) === 'preservation_clay'
            ) {
              clayVoxels++;
            }
          }
        }
      }
      expect(clayVoxels, `${c.id} clay shell voxels`).toBeGreaterThanOrEqual(3);
    }
  });

  it('has a flat sunlit plaza (solid ground at y=42, open air above) around the spawn', () => {
    for (const [dx, dz] of [
      [0, 0],
      [2, 0],
      [-2, 0],
      [0, 2],
      [0, -2],
      [2, 2],
      [-2, -2],
    ] as const) {
      expect(site.world.sampleDensity(32 + dx, 42, 32 + dz)).toBeGreaterThanOrEqual(0.85);
      expect(site.world.sampleDensity(32 + dx, 44, 32 + dz)).toBeLessThan(0.1);
      expect(site.world.sampleDensity(32 + dx, 45, 32 + dz)).toBeLessThan(0.1);
    }
  });

  it('every chest wall belongs to the stratum of its own cave (4 pure strata side-by-side)', () => {
    const expected: Record<string, string> = {
      test_chest_sand: 'alluvial_sand',
      test_chest_earth: 'rammed_earth',
      test_chest_limestone: 'ancient_limestone',
      test_chest_monolith: 'sealed_monolith',
    };
    for (const c of site.chests) {
      const counts = new Map<string, number>();
      for (let dz = -4; dz <= 4; dz++) {
        for (let dy = -3; dy <= 3; dy++) {
          for (let dx = -4; dx <= 4; dx++) {
            const x = Math.round(c.position[0]) + dx;
            const y = Math.round(c.position[1]) + dy;
            const z = Math.round(c.position[2]) + dz;
            if (x < 0 || y < 0 || z < 0 || x >= WORLD_W || y >= WORLD_H || z >= WORLD_D) continue;
            if (site.world.sampleDensity(x, y, z) < 0.5) continue;
            const s = site.world.getStratumAt(x, y, z);
            if (s === 'air' || s === 'preservation_clay' || s === 'bedrock') continue;
            counts.set(s, (counts.get(s) ?? 0) + 1);
          }
        }
      }
      const dominant = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
      expect(dominant?.[0], `${c.id}: ${JSON.stringify([...counts])}`).toBe(expected[c.id]);
    }
  });

  it('the 4 caves are reachable on foot from the spawn (real fpsPhysics walk, auto-step + slopes)', () => {
    const dirs: ReadonlyArray<{ name: string; yaw: number; chestId: string }> = [
      { name: 'north', yaw: 0, chestId: 'test_chest_sand' },
      { name: 'east', yaw: -Math.PI / 2, chestId: 'test_chest_earth' },
      { name: 'south', yaw: Math.PI, chestId: 'test_chest_limestone' },
      { name: 'west', yaw: Math.PI / 2, chestId: 'test_chest_monolith' },
    ];
    for (const d of dirs) {
      let state = createInitialPhysicsState(site.spawnPoint);
      state.yaw = d.yaw;
      for (let i = 0; i < 20; i++) {
        state = stepFpsPhysics(state, IDLE, 1 / 60, site.world, [], site.spawnPoint).state;
      }
      for (let i = 0; i < 540; i++) {
        state = stepFpsPhysics(
          state,
          { ...IDLE, forward: 1 },
          1 / 60,
          site.world,
          [],
          site.spawnPoint,
        ).state;
      }
      const chest = site.chests.find((c) => c.id === d.chestId)!;
      const dist = Math.hypot(
        state.position[0] - chest.position[0],
        state.position[2] - chest.position[2],
      );
      expect(state.position[1], `${d.name} cave depth y`).toBeLessThan(site.surfaceY - 2);
      expect(dist, `${d.name} cave: distance to chest`).toBeLessThan(6);
    }
  });

  it('has a dark enclosed alcove (sunlight 0) and a >= 4 m deep ladder test pit', () => {
    // Alcove carved off Cave 3 at ~(38, 40, 46.5)
    expect(site.world.sampleDensity(38, 40, 46) ).toBeLessThan(0.5);
    // Pit column at (39, 39..43, 25): air from y=39 up
    for (let y = 39; y <= 43; y++) {
      expect(site.world.sampleDensity(39, y, 25), `pit y=${y}`).toBeLessThan(0.5);
    }
    // Pit floor is solid just below (4 m deep from surface 43)
    expect(site.world.sampleDensity(39, 37, 25)).toBeGreaterThanOrEqual(0.85);
  });
});

describe('Test Island — store sandbox lifecycle (useGameStore.ts / worldRuntime.ts)', () => {
  let mem: ReturnType<typeof createMemoryStorage>;

  beforeEach(() => {
    mem = createMemoryStorage();
    setStorageAdapter(mem.adapter);
    setActiveUserSaveKey(null);
    // Make sure we begin from a non-sandbox state
    if (useGameStore.getState().isTestIsland) useGameStore.getState().exitTestIsland();
    useGameStore.setState({ appScreen: 'hub' });
  });

  it('initTestSite sets worldRuntime.isTestIsland and initSite clears it', () => {
    worldRuntime.initTestSite();
    expect(worldRuntime.isTestIsland).toBe(true);
    expect(worldRuntime.surfaceY).toBe(43);
    expect(worldRuntime.buriedChests).toHaveLength(4);
    expect(worldRuntime.spawnPoint).toEqual([32, 43.2, 32]);
    worldRuntime.initSite('dong_son', 1001);
    expect(worldRuntime.isTestIsland).toBe(false);
    expect(worldRuntime.buriedChests.length).toBeGreaterThan(0);
  });

  it('enter → modify → exit restores the real progress snapshot and never writes the real save', () => {
    const s = useGameStore.getState();
    const baseRf = s.rf;
    const baseKp = s.kp;
    s.addRewards(321, 4);
    s.saveToLocalStorage();
    const realSaveBefore = mem.map.get(SAVE_STORAGE_KEY);
    expect(realSaveBefore).toBeTruthy();
    const realEquip = { ...useGameStore.getState().equipment };
    const realConsumables = { ...useGameStore.getState().consumables };

    useGameStore.getState().enterTestIsland();
    let t = useGameStore.getState();
    expect(t.isTestIsland).toBe(true);
    expect(t.appScreen).toBe('island');
    expect(worldRuntime.isTestIsland).toBe(true);
    expect(t.savedRealProgressSnapshot).not.toBeNull();
    expect(t.consumables).toMatchObject({
      bomb_standard: 20,
      bomb_seismic: 20,
      illuminator: 20,
      ladder: 20,
      battery_pack: 20,
      spray_paint_charges: 50,
    });
    expect(t.equipment.flashlightBattery).toBe(100);

    // Re-entering must not overwrite the real snapshot with sandbox state
    useGameStore.getState().enterTestIsland();
    expect(useGameStore.getState().savedRealProgressSnapshot?.rf).toBe(baseRf + 321);

    // Sandbox mutations + explicit save must NOT hit storage
    useGameStore.getState().setSandboxEquipmentLevel('pickaxe', 5);
    useGameStore.getState().setSandboxEquipmentLevel('radar', 5);
    useGameStore.getState().setSandboxEquipmentLevel('flashlight', 5);
    useGameStore.getState().setSandboxEquipmentLevel('trowel', 5);
    t = useGameStore.getState();
    expect(t.equipment.pickaxeLevel).toBe(5);
    expect(t.equipment.pickaxeDurability).toBe(PICKAXE_TIERS[4].maxDurability);
    expect(t.equipment.radarLevel).toBe(5);
    expect(t.equipment.flashlightLevel).toBe(5);
    expect(t.equipment.trowelLevel).toBe(5);
    t.addRewards(9999, 99);
    t.saveToLocalStorage();
    t.saveToStorage();
    expect(mem.map.get(SAVE_STORAGE_KEY)).toBe(realSaveBefore);

    // Exit via setAppScreen('hub') -> real progress restored cleanly
    useGameStore.getState().setAppScreen('hub');
    const r = useGameStore.getState();
    expect(r.isTestIsland).toBe(false);
    expect(r.savedRealProgressSnapshot).toBeNull();
    expect(r.appScreen).toBe('hub');
    expect(worldRuntime.isTestIsland).toBe(false);
    expect(r.rf).toBe(baseRf + 321);
    expect(r.kp).toBe(baseKp + 4);
    expect(r.equipment).toEqual(realEquip);
    expect(r.consumables).toEqual(realConsumables);
    expect(mem.map.get(SAVE_STORAGE_KEY)).toBe(realSaveBefore);

    // Normal saves work again after leaving the sandbox
    r.addRewards(1, 0);
    useGameStore.getState().saveToLocalStorage();
    expect(mem.map.get(SAVE_STORAGE_KEY)).not.toBe(realSaveBefore);
  });

  it('exitTestIsland() directly returns to hub; leaving to museum_3d / auth also restores real progress', () => {
    const rf0 = useGameStore.getState().rf;
    useGameStore.getState().addRewards(50, 2);
    useGameStore.getState().enterTestIsland();
    useGameStore.getState().exitTestIsland();
    expect(useGameStore.getState().appScreen).toBe('hub');
    expect(useGameStore.getState().rf).toBe(rf0 + 50);

    useGameStore.getState().enterTestIsland();
    useGameStore.getState().setAppScreen('museum_3d');
    expect(useGameStore.getState().isTestIsland).toBe(false);
    expect(useGameStore.getState().appScreen).toBe('museum_3d');
    expect(useGameStore.getState().rf).toBe(rf0 + 50);

    useGameStore.getState().setAppScreen('hub');
    useGameStore.getState().enterTestIsland();
    useGameStore.getState().setAppScreen('auth');
    expect(useGameStore.getState().isTestIsland).toBe(false);
    expect(useGameStore.getState().rf).toBe(rf0 + 50);
  });

  it('sandbox helper actions are no-ops outside the test island', () => {
    const before = JSON.stringify(useGameStore.getState().equipment);
    const beforeCons = JSON.stringify(useGameStore.getState().consumables);
    useGameStore.getState().setSandboxEquipmentLevel('pickaxe', 5);
    useGameStore.getState().refillSandboxSupplies();
    useGameStore.getState().resetTestIsland();
    expect(JSON.stringify(useGameStore.getState().equipment)).toBe(before);
    expect(JSON.stringify(useGameStore.getState().consumables)).toBe(beforeCons);
    expect(worldRuntime.isTestIsland).toBe(false);
  });

  it('refillSandboxSupplies tops up (+20 / +50, capped 99) and resetTestIsland regenerates the 4 chests', () => {
    useGameStore.getState().enterTestIsland();
    useGameStore.getState().refillSandboxSupplies();
    expect(useGameStore.getState().consumables.bomb_standard).toBe(40);
    expect(useGameStore.getState().consumables.bomb_seismic).toBe(40);
    expect(useGameStore.getState().consumables.spray_paint_charges).toBe(99);
    useGameStore.getState().refillSandboxSupplies();
    useGameStore.getState().refillSandboxSupplies();
    expect(useGameStore.getState().consumables.bomb_standard).toBe(80);
    useGameStore.getState().refillSandboxSupplies();
    expect(useGameStore.getState().consumables.bomb_standard).toBe(99);

    const chest = worldRuntime.buriedChests[0];
    chest.extracted = true;
    chest.integrity = 12;
    const versionBefore = worldRuntime.worldVersion;
    useGameStore.getState().resetTestIsland();
    expect(worldRuntime.worldVersion).toBeGreaterThan(versionBefore);
    expect(worldRuntime.buriedChests).toHaveLength(4);
    expect(worldRuntime.buriedChests.every((c) => !c.extracted && c.integrity === 100)).toBe(true);
    expect(useGameStore.getState().isTestIsland).toBe(true);
    expect(worldRuntime.isTestIsland).toBe(true);

    useGameStore.getState().exitTestIsland();
  });

  it('Track A purity: siteGenerator keeps zero three/DOM references', () => {
    const src = readFileSync(resolve(process.cwd(), 'src/engine/siteGenerator.ts'), 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/(^|[^:])\/\/.*$/gm, '$1');
    expect(src).not.toMatch(/from\s+['"](three|@react-three)/);
    expect(src).not.toMatch(/\bwindow\b|\bdocument\b/);
  });
});

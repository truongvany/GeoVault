import { describe, expect, it } from 'vitest';
import { getPickaxeTier } from '../../data/equipment';
import { calcDigTimeSec, calcSwingsNeeded, calcWearPerSwing, DIGGABLE_STRATA_ORDER } from '../../data/strata';
import type { BuriedChest, DiggableStratumId, EquipmentLevel, EquipmentState } from '../../types/game';
import {
  createDigAccumulator,
  raycastWorld,
  rollLuckyMicroDrop,
  tickMining,
} from '../miningEngine';
import { mulberry32 } from '../prng';
import { voxelIndex, VoxelWorld } from '../voxelWorld';

function makeEquipment(pickaxeLevel: EquipmentLevel, durability?: number): EquipmentState {
  const tier = getPickaxeTier(pickaxeLevel);
  return {
    pickaxeLevel,
    pickaxeDurability: durability ?? tier.maxDurability,
    trowelLevel: 1,
    radarLevel: 1,
    flashlightLevel: 1,
    flashlightBattery: 100,
    flashlightOn: true,
    backpackLevel: 1,
  };
}

function makeRockWallWorld(stratum: DiggableStratumId | 'bedrock'): VoxelWorld {
  const world = new VoxelWorld();
  for (let z = 34; z <= 42; z++) {
    for (let y = 16; y <= 24; y++) {
      for (let x = 28; x <= 36; x++) {
        world.setVoxel(x, y, z, 1.0, stratum);
      }
    }
  }
  return world;
}

describe('T2.1 — Mining Engine (miningEngine.ts)', () => {
  it('reproduces exact Lv.1 vs Lv.5 swing counts & break times via tickMining across all 4 strata', () => {
    const levelsToSimulate: readonly EquipmentLevel[] = [1, 2, 3, 4, 5];

    for (const pickLv of levelsToSimulate) {
      const tier = getPickaxeTier(pickLv);
      const swingPeriod = 1 / tier.swingSpeed;

      for (const stratum of DIGGABLE_STRATA_ORDER) {
        const world = makeRockWallWorld(stratum);
        const equipment = makeEquipment(pickLv, 1000);
        const acc = createDigAccumulator();
        const rng = mulberry32(42);

        const expectedSwings = calcSwingsNeeded(stratum, tier.power, pickLv);
        const expectedTimeSec = calcDigTimeSec(stratum, tier.power, pickLv, tier.swingSpeed);

        let swings = 0;
        let carved = false;
        let lastWorldOp = null;

        // Tick once per swing interval until breakthrough
        for (let step = 0; step < expectedSwings + 5; step++) {
          const dt = step === 0 ? 0.016 : swingPeriod + 1e-4;
          const res = tickMining({
            dt,
            isHoldingDig: true,
            origin: [32, 20, 32],
            direction: [0, 0, 1],
            world,
            chests: [],
            illuminators: [],
            equipment,
            chapterId: 'dong_son',
            accumulator: acc,
            rng,
          });

          if (res.status === 'swing_hit' || res.status === 'carved') {
            swings++;
            equipment.pickaxeDurability = res.newDurability;
          }
          if (res.status === 'carved') {
            carved = true;
            lastWorldOp = res.worldOp;
            break;
          }
        }

        expect(carved, `Lv.${pickLv} should carve ${stratum}`).toBe(true);
        expect(swings, `Lv.${pickLv} vs ${stratum} swings`).toBe(expectedSwings);
        expect((swings / tier.swingSpeed).toFixed(2)).toBe(expectedTimeSec.toFixed(2));
        expect(lastWorldOp?.type).toBe('carve');
        // Verify voxel actually carved in VoxelWorld
        expect(world.density[voxelIndex(32, 20, 34)]).toBeLessThan(0.5);
      }
    }
  });

  it('applies exact durability wear and hard-locks digging when durability reaches 0', () => {
    const world = makeRockWallWorld('rammed_earth');
    const eq1 = makeEquipment(1, 100);
    const acc = createDigAccumulator();
    const rng = mulberry32(7);

    const res1 = tickMining({
      dt: 0.016,
      isHoldingDig: true,
      origin: [32, 20, 32],
      direction: [0, 0, 1],
      world,
      chests: [],
      illuminators: [],
      equipment: eq1,
      chapterId: 'dong_son',
      accumulator: acc,
      rng,
    });
    expect(res1.status).toBe('swing_hit');
    expect(res1.wearApplied).toBeCloseTo(calcWearPerSwing(1, 2, 1.0), 6); // 1.5
    expect(res1.newDurability).toBeCloseTo(98.5, 6);

    // Broken pickaxe hard lock
    const densitySnapshot = new Float32Array(world.density);
    const brokenEq = makeEquipment(5, 0);
    const resBroken = tickMining({
      dt: 1.0,
      isHoldingDig: true,
      origin: [32, 20, 32],
      direction: [0, 0, 1],
      world,
      chests: [],
      illuminators: [],
      equipment: brokenEq,
      chapterId: 'dong_son',
      accumulator: createDigAccumulator(),
      rng,
    });
    expect(resBroken.status).toBe('broken_pickaxe');
    expect(resBroken.wearApplied).toBe(0);
    expect(resBroken.newDurability).toBe(0);
    expect(world.density).toEqual(densitySnapshot);

    // Bedrock is unbreakable and causes 0 wear
    const bedrockWorld = makeRockWallWorld('bedrock');
    const bedrockRes = tickMining({
      dt: 0.016,
      isHoldingDig: true,
      origin: [32, 20, 32],
      direction: [0, 0, 1],
      world: bedrockWorld,
      chests: [],
      illuminators: [],
      equipment: makeEquipment(5, 650),
      chapterId: 'dong_son',
      accumulator: createDigAccumulator(),
      rng,
    });
    expect(bedrockRes.status).toBe('bedrock_unbreakable');
    expect(bedrockRes.wearApplied).toBe(0);
  });

  it('resets dig accumulation when aiming > 1.2m away and detects chest preservation_clay via raycast', () => {
    const world = makeRockWallWorld('rammed_earth');
    const eq = makeEquipment(1, 100);
    const acc = createDigAccumulator();
    const rng = mulberry32(11);

    // Hit 2 times on (32, 20, 34)
    tickMining({
      dt: 0.016,
      isHoldingDig: true,
      origin: [32, 20, 32],
      direction: [0, 0, 1],
      world,
      chests: [],
      illuminators: [],
      equipment: eq,
      chapterId: 'dong_son',
      accumulator: acc,
      rng,
    });
    tickMining({
      dt: 1.0,
      isHoldingDig: true,
      origin: [32, 20, 32],
      direction: [0, 0, 1],
      world,
      chests: [],
      illuminators: [],
      equipment: eq,
      chapterId: 'dong_son',
      accumulator: acc,
      rng,
    });
    expect(acc.accumulatedDamage).toBeGreaterThan(30);

    // Shift aim > 1.2m sideways while idle -> resets accumulator
    tickMining({
      dt: 0.016,
      isHoldingDig: false,
      origin: [35, 20, 32],
      direction: [0, 0, 1],
      world,
      chests: [],
      illuminators: [],
      equipment: eq,
      chapterId: 'dong_son',
      accumulator: acc,
      rng,
    });
    expect(acc.accumulatedDamage).toBe(0);

    // Raycast hits preservation_clay shell around a BuriedChest
    const chest: BuriedChest = {
      id: 'c_1',
      tier: 'common_chest',
      position: [32, 20, 34],
      clayRemaining: 100,
      integrity: 100,
      bufferTriggered: false,
      extracted: false,
    };
    const hit = raycastWorld(world, [chest], [32, 20, 31.5], [0, 0, 1]);
    expect(hit).not.toBeNull();
    expect(hit?.kind).toBe('chest_clay');
    expect(hit?.chestId).toBe('c_1');
  });

  it('rolls lucky micro-drops with Fortune scaling and spec.md §3.1 reward bounds', () => {
    const rng = mulberry32(2026);
    const trials = 10_000;
    let coinCount = 0;
    let shardCount = 0;
    let shardKpCount = 0;

    for (let i = 0; i < trials; i++) {
      const drop = rollLuckyMicroDrop('ancient_limestone', 'dong_son', 1.0, rng);
      if (drop.coinRf > 0) {
        coinCount++;
        expect(drop.coinRf).toBeGreaterThanOrEqual(8);
        expect(drop.coinRf).toBeLessThanOrEqual(45);
      }
      if (drop.shardRf > 0) {
        shardCount++;
        expect(drop.shardRf).toBeGreaterThanOrEqual(25);
        expect(drop.shardRf).toBeLessThanOrEqual(90);
        if (drop.shardKp > 0) {
          shardKpCount++;
          expect(drop.shardKp).toBe(2);
        }
      }
    }

    expect(coinCount / trials).toBeGreaterThan(0.165);
    expect(coinCount / trials).toBeLessThan(0.195);
    expect(shardCount / trials).toBeGreaterThan(0.06);
    expect(shardCount / trials).toBeLessThan(0.08);
    expect(shardKpCount / shardCount).toBeGreaterThan(0.16);
    expect(shardKpCount / shardCount).toBeLessThan(0.24);

    // Higher Fortune (2.0x) doubles drop rates (~36% coins, ~14% shards)
    let highFortuneCoins = 0;
    for (let i = 0; i < 4000; i++) {
      if (rollLuckyMicroDrop('sealed_monolith', 'imperial_citadel', 2.0, rng).coinRf > 0) {
        highFortuneCoins++;
      }
    }
    expect(highFortuneCoins / 4000).toBeGreaterThan(0.32);
    expect(highFortuneCoins / 4000).toBeLessThan(0.40);
  });
});

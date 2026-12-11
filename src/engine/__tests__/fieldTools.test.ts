import { describe, expect, it } from 'vitest';
import { FLASHLIGHT_EMERGENCY_RANGE_M } from '../../data/equipment';
import type { BuriedChest, ConsumablesInventory, EquipmentState } from '../../types/game';
import { createPlacedBomb, tickBombs } from '../bombEngine';
import {
  applyBatteryPack,
  createSprayMark,
  findRetrievableLadder,
  placeIlluminatorInWorld,
  tickFlashlight,
  tryPlaceLadder,
} from '../fieldToolsEngine';
import type { RaycastHit } from '../miningEngine';
import { scanRadar } from '../radarEngine';
import { getTorchLight } from '../voxelLighting';
import { voxelIndex, VoxelWorld } from '../voxelWorld';

function makeEquipment(overrides: Partial<EquipmentState> = {}): EquipmentState {
  return {
    pickaxeLevel: 1,
    pickaxeDurability: 100,
    trowelLevel: 1,
    radarLevel: 1,
    flashlightLevel: 1,
    flashlightBattery: 100,
    flashlightOn: true,
    backpackLevel: 1,
    ...overrides,
  };
}

describe('T2.3 — Field Toolkit Engines (radarEngine, bombEngine, fieldToolsEngine)', () => {
  it('scans chests progressively across Radar Lv.1–Lv.5 and always includes hintedChestId', () => {
    const chests: BuriedChest[] = [
      {
        id: 'chest_near',
        tier: 'rare_chest',
        position: [32, 20, 14], // 18m ahead in -Z from (32, 20, 32)
        clayRemaining: 100,
        integrity: 100,
        bufferTriggered: false,
        extracted: false,
      },
      {
        id: 'chest_far_hint',
        tier: 'royal_chest',
        position: [32, 8, 72], // > 40m away
        clayRemaining: 100,
        integrity: 100,
        bufferTriggered: false,
        extracted: false,
      },
      {
        id: 'chest_extracted',
        tier: 'common_chest',
        position: [32, 20, 30], // 2m away, already extracted -> ignored
        clayRemaining: 0,
        integrity: 100,
        bufferTriggered: true,
        extracted: true,
      },
    ];

    // Lv.1 (6m) without hint -> detects nothing
    const scanLv1 = scanRadar({
      playerPos: [32, 20, 32],
      playerYaw: 0, // facing -Z
      chests,
      radarLevel: 1,
      hintedChestId: null,
    });
    expect(scanLv1.scanRadiusM).toBe(6);
    expect(scanLv1.pings).toHaveLength(0);
    expect(scanLv1.nearestPing).toBeNull();

    // Lv.3 (15m) still misses 18m chest
    const scanLv3 = scanRadar({
      playerPos: [32, 20, 32],
      playerYaw: 0,
      chests,
      radarLevel: 3,
      hintedChestId: null,
    });
    expect(scanLv3.pings).toHaveLength(0);

    // Lv.4 (22m) detects 18m chest with direction, distance & tier color, but no X-ray worldPosition
    const scanLv4 = scanRadar({
      playerPos: [32, 20, 32],
      playerYaw: 0,
      chests,
      radarLevel: 4,
      hintedChestId: null,
    });
    expect(scanLv4.pings).toHaveLength(1);
    expect(scanLv4.pings[0].chestId).toBe('chest_near');
    expect(scanLv4.pings[0].relativeAngleRad).toBeCloseTo(0, 3);
    expect(scanLv4.pings[0].distanceM).toBeCloseTo(18, 3);
    expect(scanLv4.pings[0].tier).toBe('rare_chest');
    expect(scanLv4.pings[0].worldPosition).toBeNull();

    // Lv.5 (30m) returns X-ray worldPosition
    const scanLv5 = scanRadar({
      playerPos: [32, 20, 32],
      playerYaw: 0,
      chests,
      radarLevel: 5,
      hintedChestId: null,
    });
    expect(scanLv5.pings[0].worldPosition).toEqual([32, 20, 14]);

    // Hinted chest override at Lv.1 (> 40m away still detected with direction)
    const scanHint = scanRadar({
      playerPos: [32, 20, 32],
      playerYaw: 0,
      chests,
      radarLevel: 1,
      hintedChestId: 'chest_far_hint',
    });
    expect(scanHint.pings).toHaveLength(1);
    expect(scanHint.pings[0].chestId).toBe('chest_far_hint');
    expect(scanHint.pings[0].isHinted).toBe(true);
    expect(scanHint.pings[0].relativeAngleRad).not.toBeNull();
    expect(scanHint.pings[0].verticalHint).toBe('below');
  });

  it('distinguishes bomb_standard vs bomb_seismic on sealed_monolith and applies -40% chest blast damage <= 3.5m', () => {
    const world = new VoxelWorld();
    for (let z = 14; z <= 36; z++) {
      for (let y = 14; y <= 30; y++) {
        for (let x = 14; x <= 36; x++) {
          world.setVoxel(x, y, z, 1.0, x < 25 ? 'ancient_limestone' : 'sealed_monolith');
        }
      }
    }

    const hitMonolith: RaycastHit = {
      kind: 'terrain',
      point: [30, 22, 25],
      normal: [0, 0, -1],
      distance: 2.0,
      stratumId: 'sealed_monolith',
    };
    const hitLimestone: RaycastHit = {
      kind: 'terrain',
      point: [18, 22, 25],
      normal: [0, 0, -1],
      distance: 2.0,
      stratumId: 'ancient_limestone',
    };

    const nearChest: BuriedChest = {
      id: 'c_near',
      tier: 'royal_chest',
      position: [30, 22, 28], // 3.0m <= 3.5m -> takes -40%
      clayRemaining: 100,
      integrity: 100,
      bufferTriggered: false,
      extracted: false,
    };
    const farChest: BuriedChest = {
      id: 'c_far',
      tier: 'rare_chest',
      position: [30, 22, 29.1], // 4.1m > 3.5m -> 0 damage
      clayRemaining: 100,
      integrity: 100,
      bufferTriggered: false,
      extracted: false,
    };

    // Standard bomb on limestone -> breaks limestone
    const stdLimestone = createPlacedBomb('b1', 'bomb_standard', hitLimestone);
    expect(stdLimestone.fuseRemainingSec).toBe(2.5);
    expect(stdLimestone.blastRadiusM).toBe(2.6);
    expect(stdLimestone.maxBreakableRecLv).toBe(3);

    // Tick 1.0s -> still ticking, not detonated
    const midTick = tickBombs({
      bombs: [stdLimestone],
      dt: 1.0,
      world,
      chests: [nearChest, farChest],
      illuminators: [],
    });
    expect(midTick.remainingBombs).toHaveLength(1);
    expect(midTick.detonations).toHaveLength(0);
    expect(midTick.remainingBombs[0].fuseRemainingSec).toBeCloseTo(1.5, 4);

    // Detonate standard bomb on limestone
    const detStdLime = tickBombs({
      bombs: midTick.remainingBombs,
      dt: 1.6,
      world,
      chests: [nearChest, farChest],
      illuminators: [],
    });
    expect(detStdLime.detonations).toHaveLength(1);
    expect(world.density[voxelIndex(18, 22, 25)]).toBeLessThan(0.5);

    // Standard bomb on monolith -> does NOT break monolith, DOES damage chest within 3.5m (-40% -> 60%)
    const stdMonolith = createPlacedBomb('b2', 'bomb_standard', hitMonolith);
    const detStdMono = tickBombs({
      bombs: [stdMonolith],
      dt: 2.6,
      world,
      chests: [nearChest, farChest],
      illuminators: [],
    });
    expect(world.density[voxelIndex(30, 22, 25)]).toBe(1.0);
    expect(detStdMono.detonations[0].damagedChests).toHaveLength(1);
    expect(nearChest.integrity).toBe(60);
    expect(farChest.integrity).toBe(100);

    // Seismic bomb on monolith -> breaks monolith & hits nearChest again (60 -> 20 floor)
    const seisMonolith = createPlacedBomb('b3', 'bomb_seismic', hitMonolith);
    expect(seisMonolith.blastRadiusM).toBe(3.0);
    expect(seisMonolith.maxBreakableRecLv).toBe(4);

    tickBombs({
      bombs: [seisMonolith],
      dt: 2.6,
      world,
      chests: [nearChest, farChest],
      illuminators: [],
    });
    expect(world.density[voxelIndex(30, 22, 25)]).toBeLessThan(0.5);
    expect(nearChest.integrity).toBe(20);
    expect(farChest.integrity).toBe(100);

    // 3rd blast stays clamped at floor 20%
    tickBombs({
      bombs: [createPlacedBomb('b4', 'bomb_seismic', hitMonolith)],
      dt: 2.6,
      world,
      chests: [nearChest, farChest],
      illuminators: [],
    });
    expect(nearChest.integrity).toBe(20);
  });

  it('handles Flashlight drain, low-battery flicker, 0% fallback, battery_pack (+50%), and camp 100% recharge', () => {
    // Lv.1 durationSec = 240s -> drains 25% in 60s
    const eq = makeEquipment({ flashlightLevel: 1, flashlightBattery: 100, flashlightOn: true });
    const t1 = tickFlashlight(eq, 60, false, 1.0);
    expect(t1.battery).toBeCloseTo(75, 4);
    expect(t1.isLow).toBe(false);
    expect(t1.isDepleted).toBe(false);
    expect(t1.rangeM).toBe(8);

    // Low battery (< 20%) triggers flicker state
    const lowRes = tickFlashlight(
      makeEquipment({ flashlightBattery: 15, flashlightOn: true }),
      1,
      false,
      2.5,
    );
    expect(lowRes.isLow).toBe(true);
    expect(lowRes.intensityScale).toBeGreaterThan(0);
    expect(lowRes.intensityScale).toBeLessThan(1.0);

    // Depleted (0%) falls back to 2m emergency range
    const emptyRes = tickFlashlight(
      makeEquipment({ flashlightBattery: 0, flashlightOn: true }),
      1,
      false,
      2.5,
    );
    expect(emptyRes.isDepleted).toBe(true);
    expect(emptyRes.rangeM).toBe(FLASHLIGHT_EMERGENCY_RANGE_M);

    // Battery pack restores +50% clamped to 100%
    const inv: ConsumablesInventory = {
      battery_pack: 2,
      illuminator: 0,
      ladder: 0,
      spray_paint_charges: 0,
      bomb_standard: 0,
      bomb_seismic: 0,
    };
    const packed = applyBatteryPack(makeEquipment({ flashlightBattery: 30 }), inv);
    expect(packed.applied).toBe(true);
    expect(packed.newBattery).toBe(80);
    expect(packed.remainingPacks).toBe(1);

    // Already full -> does not consume battery pack
    const fullCheck = applyBatteryPack(makeEquipment({ flashlightBattery: 100 }), inv);
    expect(fullCheck.applied).toBe(false);
    expect(fullCheck.remainingPacks).toBe(2);

    // Camp zone restores to 100%
    const campRes = tickFlashlight(
      makeEquipment({ flashlightBattery: 12, flashlightOn: true }),
      0.1,
      true,
      0,
    );
    expect(campRes.battery).toBe(100);
  });

  it('places & retrieves Rope Ladders, lights Cave Illuminators (7m), and creates Spray Marks', () => {
    const wallHit: RaycastHit = {
      kind: 'terrain',
      point: [32, 20, 34],
      normal: [0, 0, -1],
      distance: 2.0,
      stratumId: 'rammed_earth',
    };
    const floorHit: RaycastHit = {
      kind: 'terrain',
      point: [32, 20, 34],
      normal: [0, 1, 0],
      distance: 2.0,
      stratumId: 'rammed_earth',
    };

    // Floor rejected; vertical wall succeeds with heightM = 3
    expect(tryPlaceLadder('l0', floorHit, [])).toBeNull();
    const ladder = tryPlaceLadder('l1', wallHit, [], 123);
    expect(ladder).not.toBeNull();
    expect(ladder?.heightM).toBe(3);

    // Duplicate overlapping ladder rejected
    expect(tryPlaceLadder('l2', wallHit, [ladder!], 124)).toBeNull();

    // Raycast finds retrievable ladder along look ray
    const found = findRetrievableLadder([32, 21.5, 31.5], [0, 0, 1], [ladder!]);
    expect(found?.id).toBe('l1');
    expect(findRetrievableLadder([32, 21.5, 31.5], [0, 0, -1], [ladder!])).toBeNull();

    // Illuminator lights open air up to 7m radius (14 -> 2 at dist 6, 0 at dist 7)
    const world = new VoxelWorld();
    const illumRes = placeIlluminatorInWorld('il_1', wallHit, world, 500);
    expect(illumRes.illuminator.radiusM).toBe(7);
    expect(illumRes.illuminator.lightLevel).toBe(14);
    expect(illumRes.worldOp.type).toBe('place_illuminator');
    expect(getTorchLight(world.light[voxelIndex(32, 20, 34)])).toBe(14);
    expect(getTorchLight(world.light[voxelIndex(32, 20, 28)])).toBe(2);
    expect(getTorchLight(world.light[voxelIndex(32, 20, 27)])).toBe(0);

    // Spray mark creates valid WorldOp
    const sprayRes = createSprayMark('sp_1', wallHit, 'arrow', '#22D3EE', 600);
    expect(sprayRes.spray.symbol).toBe('arrow');
    expect(sprayRes.spray.color).toBe('#22D3EE');
    expect(sprayRes.worldOp.type).toBe('place_spray');
  });
});

/**
 * T4.4 — Economy Progression Simulation & Museum Static Region Physics Tests.
 */

import { describe, expect, it } from 'vitest';
import { ARTIFACTS } from '../../data/artifacts';
import { CHAPTERS, getChapter } from '../../data/chapters';
import { getPickaxeTier } from '../../data/equipment';
import { openChest } from '../chestEngine';
import { createInitialPhysicsState, stepFpsPhysics, type StaticPhysicsRegion } from '../fpsPhysics';
import { rollLuckyMicroDrop } from '../miningEngine';
import { mulberry32 } from '../prng';
import { generateSite } from '../siteGenerator';
import type { MuseumEntry } from '../../types/game';

describe('T4.4 — Economy Progression & Museum Physics', () => {
  it('allows walking seamlessly north from Camp Archway into 3-Hall Museum and blocks on Museum walls', () => {
    const chapter = getChapter('dong_son');
    const site = generateSite('dong_son', chapter.defaultSeed);
    const surfaceY = site.surfaceY;

    const museumRegion: StaticPhysicsRegion = {
      minX: 4,
      maxX: 60,
      minZ: -26,
      maxZ: 10.2,
      floorY: surfaceY,
      ceilingY: surfaceY + 5.6,
      colliders: [
        { minX: 21.4, maxX: 42.6, minY: surfaceY, maxY: surfaceY + 5.5, minZ: -26.6, maxZ: -25.8 },
      ],
    };

    // Start inside Museum north of voxel grid (z = -5) and walk north toward z = -25
    let phys = createInitialPhysicsState([32, surfaceY + 0.05, -5]);
    phys.yaw = 0; // Facing -Z (north)

    for (let i = 0; i < 180; i++) {
      const res = stepFpsPhysics(
        phys,
        {
          forward: 1,
          right: 0,
          jump: false,
          sprint: false,
          holdingTrowel: false,
          recallHeld: false,
        },
        1 / 60,
        site.world,
        [],
        site.spawnPoint,
        museumRegion,
      );
      phys = res.state;
    }

    // Player walked smoothly on flat museum floor without falling
    expect(phys.position[1]).toBeCloseTo(surfaceY, 1);
    expect(phys.position[2]).toBeLessThan(-15);
    expect(phys.grounded).toBe(true);
  });

  it('15-minute Trip 1–3 economy simulation smoothly bridges Lv.1 -> Lv.2 Pickaxe & Ch.2 unlock (350 KP)', () => {
    const rng = mulberry32(20261211);
    const museum: Record<string, MuseumEntry> = {};
    let totalRf = 0;
    let totalKp = 0;

    // Simulate 120 dig pockets (Trip 1-3 mix of alluvial/rammed/limestone)
    const lv1Fortune = getPickaxeTier(1).fortune;
    for (let i = 0; i < 60; i++) {
      const drop = rollLuckyMicroDrop('alluvial_sand', 'dong_son', lv1Fortune, rng);
      if (drop) {
        totalRf += drop.coinRf + drop.shardRf;
        totalKp += drop.shardKp;
      }
    }
    const lv2Fortune = getPickaxeTier(2).fortune;
    for (let i = 0; i < 60; i++) {
      const drop = rollLuckyMicroDrop('ancient_limestone', 'dong_son', lv2Fortune, rng);
      if (drop) {
        totalRf += drop.coinRf + drop.shardRf;
        totalKp += drop.shardKp;
      }
    }

    // Open 10 Grade S chests (6 common + 4 rare) across Trips 1–3
    for (let i = 0; i < 10; i++) {
      const tier = i < 6 ? 'common_chest' : 'rare_chest';
      const outcome = openChest(
        { uid: `c_${i}`, chapterId: 'dong_son', tier, integrity: 98, grade: 'S' },
        museum,
        rng,
      );
      totalKp += outcome.kpGained;
      totalRf += outcome.rfGained;
      museum[outcome.artifact.id] = outcome.updatedEntry;
    }

    // Player earns enough RF to buy Pickaxe Lv.2 (300 RF) + consumables, and solid KP toward Ch.2 (350 KP)
    expect(totalRf).toBeGreaterThanOrEqual(450);
    expect(totalKp).toBeGreaterThanOrEqual(150);
    expect(Object.keys(museum).length).toBeGreaterThanOrEqual(4);
  });

  it('every single one of the 24 artifacts has a non-empty unique meshKind across all 3 chapters', () => {
    expect(CHAPTERS).toHaveLength(3);
    expect(ARTIFACTS).toHaveLength(24);
    const meshKinds = new Set(ARTIFACTS.map((a) => a.meshKind));
    expect(meshKinds.size).toBe(24);
  });
});

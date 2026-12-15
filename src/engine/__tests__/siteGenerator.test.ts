import { describe, expect, it } from 'vitest';
import { CHAPTER_ORDER, getChapter } from '../../data/chapters';
import { STRATUM_NUMERIC_ID } from '../../data/strata';
import { computeSurfaceHeightmap, generateSite, isInCampZone } from '../siteGenerator';
import { getSunLight } from '../voxelLighting';
import { ISO_LEVEL, voxelIndex, WORLD_D, WORLD_H, WORLD_W } from '../voxelWorld';

describe('T1.5 — Procedural Site Generator (siteGenerator.ts)', () => {
  it('generates valid strata, bedrock, 3-tier chests (>= 8m apart) with clay shells across 10 seeds × 3 chapters', () => {
    const seeds = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

    for (const chapterId of CHAPTER_ORDER) {
      const cfg = getChapter(chapterId).depthConfig;
      const expectedTotal =
        cfg.chestCounts.common_chest +
        cfg.chestCounts.rare_chest +
        cfg.chestCounts.royal_chest;

      for (const seed of seeds) {
        const site = generateSite(chapterId, seed);
        expect(site.surfaceY).toBe(6);

        // Exact chest tier counts (14..18 total, all 3 tiers present)
        expect(site.chests.length).toBe(expectedTotal);
        expect(site.chests.length).toBeGreaterThanOrEqual(14);
        expect(site.chests.length).toBeLessThanOrEqual(18);

        const counts = { common_chest: 0, rare_chest: 0, royal_chest: 0 };
        for (const chest of site.chests) {
          counts[chest.tier]++;
          expect(chest.clayRemaining).toBe(100);
          expect(chest.integrity).toBe(100);
          expect(chest.bufferTriggered).toBe(false);
          expect(chest.extracted).toBe(false);

          // Center voxel has preservation_clay shell
          const [cx, cy, cz] = chest.position;
          const idx = voxelIndex(Math.round(cx), Math.round(cy), Math.round(cz));
          expect(site.world.material[idx]).toBe(STRATUM_NUMERIC_ID.preservation_clay);
          expect(site.world.density[idx]).toBeGreaterThanOrEqual(ISO_LEVEL);
        }

        expect(counts.common_chest).toBe(cfg.chestCounts.common_chest);
        expect(counts.rare_chest).toBe(cfg.chestCounts.rare_chest);
        expect(counts.royal_chest).toBe(cfg.chestCounts.royal_chest);

        // Pairwise 3D distance >= minChestSpacingM (8.0m)
        for (let i = 0; i < site.chests.length; i++) {
          for (let j = i + 1; j < site.chests.length; j++) {
            const a = site.chests[i].position;
            const b = site.chests[j].position;
            const dist = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
            expect(
              dist,
              `${chapterId} seed=${seed} chests ${i}&${j} too close (${dist.toFixed(2)}m)`,
            ).toBeGreaterThanOrEqual(cfg.minChestSpacingM - 1e-6);
          }
        }

        // Verify bedrock floor (y < bedrockMaxY) is 100% solid bedrock (sample grid + full check on seed 1)
        const step = seed === 1 ? 1 : 8;
        for (let z = 0; z < WORLD_D; z += step) {
          for (let x = 0; x < WORLD_W; x += step) {
            for (let y = 0; y < cfg.bedrockMaxY; y++) {
              const idx = voxelIndex(x, y, z);
              expect(site.world.material[idx]).toBe(STRATUM_NUMERIC_ID.bedrock);
              expect(site.world.density[idx]).toBe(1.0);
            }
          }
        }
      }
    }
  }, 20_000);

  it('contains all 4 diggable strata plus preservation_clay and bedrock in generated volume', () => {
    const site = generateSite('dong_son', 1001);
    const present = new Set<number>();
    for (let i = 0; i < site.world.material.length; i++) {
      present.add(site.world.material[i]);
    }

    expect(present.has(STRATUM_NUMERIC_ID.air)).toBe(true);
    expect(present.has(STRATUM_NUMERIC_ID.alluvial_sand)).toBe(true);
    expect(present.has(STRATUM_NUMERIC_ID.rammed_earth)).toBe(true);
    expect(present.has(STRATUM_NUMERIC_ID.ancient_limestone)).toBe(true);
    expect(present.has(STRATUM_NUMERIC_ID.sealed_monolith)).toBe(true);
    expect(present.has(STRATUM_NUMERIC_ID.preservation_clay)).toBe(true);
    expect(present.has(STRATUM_NUMERIC_ID.bedrock)).toBe(true);
  });

  it('generates a broad rolling uncarved mountain (100% solid interior, rock shell + filled soil outcrops) and sunlit foothill spawn', () => {
    const site = generateSite('dong_son', 1001);
    const [sx, sy, sz] = site.spawnPoint;

    expect(isInCampZone(site.spawnPoint, site.surfaceY)).toBe(true);
    expect(isInCampZone([32, 18, 30], site.surfaceY)).toBe(false);

    // Spawn point & head room on South grassy foothill must be open air & sunlit
    expect(site.world.sampleDensity(sx, sy + 0.5, sz)).toBeLessThan(ISO_LEVEL);
    expect(site.world.sampleDensity(sx, sy + 1.5, sz)).toBeLessThan(ISO_LEVEL);
    expect(
      getSunLight(
        site.world.light[
          voxelIndex(Math.round(sx), Math.min(WORLD_H - 1, Math.round(sy + 1)), Math.round(sz))
        ],
      ),
    ).toBeGreaterThan(0);

    // 100% SOLID uncarved interior: mountain heart (32, 8..18, 30..42) must have ZERO pre-carved empty cavities
    for (let z = 30; z <= 42; z += 2) {
      for (let y = 8; y <= 14; y += 2) {
        expect(
          site.world.sampleDensity(32, y, z),
          `Mountain interior (32,${y},${z}) must start solid`,
        ).toBeGreaterThanOrEqual(ISO_LEVEL);
      }
    }

    // Visible soil outcrop on South lower slope (around x=32, z=48..50) & rock shell on mountain face
    let foundSouthSoilOutcrop = false;
    for (let z = 46; z <= 51; z++) {
      for (let y = 6; y <= 10; y++) {
        const mat = site.world.material[voxelIndex(32, y, z)];
        if (
          mat === STRATUM_NUMERIC_ID.alluvial_sand ||
          mat === STRATUM_NUMERIC_ID.rammed_earth
        ) {
          foundSouthSoilOutcrop = true;
        }
      }
    }
    expect(foundSouthSoilOutcrop).toBe(true);

    // Broad rolling mountain heightmap: peak in 22..34, foothills ~6..8, wide elevated footprint
    const heightmap = computeSurfaceHeightmap(site.world, 32);
    expect(heightmap.length).toBe(32 * 32);
    let maxPeak = 0;
    let minFoothill = WORLD_H;
    let elevatedCells = 0;
    for (let i = 0; i < heightmap.length; i++) {
      expect(Number.isFinite(heightmap[i])).toBe(true);
      if (heightmap[i] > maxPeak) maxPeak = heightmap[i];
      if (heightmap[i] < minFoothill) minFoothill = heightmap[i];
      if (heightmap[i] >= site.surfaceY + 6) elevatedCells++;
    }
    expect(maxPeak).toBeGreaterThanOrEqual(22);
    expect(maxPeak).toBeLessThanOrEqual(34);
    expect(minFoothill).toBeLessThanOrEqual(8);
    // Wide massif footprint (at least 20% of the 32x32 map rises >= 6m above foothills)
    expect(elevatedCells).toBeGreaterThan(200);
  });

  it('is 100% deterministic for identical (chapterId, seed)', () => {
    const siteA = generateSite('cham_pa', 999);
    const siteB = generateSite('cham_pa', 999);

    expect(siteA.chests).toEqual(siteB.chests);
    expect(siteA.world.density).toEqual(siteB.world.density);
    expect(siteA.world.material).toEqual(siteB.world.material);
    expect(siteA.world.light).toEqual(siteB.world.light);
  });

  it('enforces unbreakable black basalt bedrock at y <= surfaceY - 3 and outer foothill perimeter while keeping all chests diggable', () => {
    const site = generateSite('dong_son', 1001);
    const bedrockFloorMaxY = site.surfaceY - 3; // y <= 3

    // 1. Every voxel at y <= surfaceY - 3 is bedrock and uncarvable by pickaxe & Seismic Bomb (maxRecLv=4)
    for (let z = 0; z < WORLD_D; z += 4) {
      for (let x = 0; x < WORLD_W; x += 4) {
        for (let y = 0; y <= bedrockFloorMaxY; y++) {
          const idx = voxelIndex(x, y, z);
          expect(site.world.material[idx]).toBe(STRATUM_NUMERIC_ID.bedrock);
          expect(site.world.density[idx]).toBe(1.0);
        }
      }
    }
    const floorDensityBefore = site.world.density[voxelIndex(32, bedrockFloorMaxY, 32)];
    site.world.carveSphere(32, bedrockFloorMaxY, 32, 3.8, 4, { excludeClay: false });
    expect(site.world.density[voxelIndex(32, bedrockFloorMaxY, 32)]).toBe(floorDensityBefore);
    expect(site.world.material[voxelIndex(32, bedrockFloorMaxY, 32)]).toBe(
      STRATUM_NUMERIC_ID.bedrock,
    );

    // 2. Surrounding foothill ground outside the mountain base (e.g. near spawn [32, 5, 58]) is bedrock & uncarvable
    const foothillIdx = voxelIndex(32, 5, 58);
    expect(site.world.material[foothillIdx]).toBe(STRATUM_NUMERIC_ID.bedrock);
    const foothillBefore = site.world.density[foothillIdx];
    site.world.carveSphere(32, 5, 58, 3.8, 4, { excludeClay: false });
    expect(site.world.density[foothillIdx]).toBe(foothillBefore);
    expect(site.world.material[foothillIdx]).toBe(STRATUM_NUMERIC_ID.bedrock);

    // 3. All buried chests sit strictly at y >= surfaceY - 2 inside the diggable mountain footprint
    for (const chest of site.chests) {
      const [cx, cy, cz] = chest.position;
      expect(cy).toBeGreaterThanOrEqual(site.surfaceY - 2);
      expect(Math.hypot(cx - 32, cz - 30)).toBeLessThanOrEqual(24.5);
    }
  });

  it('M13: armors outer mountain slopes & tunnel casing in Level-4 sealed_monolith while exposing Level-1 soil outcrops leading into Lv.1->2->3 veins', () => {
    const site = generateSite('dong_son', 1001);

    // 1. Upper outer mountain slopes (away from the 4 lower Lv.1 outcrops) are sealed_monolith (Lv.4)
    let monolithSurfaceSamples = 0;
    const heightmap = computeSurfaceHeightmap(site.world, 64);
    for (let z = 12; z <= 48; z += 4) {
      for (let x = 12; x <= 52; x += 4) {
        const topY = Math.floor(heightmap[z * WORLD_W + x]) - 1;
        if (topY >= 14) {
          const mat = site.world.material[voxelIndex(x, topY, z)];
          if (mat === STRATUM_NUMERIC_ID.sealed_monolith) {
            monolithSurfaceSamples++;
          }
        }
      }
    }
    expect(monolithSurfaceSamples).toBeGreaterThan(25);

    // 2. Main South lower outcrop directly ahead of spawn is Level-1 alluvial_sand
    let foundLv1Outcrop = false;
    for (let z = 48; z <= 52; z++) {
      for (let y = 6; y <= 9; y++) {
        if (site.world.material[voxelIndex(32, y, z)] === STRATUM_NUMERIC_ID.alluvial_sand) {
          foundLv1Outcrop = true;
        }
      }
    }
    expect(foundLv1Outcrop).toBe(true);

    // 3. Distinct mountain heightmaps across all 3 Chapters for the same seed
    const hmDongSon = computeSurfaceHeightmap(site.world, 16);
    const hmChamPa = computeSurfaceHeightmap(generateSite('cham_pa', 1001).world, 16);
    const hmImperial = computeSurfaceHeightmap(generateSite('imperial_citadel', 1001).world, 16);
    let diffCham = 0;
    let diffImp = 0;
    for (let i = 0; i < hmDongSon.length; i++) {
      diffCham += Math.abs(hmDongSon[i] - hmChamPa[i]);
      diffImp += Math.abs(hmDongSon[i] - hmImperial[i]);
    }
    expect(diffCham).toBeGreaterThan(20);
    expect(diffImp).toBeGreaterThan(20);
  });
});

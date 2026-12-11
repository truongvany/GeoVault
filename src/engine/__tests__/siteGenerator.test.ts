import { describe, expect, it } from 'vitest';
import { CHAPTER_ORDER, getChapter } from '../../data/chapters';
import { STRATUM_NUMERIC_ID } from '../../data/strata';
import { generateSite, isInCampZone } from '../siteGenerator';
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
        expect(site.surfaceY).toBe(cfg.surfaceY);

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

  it('guarantees an unobstructed sunlit entrance ramp from camp spawn into the starter cavern', () => {
    const site = generateSite('dong_son', 1001);
    const [sx, sy, sz] = site.spawnPoint;
    const [ex, ey, ez] = site.entrancePoint;

    expect(isInCampZone(site.spawnPoint, site.surfaceY)).toBe(true);
    expect(isInCampZone([32, 18, 32], site.surfaceY)).toBe(false);

    // Spawn point & head room must be open air & sunlit
    expect(site.world.sampleDensity(sx, sy + 0.5, sz)).toBeLessThan(ISO_LEVEL);
    expect(site.world.sampleDensity(sx, sy + 1.5, sz)).toBeLessThan(ISO_LEVEL);
    expect(
      getSunLight(site.world.light[voxelIndex(Math.round(sx), Math.min(WORLD_H - 1, Math.round(sy + 1)), Math.round(sz))]),
    ).toBeGreaterThan(0);

    // Entrance mouth & descending ramp corridor must be open air & receive sunlight
    expect(site.world.sampleDensity(ex, ey + 1.0, ez)).toBeLessThan(ISO_LEVEL);
    expect(
      getSunLight(site.world.light[voxelIndex(Math.round(ex), Math.round(ey + 1), Math.round(ez))]),
    ).toBeGreaterThan(0);

    // Starter cavern at z=50 should be open air
    const cavernY = getChapter('dong_son').depthConfig.rammedEarthMinY + 8;
    expect(site.world.sampleDensity(32, cavernY, 50)).toBeLessThan(ISO_LEVEL);
  });

  it('is 100% deterministic for identical (chapterId, seed)', () => {
    const siteA = generateSite('cham_pa', 999);
    const siteB = generateSite('cham_pa', 999);

    expect(siteA.chests).toEqual(siteB.chests);
    expect(siteA.world.density).toEqual(siteB.world.density);
    expect(siteA.world.material).toEqual(siteB.world.material);
    expect(siteA.world.light).toEqual(siteB.world.light);
  });
});

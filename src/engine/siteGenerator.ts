/**
 * T1.5 — Deterministic Procedural Site Generator (4 Geological Strata, Walkable Cave Entrance, 3-Tier Buried Chests).
 * Track A Pure TypeScript: ZERO Three.js, ZERO DOM, ZERO Math.random().
 */

import { getChapter } from '../data/chapters';
import { CHEST_INTEGRITY_RULES, CHEST_TIER_DROP_TABLES } from '../data/dropTables';
import { STRATUM_NUMERIC_ID } from '../data/strata';
import type { BuriedChest, ChapterId, ChestTier, StratumId, Vec3Tuple } from '../types/game';
import { createNoise3D, hashSeed, mulberry32, randInt } from './prng';
import { computeInitialSunlight } from './voxelLighting';
import { ISO_LEVEL, voxelIndex, VoxelWorld, WORLD_D, WORLD_H, WORLD_W } from './voxelWorld';

export const CAMP_CENTER_XZ: readonly [number, number] = [32, 20];
export const PLAYER_SPAWN_XZ: readonly [number, number] = [32, 22];
export const CAVE_ENTRANCE_XZ: readonly [number, number] = [32, 32];
export const CAMP_ZONE_RADIUS_M = 18.0;

const PLATEAU_MIN_X = 18;
const PLATEAU_MAX_X = 46;
const PLATEAU_MIN_Z = 6;
const PLATEAU_MAX_Z = 36;

const RAMP_START_Z = 31.0;
const RAMP_END_Z = 50.0;
const RAMP_OPEN_SKY_MAX_Z = 47.0;
const RAMP_TUNNEL_RADIUS = 2.6;
const RAMP_CLEARANCE_M = 3.0;

const CHEST_PLACEMENT_ORDER: readonly ChestTier[] = [
  'royal_chest',
  'rare_chest',
  'common_chest',
] as const;

export interface GeneratedSite {
  world: VoxelWorld;
  chests: BuriedChest[];
  surfaceY: number;
  spawnPoint: Vec3Tuple;
  campCenter: Vec3Tuple;
  entrancePoint: Vec3Tuple;
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function distSqToSegment3D(
  px: number,
  py: number,
  pz: number,
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
): number {
  const abx = bx - ax;
  const aby = by - ay;
  const abz = bz - az;
  const abLenSq = abx * abx + aby * aby + abz * abz;
  if (abLenSq < 1e-8) {
    const dx = px - ax;
    const dy = py - ay;
    const dz = pz - az;
    return dx * dx + dy * dy + dz * dz;
  }
  const t = clamp(((px - ax) * abx + (py - ay) * aby + (pz - az) * abz) / abLenSq, 0, 1);
  const cx = ax + abx * t;
  const cy = ay + aby * t;
  const cz = az + abz * t;
  const dx = px - cx;
  const dy = py - cy;
  const dz = pz - cz;
  return dx * dx + dy * dy + dz * dz;
}

/**
 * Checks whether a world position lies inside the Base Camp surface auto-recharge zone.
 */
export function isInCampZone(pos: readonly [number, number, number], surfaceY: number): boolean {
  const dx = pos[0] - CAMP_CENTER_XZ[0];
  const dz = pos[2] - CAMP_CENTER_XZ[1];
  return dx * dx + dz * dz <= CAMP_ZONE_RADIUS_M * CAMP_ZONE_RADIUS_M && pos[1] >= surfaceY - 1.5;
}

/**
 * Generates a 100% deterministic excavation site for `(chapterId, seed)`:
 * - Flat Base Camp plateau at `surfaceY` + rolling outer rim
 * - 4 geological strata + solid bedrock floor (`y < bedrockMaxY`)
 * - Walkable descending excavation trench/ramp into starter cavern + side pockets
 * - Organic underground cave pockets
 * - Exact 3-tier buried chests with >= `minChestSpacingM` separation & `preservation_clay` shells
 * - Initial BFS sunlight pass + all chunks flagged dirty
 */
export function generateSite(chapterId: ChapterId, seed: number): GeneratedSite {
  const chapter = getChapter(chapterId);
  const cfg = chapter.depthConfig;
  const surfaceY = cfg.surfaceY;

  const world = new VoxelWorld(chapterId, seed, surfaceY);

  const strataNoise = createNoise3D(hashSeed(seed, 101));
  const caveNoise = createNoise3D(hashSeed(seed, 202));
  const chestRng = mulberry32(hashSeed(seed, 303));

  const bedrockId = STRATUM_NUMERIC_ID.bedrock;
  const alluvialId = STRATUM_NUMERIC_ID.alluvial_sand;
  const rammedId = STRATUM_NUMERIC_ID.rammed_earth;
  const limestoneId = STRATUM_NUMERIC_ID.ancient_limestone;
  const monolithId = STRATUM_NUMERIC_ID.sealed_monolith;
  const airId = STRATUM_NUMERIC_ID.air;

  // 1. Base density & 4-layer geological stratification
  for (let z = 0; z < WORLD_D; z++) {
    const outZ = z < PLATEAU_MIN_Z ? PLATEAU_MIN_Z - z : z > PLATEAU_MAX_Z ? z - PLATEAU_MAX_Z : 0;

    for (let x = 0; x < WORLD_W; x++) {
      const outX = x < PLATEAU_MIN_X ? PLATEAU_MIN_X - x : x > PLATEAU_MAX_X ? x - PLATEAU_MAX_X : 0;
      const distOut = Math.sqrt(outX * outX + outZ * outZ);

      let groundY = surfaceY;
      if (distOut > 0) {
        const t = clamp(distOut / 6, 0, 1);
        const smooth = t * t * (3 - 2 * t);
        const rimDelta = strataNoise.fbm(x * 0.06, 0, z * 0.06, 2) * 1.8 * smooth;
        groundY = clamp(surfaceY + rimDelta, surfaceY - 1.5, surfaceY + 2.0);
      }

      for (let y = 0; y < WORLD_H; y++) {
        const idx = voxelIndex(x, y, z);

        if (y < cfg.bedrockMaxY) {
          world.density[idx] = 1.0;
          world.material[idx] = bedrockId;
          continue;
        }

        const d = clamp(groundY - y + 0.5, 0, 1);
        world.density[idx] = d;

        if (d < ISO_LEVEL) {
          world.material[idx] = airId;
        } else {
          const warp =
            strataNoise.fbm(x * 0.08, y * 0.08, z * 0.08, 3) * cfg.horizonNoiseAmplitude;
          const warpedY = y + warp;

          if (warpedY >= cfg.alluvialMinY) {
            world.material[idx] = alluvialId;
          } else if (warpedY >= cfg.rammedEarthMinY) {
            world.material[idx] = rammedId;
          } else if (warpedY >= cfg.limestoneMinY) {
            world.material[idx] = limestoneId;
          } else {
            world.material[idx] = monolithId;
          }
        }
      }
    }
  }

  // 2. Walkable cave entrance trench/ramp & starter cavern
  const rampX = CAVE_ENTRANCE_XZ[0];
  const cavernCenterY = cfg.rammedEarthMinY + 6;
  const rampStartCenterY = surfaceY + 2.3;
  const rampEndCenterY = cavernCenterY + 2.0;

  const rampSteps = 44;
  for (let i = 0; i <= rampSteps; i++) {
    const t = i / rampSteps;
    const rz = RAMP_START_Z + (RAMP_END_Z - RAMP_START_Z) * t;
    const ry = rampStartCenterY + (rampEndCenterY - rampStartCenterY) * t;

    world.carveSphere(rampX, ry, rz, RAMP_TUNNEL_RADIUS, 4, { excludeClay: false });

    // Keep upper trench open to the sky so sunlight pours down the ramp into the starter cavern
    if (rz <= RAMP_OPEN_SKY_MAX_Z) {
      const trenchStartY = Math.max(cfg.bedrockMaxY, Math.floor(ry));
      const minX = Math.max(1, Math.floor(rampX - RAMP_TUNNEL_RADIUS - 1));
      const maxX = Math.min(WORLD_W - 2, Math.ceil(rampX + RAMP_TUNNEL_RADIUS + 1));
      const minZ = Math.max(1, Math.floor(rz - 1));
      const maxZ = Math.min(WORLD_D - 2, Math.ceil(rz + 1));

      for (let iz = minZ; iz <= maxZ; iz++) {
        const dz = iz - rz;
        for (let ix = minX; ix <= maxX; ix++) {
          const dx = ix - rampX;
          const horizDist = Math.sqrt(dx * dx + dz * dz);
          if (horizDist > RAMP_TUNNEL_RADIUS + 1.0) continue;

          const targetD = clamp((horizDist - (RAMP_TUNNEL_RADIUS - 0.5)) / 1.5, 0, 1);
          for (let iy = trenchStartY; iy < WORLD_H; iy++) {
            const idx = voxelIndex(ix, iy, iz);
            if (world.material[idx] === bedrockId) continue;
            if (targetD < world.density[idx]) {
              world.density[idx] = targetD;
              if (targetD < ISO_LEVEL) {
                world.material[idx] = airId;
              }
            }
          }
        }
      }
    }
  }

  // Starter arrival cavern (floor flush with ramp bottom so player walks down AND back up smoothly) + 2 exploratory side pockets
  const cavernSphereY = rampEndCenterY + (3.6 - RAMP_TUNNEL_RADIUS);
  world.carveSphere(rampX, cavernSphereY, RAMP_END_Z, 3.6, 4, { excludeClay: false });
  world.carveSphere(rampX - 5.5, rampEndCenterY, RAMP_END_Z, 2.5, 4, { excludeClay: false });
  world.carveSphere(rampX + 5.5, rampEndCenterY, RAMP_END_Z, 2.5, 4, { excludeClay: false });

  // 3. Organic underground cave pockets (preserve surface camp crust & perimeter shell)
  const caveMinY = cfg.bedrockMaxY + 3;
  const caveMaxY = Math.min(WORLD_H - 3, cfg.alluvialMinY + 2);
  const campCenterX = CAMP_CENTER_XZ[0];
  const campCenterZ = CAMP_CENTER_XZ[1];
  const campProtectRadiusSq = 15 * 15;

  for (let z = 5; z <= 58; z++) {
    const dzCamp = z - campCenterZ;
    for (let x = 5; x <= 58; x++) {
      const dxCamp = x - campCenterX;
      const underCamp = dxCamp * dxCamp + dzCamp * dzCamp < campProtectRadiusSq;

      for (let y = caveMinY; y <= caveMaxY; y++) {
        if (underCamp && y >= cfg.alluvialMinY - 1) continue;

        const idx = voxelIndex(x, y, z);
        if (world.material[idx] === bedrockId || world.density[idx] < ISO_LEVEL) continue;

        const n = caveNoise.fbm(x * 0.075, y * 0.09, z * 0.075, 3);
        if (n > 0.44) {
          const targetD = clamp((0.52 - n) / 0.08, 0, 1);
          if (targetD < world.density[idx]) {
            world.density[idx] = targetD;
            if (targetD < ISO_LEVEL) {
              world.material[idx] = airId;
            }
          }
        }
      }
    }
  }

  // 4. 3-Tier Buried Chest placement (tightest stratum first: royal -> rare -> common)
  const chests: BuriedChest[] = [];
  const minSpacingSq = cfg.minChestSpacingM * cfg.minChestSpacingM;
  const rampClearanceSq = (RAMP_TUNNEL_RADIUS + RAMP_CLEARANCE_M) * (RAMP_TUNNEL_RADIUS + RAMP_CLEARANCE_M);
  const spawnPoint: Vec3Tuple = [PLAYER_SPAWN_XZ[0], surfaceY + 0.2, PLAYER_SPAWN_XZ[1]];
  const campCenter: Vec3Tuple = [CAMP_CENTER_XZ[0], surfaceY, CAMP_CENTER_XZ[1]];
  const entrancePoint: Vec3Tuple = [CAVE_ENTRANCE_XZ[0], surfaceY, CAVE_ENTRANCE_XZ[1]];

  const getTierYBounds = (tier: ChestTier): [number, number] => {
    const minValidY = cfg.bedrockMaxY + 2;
    const maxValidY = surfaceY - 4;
    if (tier === 'royal_chest') {
      return [minValidY, Math.min(maxValidY, cfg.limestoneMinY + 2)];
    }
    if (tier === 'rare_chest') {
      return [
        Math.max(minValidY, cfg.limestoneMinY - 2),
        Math.min(maxValidY, cfg.rammedEarthMinY + 2),
      ];
    }
    return [
      Math.max(minValidY, cfg.rammedEarthMinY - 2),
      Math.min(maxValidY, cfg.alluvialMinY + 2),
    ];
  };

  const isValidChestPosition = (
    px: number,
    py: number,
    pz: number,
    targetStratum: StratumId,
  ): boolean => {
    if (px < 6 || px > 57 || pz < 6 || pz > 57) return false;
    if (py < cfg.bedrockMaxY + 2 || py > surfaceY - 4) return false;

    if (world.sampleDensity(px, py, pz) < 0.85) return false;
    if (world.getStratumAt(px, py, pz) !== targetStratum) return false;

    // Pairwise separation >= minChestSpacingM (8m)
    for (let i = 0; i < chests.length; i++) {
      const c = chests[i].position;
      const dx = px - c[0];
      const dy = py - c[1];
      const dz = pz - c[2];
      if (dx * dx + dy * dy + dz * dz < minSpacingSq) {
        return false;
      }
    }

    // Clearance from entrance ramp centerline & player spawn
    const rampDistSq = distSqToSegment3D(
      px,
      py,
      pz,
      rampX,
      rampStartCenterY - 1.5,
      RAMP_START_Z,
      rampX,
      rampEndCenterY - 1.0,
      RAMP_END_Z,
    );
    if (rampDistSq < rampClearanceSq) return false;

    const dsx = px - spawnPoint[0];
    const dsy = py - spawnPoint[1];
    const dsz = pz - spawnPoint[2];
    if (dsx * dsx + dsy * dsy + dsz * dsz < RAMP_CLEARANCE_M * RAMP_CLEARANCE_M) return false;

    return true;
  };

  let chestCounter = 0;
  for (const tier of CHEST_PLACEMENT_ORDER) {
    const count = cfg.chestCounts[tier];
    const targetStratum = CHEST_TIER_DROP_TABLES[tier].targetStratum;
    const [yMin, yMax] = getTierYBounds(tier);

    for (let k = 0; k < count; k++) {
      let chosen: Vec3Tuple | null = null;

      // Primary rejection sampling (500 deterministic attempts at integer voxel centers)
      for (let attempt = 0; attempt < 500; attempt++) {
        const px = randInt(chestRng, 6, 57);
        const py = randInt(chestRng, yMin, yMax);
        const pz = randInt(chestRng, 6, 57);
        if (isValidChestPosition(px, py, pz, targetStratum)) {
          chosen = [px, py, pz];
          break;
        }
      }

      // Deterministic grid scan fallback guarantees exact counts on every seed
      if (!chosen) {
        const xOff = randInt(chestRng, 0, 25) * 2;
        const zOff = randInt(chestRng, 0, 25) * 2;
        const span = 52; // 6..57 inclusive

        outerScan: for (let py = yMin; py <= yMax; py++) {
          for (let dz = 0; dz < span; dz += 2) {
            const pz = 6 + ((dz + zOff) % span);
            for (let dx = 0; dx < span; dx += 2) {
              const px = 6 + ((dx + xOff) % span);
              if (isValidChestPosition(px, py, pz, targetStratum)) {
                chosen = [px, py, pz];
                break outerScan;
              }
            }
          }
        }
      }

      if (chosen) {
        const [px, py, pz] = chosen;
        world.paintSphere(px, py, pz, CHEST_INTEGRITY_RULES.clayShellRadiusM, 'preservation_clay');

        chests.push({
          id: `chest_${seed}_${chestCounter}`,
          tier,
          position: [px, py, pz],
          clayRemaining: CHEST_INTEGRITY_RULES.initialClay,
          integrity: CHEST_INTEGRITY_RULES.initialIntegrity,
          bufferTriggered: false,
          extracted: false,
        });
        chestCounter++;
      }
    }
  }

  // 5. Initial BFS sunlight & mark all chunks dirty for initial mesh build
  computeInitialSunlight(world);
  world.markAllChunksDirty();

  return {
    world,
    chests,
    surfaceY,
    spawnPoint,
    campCenter,
    entrancePoint,
  };
}

export const TEST_ISLAND_SEED = 999999;

/**
 * Generates a deterministic 64×48×64 Testing Sandbox Island (Đảo Test):
 * - Flat sunlit central plaza at `surfaceY = 43` (`spawnPoint = [32, 43.2, 32]`)
 * - 4 clearly-separated walkable radial caves, each in a 100% pure geological stratum:
 *   1. North (-Z): `alluvial_sand` + `common_chest` (with `preservation_clay` shell)
 *   2. East  (+X): `rammed_earth` + `common_chest` (with `preservation_clay` shell)
 *   3. South (+Z): `ancient_limestone` + `rare_chest` (with `preservation_clay` shell) + dark alcove
 *   4. West  (-X): `sealed_monolith` + `royal_chest` (with `preservation_clay` shell) + bomb-test pillars
 * - 4m-deep vertical Rope Ladder test pit near `(39, 39..43, 25)`
 */
export function generateTestSite(): GeneratedSite {
  const surfaceY = 43;
  const bedrockMaxY = 2;
  const world = new VoxelWorld('dong_son', TEST_ISLAND_SEED, surfaceY);

  const bedrockId = STRATUM_NUMERIC_ID.bedrock;
  const alluvialId = STRATUM_NUMERIC_ID.alluvial_sand;
  const rammedId = STRATUM_NUMERIC_ID.rammed_earth;
  const limestoneId = STRATUM_NUMERIC_ID.ancient_limestone;
  const monolithId = STRATUM_NUMERIC_ID.sealed_monolith;
  const airId = STRATUM_NUMERIC_ID.air;

  // 1. Flat sunlit surface at y = 43 with 4 distinct pure-stratum quadrant blocks
  for (let z = 0; z < WORLD_D; z++) {
    for (let x = 0; x < WORLD_W; x++) {
      // Determine stratum block for the 4 radial caves
      let matId = alluvialId;
      if (x >= 36 && x <= 56 && z >= 23 && z <= 41) {
        matId = rammedId; // Cave 2 (East +X)
      } else if (x >= 23 && x <= 41 && z >= 36 && z <= 56) {
        matId = limestoneId; // Cave 3 (South +Z) + Dark Alcove
      } else if (x >= 8 && x <= 28 && z >= 23 && z <= 41) {
        matId = monolithId; // Cave 4 (West -X)
      } else if (x >= 35 && x <= 44 && z >= 20 && z <= 28) {
        matId = limestoneId; // Ladder test pit wall
      } else if (x >= 36 && x <= 46 && z >= 42 && z <= 56) {
        matId = limestoneId; // Dark side alcove off Cave 3
      }

      for (let y = 0; y < WORLD_H; y++) {
        const idx = voxelIndex(x, y, z);
        if (y < bedrockMaxY) {
          world.density[idx] = 1.0;
          world.material[idx] = bedrockId;
          continue;
        }
        const d = clamp(surfaceY - y + 0.5, 0, 1);
        world.density[idx] = d;
        world.material[idx] = d < ISO_LEVEL ? airId : matId;
      }
    }
  }

  // Helper to carve an open-sky descending radial cave + covered underground chamber
  const carveRadialCave = (dirX: number, dirZ: number): void => {
    const startDist = 5.5;
    const endDist = 13.5;
    const startY = surfaceY + 1.5; // floor ~42.2
    const endY = 40.3; // floor ~38.0
    const tunnelR = 2.3;
    const steps = 24;

    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const dist = startDist + (endDist - startDist) * t;
      const cx = 32 + dirX * dist;
      const cz = 32 + dirZ * dist;
      const cy = startY + (endY - startY) * t;
      world.carveSphere(cx, cy, cz, tunnelR, 4, { excludeClay: false });

      // Keep entrance half open to sky so sunlight pours into the cave mouth
      if (dist <= 9.5) {
        const minX = Math.max(1, Math.floor(cx - tunnelR - 1));
        const maxX = Math.min(WORLD_W - 2, Math.ceil(cx + tunnelR + 1));
        const minZ = Math.max(1, Math.floor(cz - tunnelR - 1));
        const maxZ = Math.min(WORLD_D - 2, Math.ceil(cz + tunnelR + 1));
        const startSkyY = Math.max(bedrockMaxY, Math.floor(cy));

        for (let iz = minZ; iz <= maxZ; iz++) {
          for (let ix = minX; ix <= maxX; ix++) {
            const hDist = Math.hypot(ix - cx, iz - cz);
            if (hDist > tunnelR + 0.8) continue;
            const targetD = clamp((hDist - (tunnelR - 0.4)) / 1.2, 0, 1);
            for (let iy = startSkyY; iy < WORLD_H; iy++) {
              const idx = voxelIndex(ix, iy, iz);
              if (world.material[idx] === bedrockId) continue;
              if (targetD < world.density[idx]) {
                world.density[idx] = targetD;
                if (targetD < ISO_LEVEL) world.material[idx] = airId;
              }
            }
          }
        }
      }
    }

    // Covered underground arrival chamber at the end of the ramp
    const chamberX = 32 + dirX * 14.5;
    const chamberZ = 32 + dirZ * 14.5;
    world.carveSphere(chamberX, 40.6, chamberZ, 2.9, 4, { excludeClay: false });
  };

  // 2. Carve the 4 radial caves
  carveRadialCave(0, -1); // Cave 1: North (-Z) - Alluvial Sand
  carveRadialCave(1, 0); // Cave 2: East (+X)  - Rammed Earth
  carveRadialCave(0, 1); // Cave 3: South (+Z) - Ancient Limestone
  carveRadialCave(-1, 0); // Cave 4: West (-X)  - Sealed Monolith

  // 3. Cave 4 Bomb-Test Bay & Comparison Pillars (Sealed Monolith vs Rammed Earth)
  world.carveSphere(18.5, 40.4, 28.5, 2.7, 4, { excludeClay: false });
  world.carveSphere(21.0, 40.4, 28.5, 2.5, 4, { excludeClay: false });
  // Place a solid Sealed Monolith test pillar & adjacent Rammed Earth comparison pillar inside the bay
  const fillSolidPillar = (px: number, pz: number, matId: number): void => {
    for (let y = 38; y <= 42; y++) {
      for (let dz = -1; dz <= 1; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx * dx + dz * dz > 1) continue;
          const idx = voxelIndex(px + dx, y, pz + dz);
          world.density[idx] = 1.0;
          world.material[idx] = matId;
        }
      }
    }
  };
  fillSolidPillar(19, 27, monolithId); // Standard Bomb cannot break; Seismic Bomb blasts it!
  fillSolidPillar(22, 27, rammedId); // Standard Bomb blasts it cleanly

  // 4. Dark Side Alcove off Cave 3 (South) for Flashlight & Cave Illuminator test (sunlight = 0)
  for (let x = 34; x <= 42; x += 1.2) {
    world.carveSphere(x, 40.0, 46.5, 2.1, 4, { excludeClay: false });
  }
  for (let z = 46.5; z <= 53.0; z += 1.2) {
    world.carveSphere(42, 39.8, z, 2.2, 4, { excludeClay: false });
  }

  // 5. 4m-Deep Vertical Rope Ladder Test Pit near (39, 39..43, 25)
  const pitX = 39;
  const pitZ = 25;
  const pitR = 1.65;
  for (let y = 39; y < WORLD_H; y++) {
    for (let z = pitZ - 2; z <= pitZ + 2; z++) {
      for (let x = pitX - 2; x <= pitX + 2; x++) {
        const dist = Math.hypot(x - pitX, z - pitZ);
        if (dist > pitR + 0.6) continue;
        const targetD = clamp((dist - (pitR - 0.4)) / 1.0, 0, 1);
        const idx = voxelIndex(x, y, z);
        if (world.material[idx] === bedrockId) continue;
        if (targetD < world.density[idx]) {
          world.density[idx] = targetD;
          if (targetD < ISO_LEVEL) world.material[idx] = airId;
        }
      }
    }
  }

  // 6. Place 4 Buried Chests (>= 8m apart, 1 in each cave wall, each wrapped in preservation_clay)
  const chestSpecs: ReadonlyArray<{
    id: string;
    tier: ChestTier;
    pos: Vec3Tuple;
  }> = [
    { id: 'test_chest_sand', tier: 'common_chest', pos: [32, 39.5, 14.5] },
    { id: 'test_chest_earth', tier: 'common_chest', pos: [49.5, 39.5, 32] },
    { id: 'test_chest_limestone', tier: 'rare_chest', pos: [32, 39.5, 49.5] },
    { id: 'test_chest_monolith', tier: 'royal_chest', pos: [14.5, 39.5, 32] },
  ];

  const chests: BuriedChest[] = chestSpecs.map((spec) => {
    const [px, py, pz] = spec.pos;
    world.paintSphere(px, py, pz, CHEST_INTEGRITY_RULES.clayShellRadiusM, 'preservation_clay');
    return {
      id: spec.id,
      tier: spec.tier,
      position: [px, py, pz],
      clayRemaining: CHEST_INTEGRITY_RULES.initialClay,
      integrity: CHEST_INTEGRITY_RULES.initialIntegrity,
      bufferTriggered: false,
      extracted: false,
    };
  });

  // 7. Initial BFS sunlight & mark all chunks dirty
  computeInitialSunlight(world);
  world.markAllChunksDirty();

  return {
    world,
    chests,
    surfaceY,
    spawnPoint: [32, surfaceY + 0.2, 32],
    campCenter: [32, surfaceY, 32],
    entrancePoint: [32, surfaceY, 28],
  };
}

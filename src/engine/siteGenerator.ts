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

export const CAMP_CENTER_XZ: readonly [number, number] = [32, 58];
export const PLAYER_SPAWN_XZ: readonly [number, number] = [32, 58];
export const CAVE_ENTRANCE_XZ: readonly [number, number] = [32, 50];
export const CAMP_ZONE_RADIUS_M = 12.0;

const MOUNTAIN_FOOTHILL_Y = 6;
const MOUNTAIN_CENTER_X = 32;
const MOUNTAIN_CENTER_Z = 30;
const MOUNTAIN_RADIUS = 25.5;
const DIGGABLE_MOUNTAIN_RADIUS = 24.5;
const CORE_CENTER_Y = 12.5;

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

/**
 * Checks whether a world position lies inside the Base Camp surface auto-recharge zone.
 */
export function isInCampZone(pos: readonly [number, number, number], surfaceY: number): boolean {
  const dx = pos[0] - CAMP_CENTER_XZ[0];
  const dz = pos[2] - CAMP_CENTER_XZ[1];
  return dx * dx + dz * dz <= CAMP_ZONE_RADIUS_M * CAMP_ZONE_RADIUS_M && pos[1] >= surfaceY - 1.5;
}

/**
 * Generates a 100% deterministic, **100% Solid Uncarved Broad Mountain Island** (`64×48×64`) for `(chapterId, seed)`:
 * - Rolling grassy foothills at `surfaceY = 6` with flat South Landing Pad at `[32, 6, 58]`
 * - Broad natural mountain dome/ridge massif (`r ≈ 25.5m`, diameter `~50m`, peak `y = 26..30`) with rounded shoulders
 * - ZERO pre-carved hollow caves or cave mouths: every voxel inside the mountain starts solid (`density >= 0.5`)
 * - Natural rock outer shell (`ancient_limestone`) wrapping the mountain + 5 winding 3D **filled solid soil veins**
 *   emerging at visible outcrops on the lower slopes and progressing inward:
 *   `alluvial_sand` (outer outcrop) → `rammed_earth` (mid vein) → `ancient_limestone` (deep vein) → `sealed_monolith` (core)
 * - Exact 3-tier buried chests (`14..18` total) placed along the filled soil veins (`>= 8m` apart) with `preservation_clay` shells
 * - Initial BFS sunlight pass + all chunks flagged dirty
 */
export function generateSite(chapterId: ChapterId, seed: number): GeneratedSite {
  const chapter = getChapter(chapterId);
  const cfg = chapter.depthConfig;
  const surfaceY = MOUNTAIN_FOOTHILL_Y;
  // Unbreakable Black Basalt floor 2–3m below ground (y <= surfaceY - 3, i.e. y <= 3)
  const bedrockFloorMaxY = Math.max(cfg.bedrockMaxY - 1, surfaceY - 3);

  const world = new VoxelWorld(chapterId, seed, surfaceY);

  const strataNoise = createNoise3D(hashSeed(seed, 101));
  const veinNoise = createNoise3D(hashSeed(seed, 202));
  const chestRng = mulberry32(hashSeed(seed, 303));
  const peakRng = mulberry32(hashSeed(seed, 404));

  const bedrockId = STRATUM_NUMERIC_ID.bedrock;
  const alluvialId = STRATUM_NUMERIC_ID.alluvial_sand;
  const rammedId = STRATUM_NUMERIC_ID.rammed_earth;
  const limestoneId = STRATUM_NUMERIC_ID.ancient_limestone;
  const monolithId = STRATUM_NUMERIC_ID.sealed_monolith;
  const airId = STRATUM_NUMERIC_ID.air;

  // Deterministic broad mountain crown & 3 rounded shoulder hills (NO skinny spiky cone)
  const peakX = MOUNTAIN_CENTER_X + (peakRng() - 0.5) * 3.5;
  const peakZ = MOUNTAIN_CENTER_Z + (peakRng() - 0.5) * 3.5;
  const peakHeight = 26.5 + peakRng() * 3.2; // y = 26.5..29.7 (20.5..23.7m above groundY=6)

  const shoulderW_X = 18.5 + (peakRng() - 0.5) * 2.5;
  const shoulderW_Z = 29.0 + (peakRng() - 0.5) * 3.0;
  const shoulderW_H = 20.5 + peakRng() * 3.2;

  const shoulderE_X = 45.5 + (peakRng() - 0.5) * 2.5;
  const shoulderE_Z = 31.0 + (peakRng() - 0.5) * 3.0;
  const shoulderE_H = 19.5 + peakRng() * 3.2;

  const shoulderN_X = 31.5 + (peakRng() - 0.5) * 3.5;
  const shoulderN_Z = 18.5 + (peakRng() - 0.5) * 2.5;
  const shoulderN_H = 19.0 + peakRng() * 3.0;

  // Precompute 2D broad mountain heightfield
  const topYGrid = new Float32Array(WORLD_W * WORLD_D);

  for (let z = 0; z < WORLD_D; z++) {
    for (let x = 0; x < WORLD_W; x++) {
      // Gentle rolling grassy foothill perimeter (y = 6.0..7.6)
      const foothillWave = (strataNoise.fbm(x * 0.05, 0, z * 0.05, 2) * 0.5 + 0.5) * 1.6;
      let groundY = surfaceY + foothillWave;

      // Primary broad rolling mountain dome (raised-cosine bell: gentle walkable foothills, broad rounded crown)
      const distMain = Math.hypot(x - peakX, z - peakZ);
      if (distMain < MOUNTAIN_RADIUS) {
        const bell = 0.5 + 0.5 * Math.cos((distMain / MOUNTAIN_RADIUS) * Math.PI);
        const broadDome = Math.pow(bell, 1.15);
        const ridgeMod = 0.88 + strataNoise.fbm(x * 0.065, 1.3, z * 0.065, 3) * 0.16;
        const mainH = surfaceY + (peakHeight - surfaceY) * clamp(broadDome * ridgeMod, 0, 1.03);
        if (mainH > groundY) groundY = mainH;
      }

      // 3 rounded natural shoulder hills for an organic massif silhouette
      const shoulders: ReadonlyArray<[number, number, number, number]> = [
        [shoulderW_X, shoulderW_Z, 17.5, shoulderW_H],
        [shoulderE_X, shoulderE_Z, 17.5, shoulderE_H],
        [shoulderN_X, shoulderN_Z, 16.5, shoulderN_H],
      ];
      for (let s = 0; s < shoulders.length; s++) {
        const [sx, sz, sr, sh] = shoulders[s];
        const d = Math.hypot(x - sx, z - sz);
        if (d < sr) {
          const profile = Math.pow(0.5 + 0.5 * Math.cos((d / sr) * Math.PI), 1.15);
          const h = surfaceY + (sh - surfaceY) * profile;
          if (h > groundY) groundY = h;
        }
      }

      // Flatten South Landing Pad around [32, 6, 58] cleanly to surfaceY = 6.0
      const distCamp = Math.hypot(x - CAMP_CENTER_XZ[0], z - CAMP_CENTER_XZ[1]);
      if (distCamp < 8.5) {
        const blend = clamp((distCamp - 4.5) / 4.0, 0, 1);
        const smooth = blend * blend * (3 - 2 * blend);
        groundY = surfaceY + (groundY - surfaceY) * smooth;
      }

      topYGrid[z * WORLD_W + x] = clamp(groundY, surfaceY - 0.3, 33.0);
    }
  }

  // 1. Base 100% SOLID mountain volume:
  //    - Unbreakable Black Basalt floor (y <= surfaceY - 3) & outer foothill/perimeter ring (dist > 24.5m or border <= 3)
  //    - Natural rock exterior shell (ancient_limestone) + deep monolith core inside diggable mountain footprint
  for (let z = 0; z < WORLD_D; z++) {
    const isBorderZ = z <= 3 || z >= WORLD_D - 4;
    for (let x = 0; x < WORLD_W; x++) {
      const isBorderX = x <= 3 || x >= WORLD_W - 4;
      const outsideMountainBase =
        isBorderX ||
        isBorderZ ||
        Math.hypot(x - MOUNTAIN_CENTER_X, z - MOUNTAIN_CENTER_Z) > DIGGABLE_MOUNTAIN_RADIUS;
      const localTopY = topYGrid[z * WORLD_W + x];

      for (let y = 0; y < WORLD_H; y++) {
        const idx = voxelIndex(x, y, z);

        if (y <= bedrockFloorMaxY) {
          world.density[idx] = 1.0;
          world.material[idx] = bedrockId;
          continue;
        }

        // Gentle organic 3D surface undulation on rocky slopes (keeps interior 100% solid)
        let slopeRelief = 0;
        if (y > surfaceY + 3 && localTopY > surfaceY + 4 && y >= localTopY - 2) {
          slopeRelief = strataNoise.fbm(x * 0.09, y * 0.1, z * 0.09, 2) * 0.85;
        }

        const d = clamp(localTopY + slopeRelief - y + 0.5, 0, 1);
        world.density[idx] = d;

        if (d < ISO_LEVEL) {
          world.material[idx] = airId;
        } else if (outsideMountainBase) {
          // Unbreakable black basalt foundation outside the mountain excavation footprint
          // (top sunlit foothill still renders lush meadow grass via VoxelWorldRenderer shader)
          world.material[idx] = bedrockId;
        } else {
          const warp =
            strataNoise.fbm(x * 0.08, y * 0.08, z * 0.08, 3) * cfg.horizonNoiseAmplitude;
          const distToCore = Math.hypot(
            x - peakX,
            (y - CORE_CENTER_Y) * 1.1,
            z - peakZ,
          );

          if (distToCore + warp < 9.2 && y <= 20) {
            world.material[idx] = monolithId;
          } else {
            // Natural mountain rock shell wrapping the entire massif
            world.material[idx] = limestoneId;
          }
        }
      }
    }
  }

  // 2. Paint 5 winding 3D FILLED SOIL VEINS (MATERIAL ONLY — density stays 100% SOLID!)
  // Each vein starts at a visible soil outcrop on the lower mountain slope & winds into the deep core.
  interface VeinNode {
    x: number;
    y: number;
    z: number;
    t: number; // 0 = outer outcrop, 1 = deep core
    mat: StratumId;
  }
  const veinNodes: VeinNode[] = [];

  const paintSolidVeinSphere = (
    cx: number,
    cy: number,
    cz: number,
    radius: number,
    matId: number,
  ): void => {
    const rCeil = Math.ceil(radius);
    const minX = Math.max(4, Math.floor(cx - rCeil));
    const maxX = Math.min(WORLD_W - 5, Math.ceil(cx + rCeil));
    const minY = Math.max(bedrockFloorMaxY + 1, Math.floor(cy - rCeil));
    const maxY = Math.min(WORLD_H - 2, Math.ceil(cy + rCeil));
    const minZ = Math.max(4, Math.floor(cz - rCeil));
    const maxZ = Math.min(WORLD_D - 5, Math.ceil(cz + rCeil));
    const rSq = radius * radius;

    for (let z = minZ; z <= maxZ; z++) {
      const dz = z - cz;
      for (let y = minY; y <= maxY; y++) {
        const dy = y - cy;
        for (let x = minX; x <= maxX; x++) {
          const dx = x - cx;
          if (dx * dx + dy * dy + dz * dz > rSq) continue;
          const idx = voxelIndex(x, y, z);
          if (world.density[idx] < ISO_LEVEL) continue;
          if (world.material[idx] === bedrockId) continue;
          world.material[idx] = matId;
        }
      }
    }
  };

  // 5 winding soil veins emerging at lower slope outcrops (South, SE, SW, West, East) into the heart of the mountain
  const veinSpecs: ReadonlyArray<{
    start: Vec3Tuple;
    mid: Vec3Tuple;
    end: Vec3Tuple;
    radius: number;
  }> = [
    // Vein 1 (South main outcrop directly ahead of player spawn at z=50 -> deep core)
    {
      start: [32, surfaceY + 1.5, 50],
      mid: [31, surfaceY + 5.5, 40],
      end: [peakX, CORE_CENTER_Y, peakZ],
      radius: 2.6,
    },
    // Vein 2 (Southeast slope outcrop -> intersecting inner junction -> deep core)
    {
      start: [46, surfaceY + 1.8, 43],
      mid: [40, surfaceY + 6.5, 36],
      end: [peakX + 2.5, CORE_CENTER_Y + 1.0, peakZ + 1.5],
      radius: 2.4,
    },
    // Vein 3 (Southwest slope outcrop -> mid-west chamber -> deep core)
    {
      start: [18, surfaceY + 1.8, 43],
      mid: [23, surfaceY + 7.0, 35],
      end: [peakX - 2.5, CORE_CENTER_Y - 0.5, peakZ + 1.0],
      radius: 2.4,
    },
    // Vein 4 (West shoulder outcrop -> upper ridge branch -> north core)
    {
      start: [12, surfaceY + 2.2, 28],
      mid: [21, surfaceY + 10.5, 27],
      end: [peakX - 1.5, CORE_CENTER_Y + 3.0, peakZ - 3.5],
      radius: 2.3,
    },
    // Vein 5 (East shoulder outcrop -> independent northeast branch -> core)
    {
      start: [51, surfaceY + 2.2, 27],
      mid: [42, surfaceY + 9.5, 25],
      end: [peakX + 1.5, CORE_CENTER_Y + 2.0, peakZ - 2.5],
      radius: 2.3,
    },
  ];

  const veinSteps = 26;
  for (let vIdx = 0; vIdx < veinSpecs.length; vIdx++) {
    const spec = veinSpecs[vIdx];
    const [ax, ay, az] = spec.start;
    const [bx, by, bz] = spec.mid;
    const [cx, cy, cz] = spec.end;

    for (let s = 0; s <= veinSteps; s++) {
      const t = s / veinSteps;
      const omt = 1 - t;
      // Quadratic Bezier centerline + deterministic organic 3D wiggle
      const baseX = omt * omt * ax + 2 * omt * t * bx + t * t * cx;
      const baseY = omt * omt * ay + 2 * omt * t * by + t * t * cy;
      const baseZ = omt * omt * az + 2 * omt * t * bz + t * t * cz;

      const wiggleAmp = Math.sin(t * Math.PI) * 2.2;
      const wx = baseX + veinNoise.sample(baseX * 0.14, vIdx * 3.1, baseZ * 0.14) * wiggleAmp;
      const wy = clamp(
        baseY + veinNoise.sample(baseX * 0.14, baseY * 0.14, vIdx * 5.7) * wiggleAmp * 0.6,
        bedrockFloorMaxY + 2,
        24,
      );
      const wz = baseZ + veinNoise.sample(vIdx * 7.3, baseY * 0.14, baseZ * 0.14) * wiggleAmp;

      const distToCore = Math.hypot(wx - peakX, (wy - CORE_CENTER_Y) * 1.1, wz - peakZ);
      let matId: number;
      let matName: StratumId;
      if (distToCore < 9.0 || t >= 0.86) {
        matId = monolithId;
        matName = 'sealed_monolith';
      } else if (t >= 0.68) {
        matId = limestoneId;
        matName = 'ancient_limestone';
      } else if (t >= 0.30) {
        matId = rammedId;
        matName = 'rammed_earth';
      } else {
        matId = alluvialId;
        matName = 'alluvial_sand';
      }

      paintSolidVeinSphere(wx, wy, wz, spec.radius, matId);

      // Record interior vein points (skipping exact surface rim) as preferred chest sites
      if (s >= 2) {
        veinNodes.push({ x: Math.round(wx), y: Math.round(wy), z: Math.round(wz), t, mat: matName });
      }
    }
  }

  // 3. 3-Tier Buried Chest placement ALONG the filled soil veins (royal -> rare -> common)
  const chests: BuriedChest[] = [];
  const minSpacingSq = cfg.minChestSpacingM * cfg.minChestSpacingM;
  const spawnPoint: Vec3Tuple = [PLAYER_SPAWN_XZ[0], surfaceY + 0.2, PLAYER_SPAWN_XZ[1]];
  const campCenter: Vec3Tuple = [CAMP_CENTER_XZ[0], surfaceY, CAMP_CENTER_XZ[1]];
  const entrancePoint: Vec3Tuple = [CAVE_ENTRANCE_XZ[0], surfaceY, CAVE_ENTRANCE_XZ[1]];

  const isValidChestPosition = (
    px: number,
    py: number,
    pz: number,
    targetStratum: StratumId,
    allowSecondary = false,
  ): boolean => {
    if (px < 8 || px > 55 || pz < 8 || pz > 53) return false;
    // Keep chest strictly inside the diggable mountain footprint
    if (Math.hypot(px - MOUNTAIN_CENTER_X, pz - MOUNTAIN_CENTER_Z) > DIGGABLE_MOUNTAIN_RADIUS - 1.0) {
      return false;
    }
    const localTopY = topYGrid[pz * WORLD_W + px];
    // Keep chest strictly above the unbreakable basalt floor (y >= surfaceY - 2, i.e. y >= 4)
    if (py < bedrockFloorMaxY + 1 || py > localTopY - 2.0) return false;

    if (world.sampleDensity(px, py, pz) < 0.85) return false;
    const matHere = world.getStratumAt(px, py, pz);
    if (matHere === 'bedrock') return false;
    if (matHere !== targetStratum) {
      const okSecondary =
        allowSecondary &&
        ((targetStratum === 'rammed_earth' &&
          (matHere === 'alluvial_sand' || matHere === 'ancient_limestone')) ||
          (targetStratum === 'ancient_limestone' && matHere === 'rammed_earth'));
      if (!okSecondary) {
        return false;
      }
    }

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

    // Clearance from South Landing Pad spawn
    const dsx = px - spawnPoint[0];
    const dsy = py - spawnPoint[1];
    const dsz = pz - spawnPoint[2];
    if (dsx * dsx + dsy * dsy + dsz * dsz < 36.0) return false;

    return true;
  };

  let chestCounter = 0;
  for (const tier of CHEST_PLACEMENT_ORDER) {
    const count = cfg.chestCounts[tier];
    const targetStratum = CHEST_TIER_DROP_TABLES[tier].targetStratum;

    // Collect vein nodes matching this tier's depth/material
    const matchingNodes = veinNodes.filter((n) => {
      if (tier === 'royal_chest') return n.mat === 'sealed_monolith';
      if (tier === 'rare_chest') return n.mat === 'ancient_limestone' || (n.t >= 0.55 && n.t < 0.86);
      return n.mat === 'rammed_earth' || n.mat === 'alluvial_sand';
    });

    for (let k = 0; k < count; k++) {
      let chosen: Vec3Tuple | null = null;

      // Primary: sample directly along the filled soil veins with slight ±2m organic offset
      if (matchingNodes.length > 0) {
        for (let attempt = 0; attempt < 400; attempt++) {
          const node = matchingNodes[randInt(chestRng, 0, matchingNodes.length - 1)];
          const px = node.x + randInt(chestRng, -2, 2);
          const py = node.y + randInt(chestRng, -1, 1);
          const pz = node.z + randInt(chestRng, -2, 2);
          if (isValidChestPosition(px, py, pz, targetStratum, tier === 'common_chest')) {
            chosen = [px, py, pz];
            break;
          }
        }
      }

      // Secondary: random rejection sampling inside the mountain volume
      if (!chosen) {
        for (let attempt = 0; attempt < 500; attempt++) {
          const px = randInt(chestRng, 8, 55);
          const py = randInt(chestRng, bedrockFloorMaxY + 1, 24);
          const pz = randInt(chestRng, 8, 52);
          if (isValidChestPosition(px, py, pz, targetStratum, false)) {
            chosen = [px, py, pz];
            break;
          }
        }
      }

      // Tertiary: deterministic grid scan fallback guarantees exact counts on every seed
      if (!chosen) {
        const xOff = randInt(chestRng, 0, 23) * 2;
        const zOff = randInt(chestRng, 0, 23) * 2;
        const span = 48;

        outerScan: for (const allowSecondary of [false, true]) {
          for (let py = bedrockFloorMaxY + 1; py <= 24; py++) {
            for (let dz = 0; dz < span; dz += 2) {
              const pz = 8 + ((dz + zOff) % span);
              for (let dx = 0; dx < span; dx += 2) {
                const px = 8 + ((dx + xOff) % span);
                if (isValidChestPosition(px, py, pz, targetStratum, allowSecondary)) {
                  chosen = [px, py, pz];
                  break outerScan;
                }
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

  // 4. Initial BFS sunlight & mark all chunks dirty for initial mesh build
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

/**
 * Pure Track A helper for the 3D Topographic Wireframe Mountain Map:
 * Samples the top solid surface height (`0..WORLD_H-1`) across `x in [0..63], z in [0..63]`
 * into a row-major `gridSize * gridSize` Float32Array (`index = gz * gridSize + gx`).
 */
export function computeSurfaceHeightmap(world: VoxelWorld, gridSize = 32): Float32Array {
  const n = Math.max(2, Math.floor(gridSize));
  const heights = new Float32Array(n * n);
  const density = world.density;
  const maxX = WORLD_W - 1;
  const maxZ = WORLD_D - 1;

  for (let gz = 0; gz < n; gz++) {
    const wz = Math.round((gz / (n - 1)) * maxZ);
    const rowOff = gz * n;
    for (let gx = 0; gx < n; gx++) {
      const wx = Math.round((gx / (n - 1)) * maxX);
      let topH = 0;
      for (let y = WORLD_H - 1; y >= 0; y--) {
        const d = density[voxelIndex(wx, y, wz)];
        if (d >= ISO_LEVEL) {
          if (y < WORLD_H - 1) {
            const dAbove = density[voxelIndex(wx, y + 1, wz)];
            const denom = d - dAbove;
            const frac = denom > 1e-5 ? clamp((d - ISO_LEVEL) / denom, 0, 1) : 0;
            topH = y + frac;
          } else {
            topH = y;
          }
          break;
        }
      }
      heights[rowOff + gx] = topH;
    }
  }

  return heights;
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

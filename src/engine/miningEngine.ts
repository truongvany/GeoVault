/**
 * T2.1 — Voxel Raycast, Progressive Hardness Mining, Durability Wear & Lucky Micro-Drops.
 * Track A Pure TypeScript: ZERO Three.js, ZERO DOM.
 */

import { getChapter } from '../data/chapters';
import { CHEST_INTEGRITY_RULES, LUCKY_DROPS } from '../data/dropTables';
import { getPickaxeTier } from '../data/equipment';
import {
  calcDamagePerSwing,
  calcWearPerSwing,
  CARVE_RADIUS_PICKAXE,
  STRATA,
} from '../data/strata';
import type {
  BuriedChest,
  ChapterId,
  EquipmentState,
  StratumId,
  Vec3Tuple,
  WorldOp,
} from '../types/game';
import { applyPickaxeHitToChest, type ChestHitResult } from './chestEngine';
import type { Rng } from './prng';
import { recomputeLightAround } from './voxelLighting';
import { ISO_LEVEL, type VoxelWorld } from './voxelWorld';

export const RAYCAST_STEP = 0.15; // m (PLAN.md §3.4)
export const RAYCAST_MAX_DIST = 3.4; // m (PLAN.md §3.4)
export const TARGET_RESET_DIST = 1.2; // m (PLAN.md §3.4)

export interface RaycastHit {
  kind: 'terrain' | 'chest_clay' | 'bedrock';
  point: Vec3Tuple;
  normal: Vec3Tuple;
  distance: number;
  stratumId: StratumId;
  chestId?: string;
}

export interface DigAccumulator {
  targetPos: Vec3Tuple | null;
  stratumId: StratumId | null;
  accumulatedDamage: number;
  requiredHardness: number;
  swingCooldown: number;
}

export interface LuckyDropResult {
  coinRf: number;
  shardRf: number;
  shardKp: number;
}

export interface MiningTickResult {
  status:
    | 'idle'
    | 'cooldown'
    | 'no_target'
    | 'broken_pickaxe'
    | 'bedrock_unbreakable'
    | 'swing_hit'
    | 'carved'
    | 'chest_buffer_triggered'
    | 'chest_damaged';
  hit: RaycastHit | null;
  digProgress: number;
  wearApplied: number;
  newDurability: number;
  drops: LuckyDropResult | null;
  chestResult: ChestHitResult | null;
  affectedChunks: number[];
  worldOp: WorldOp | null;
}

export function createDigAccumulator(): DigAccumulator {
  return {
    targetPos: null,
    stratumId: null,
    accumulatedDamage: 0,
    requiredHardness: 0,
    swingCooldown: 0,
  };
}

function dist3(a: readonly [number, number, number], b: readonly [number, number, number]): number {
  const dx = a[0] - b[0];
  const dy = a[1] - b[1];
  const dz = a[2] - b[2];
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

function findNearestUnextractedChest(
  chests: readonly BuriedChest[],
  x: number,
  y: number,
  z: number,
  maxRadius: number,
): BuriedChest | null {
  let best: BuriedChest | null = null;
  let bestDistSq = maxRadius * maxRadius;

  for (let i = 0; i < chests.length; i++) {
    const chest = chests[i];
    if (chest.extracted) continue;
    const dx = x - chest.position[0];
    const dy = y - chest.position[1];
    const dz = z - chest.position[2];
    const d2 = dx * dx + dy * dy + dz * dz;
    if (d2 <= bestDistSq) {
      bestDistSq = d2;
      best = chest;
    }
  }

  return best;
}

/**
 * Raymarches at 0.15m steps up to 3.4m with 4-step binary refinement on surface impact.
 * Detects unextracted BuriedChest preservation_clay shells (r = 1.2m) and Smooth Voxel terrain.
 */
export function raycastWorld(
  world: VoxelWorld,
  chests: readonly BuriedChest[],
  origin: readonly [number, number, number],
  direction: readonly [number, number, number],
  maxDist = RAYCAST_MAX_DIST,
): RaycastHit | null {
  const dirLen = Math.sqrt(
    direction[0] * direction[0] +
      direction[1] * direction[1] +
      direction[2] * direction[2],
  );
  if (dirLen < 1e-6) return null;

  const invLen = 1 / dirLen;
  const dx = direction[0] * invLen;
  const dy = direction[1] * invLen;
  const dz = direction[2] * invLen;

  const ox = origin[0];
  const oy = origin[1];
  const oz = origin[2];

  const clayRadius = CHEST_INTEGRITY_RULES.clayShellRadiusM;
  let prevT = 0;

  for (let t = RAYCAST_STEP; t <= maxDist + 1e-6; t += RAYCAST_STEP) {
    const curT = t > maxDist ? maxDist : t;
    const px = ox + dx * curT;
    const py = oy + dy * curT;
    const pz = oz + dz * curT;

    // 1. Check unextracted BuriedChest preservation clay shell along the ray
    const hitChest = findNearestUnextractedChest(chests, px, py, pz, clayRadius);
    if (hitChest) {
      // Refine clay surface entry point with 4 binary search steps
      let lo = prevT;
      let hi = curT;
      for (let b = 0; b < 4; b++) {
        const mid = (lo + hi) * 0.5;
        const mx = ox + dx * mid;
        const my = oy + dy * mid;
        const mz = oz + dz * mid;
        const dcx = mx - hitChest.position[0];
        const dcy = my - hitChest.position[1];
        const dcz = mz - hitChest.position[2];
        if (dcx * dcx + dcy * dcy + dcz * dcz <= clayRadius * clayRadius) {
          hi = mid;
        } else {
          lo = mid;
        }
      }

      const hx = ox + dx * hi;
      const hy = oy + dy * hi;
      const hz = oz + dz * hi;
      const nx = hx - hitChest.position[0];
      const ny = hy - hitChest.position[1];
      const nz = hz - hitChest.position[2];
      const nLen = Math.sqrt(nx * nx + ny * ny + nz * nz);
      const normal: Vec3Tuple =
        nLen > 1e-5 ? [nx / nLen, ny / nLen, nz / nLen] : [-dx, -dy, -dz];

      return {
        kind: 'chest_clay',
        point: [hx, hy, hz],
        normal,
        distance: hi,
        stratumId: 'preservation_clay',
        chestId: hitChest.id,
      };
    }

    // 2. Check Smooth Voxel scalar density field
    if (world.sampleDensity(px, py, pz) >= ISO_LEVEL) {
      let lo = prevT;
      let hi = curT;
      for (let b = 0; b < 4; b++) {
        const mid = (lo + hi) * 0.5;
        const mx = ox + dx * mid;
        const my = oy + dy * mid;
        const mz = oz + dz * mid;
        if (world.sampleDensity(mx, my, mz) >= ISO_LEVEL) {
          hi = mid;
        } else {
          lo = mid;
        }
      }

      const hx = ox + dx * hi;
      const hy = oy + dy * hi;
      const hz = oz + dz * hi;
      const stratumId = world.getStratumAt(hx, hy, hz);
      const normal = world.computeNormal(hx, hy, hz);

      if (stratumId === 'preservation_clay') {
        const nearest = findNearestUnextractedChest(chests, hx, hy, hz, clayRadius + 1.0);
        if (nearest) {
          return {
            kind: 'chest_clay',
            point: [hx, hy, hz],
            normal,
            distance: hi,
            stratumId: 'preservation_clay',
            chestId: nearest.id,
          };
        }
      }

      if (stratumId === 'bedrock') {
        return {
          kind: 'bedrock',
          point: [hx, hy, hz],
          normal,
          distance: hi,
          stratumId: 'bedrock',
        };
      }

      if (stratumId !== 'air') {
        return {
          kind: 'terrain',
          point: [hx, hy, hz],
          normal,
          distance: hi,
          stratumId,
        };
      }
    }

    prevT = curT;
    if (curT >= maxDist) break;
  }

  return null;
}

/**
 * Rolls random Ancient Gold Coin & Ancient Shard micro-drops on a completed carve (spec.md §3.1).
 * Coin: 18% × fortune -> +8..+45 RF.
 * Shard: 7% × fortune -> +25..+90 RF and 20% chance for +2 KP.
 */
export function rollLuckyMicroDrop(
  stratumId: StratumId,
  chapterId: ChapterId,
  fortune: number,
  rng: Rng,
): LuckyDropResult {
  const stratumScale = STRATA[stratumId].rfDropScale;
  const chapterScale = getChapter(chapterId).dropRfMultiplier;
  const combinedScale = Math.min(1, stratumScale * (0.65 + (chapterScale - 1) * 0.45));

  const coinDef = LUCKY_DROPS.ancient_coin;
  const shardDef = LUCKY_DROPS.ancient_shard;

  let coinRf = 0;
  let shardRf = 0;
  let shardKp = 0;

  if (rng() < Math.min(1, coinDef.baseChance * fortune)) {
    const span = coinDef.rfMax - coinDef.rfMin;
    const raw = coinDef.rfMin + Math.round(span * Math.min(1, combinedScale * (0.4 + rng() * 0.65)));
    coinRf = Math.max(coinDef.rfMin, Math.min(coinDef.rfMax, raw));
  }

  if (rng() < Math.min(1, shardDef.baseChance * fortune)) {
    const span = shardDef.rfMax - shardDef.rfMin;
    const raw = shardDef.rfMin + Math.round(span * Math.min(1, combinedScale * (0.4 + rng() * 0.65)));
    shardRf = Math.max(shardDef.rfMin, Math.min(shardDef.rfMax, raw));
    if (rng() < shardDef.kpChance) {
      shardKp = shardDef.kpAmount;
    }
  }

  return { coinRf, shardRf, shardKp };
}

/**
 * Advances progressive digging state by dt while holding left click with Pickaxe equipped.
 * Does NOT mutate caller's immutable Zustand EquipmentState; returns newDurability & wearApplied.
 */
export function tickMining(params: {
  dt: number;
  isHoldingDig: boolean;
  origin: readonly [number, number, number];
  direction: readonly [number, number, number];
  world: VoxelWorld;
  chests: BuriedChest[];
  illuminators: ReadonlyArray<{ position: Vec3Tuple; lightLevel?: number }>;
  equipment: EquipmentState;
  chapterId: ChapterId;
  accumulator: DigAccumulator;
  rng: Rng;
}): MiningTickResult {
  const {
    dt,
    isHoldingDig,
    origin,
    direction,
    world,
    chests,
    illuminators,
    equipment,
    chapterId,
    accumulator,
    rng,
  } = params;

  const safeDt = dt > 0 ? dt : 0;
  accumulator.swingCooldown = Math.max(0, accumulator.swingCooldown - safeDt);

  const hit = raycastWorld(world, chests, origin, direction);
  const currentDur = Math.max(0, equipment.pickaxeDurability);

  const currentProgress =
    accumulator.requiredHardness > 0
      ? Math.max(0, Math.min(1, accumulator.accumulatedDamage / accumulator.requiredHardness))
      : 0;

  if (!isHoldingDig) {
    if (
      accumulator.targetPos &&
      (!hit || dist3(hit.point, accumulator.targetPos) > TARGET_RESET_DIST)
    ) {
      accumulator.targetPos = null;
      accumulator.stratumId = null;
      accumulator.accumulatedDamage = 0;
      accumulator.requiredHardness = 0;
    }
    return {
      status: 'idle',
      hit,
      digProgress:
        accumulator.requiredHardness > 0
          ? Math.max(0, Math.min(1, accumulator.accumulatedDamage / accumulator.requiredHardness))
          : 0,
      wearApplied: 0,
      newDurability: currentDur,
      drops: null,
      chestResult: null,
      affectedChunks: [],
      worldOp: null,
    };
  }

  if (currentDur <= 0) {
    return {
      status: 'broken_pickaxe',
      hit,
      digProgress: currentProgress,
      wearApplied: 0,
      newDurability: 0,
      drops: null,
      chestResult: null,
      affectedChunks: [],
      worldOp: null,
    };
  }

  if (accumulator.swingCooldown > 1e-9) {
    return {
      status: 'cooldown',
      hit,
      digProgress: currentProgress,
      wearApplied: 0,
      newDurability: currentDur,
      drops: null,
      chestResult: null,
      affectedChunks: [],
      worldOp: null,
    };
  }

  if (!hit) {
    accumulator.targetPos = null;
    accumulator.stratumId = null;
    accumulator.accumulatedDamage = 0;
    accumulator.requiredHardness = 0;
    return {
      status: 'no_target',
      hit: null,
      digProgress: 0,
      wearApplied: 0,
      newDurability: currentDur,
      drops: null,
      chestResult: null,
      affectedChunks: [],
      worldOp: null,
    };
  }

  const pickaxe = getPickaxeTier(equipment.pickaxeLevel);
  accumulator.swingCooldown = 1 / pickaxe.swingSpeed;

  // Branch A: Unbreakable Bedrock
  if (hit.kind === 'bedrock') {
    accumulator.targetPos = null;
    accumulator.stratumId = null;
    accumulator.accumulatedDamage = 0;
    accumulator.requiredHardness = 0;
    return {
      status: 'bedrock_unbreakable',
      hit,
      digProgress: 0,
      wearApplied: 0,
      newDurability: currentDur,
      drops: null,
      chestResult: null,
      affectedChunks: [],
      worldOp: null,
    };
  }

  // Branch B: Chest Preservation Clay (Buffer Warning -> Integrity Damage)
  if (hit.kind === 'chest_clay') {
    accumulator.targetPos = null;
    accumulator.stratumId = null;
    accumulator.accumulatedDamage = 0;
    accumulator.requiredHardness = 0;

    const chest = chests.find((c) => c.id === hit.chestId);
    if (!chest) {
      return {
        status: 'no_target',
        hit,
        digProgress: 0,
        wearApplied: 0,
        newDurability: currentDur,
        drops: null,
        chestResult: null,
        affectedChunks: [],
        worldOp: null,
      };
    }

    const wear = calcWearPerSwing(
      pickaxe.level,
      STRATA.preservation_clay.recLv,
      pickaxe.fortune,
    );
    const newDurability = Math.max(0, currentDur - wear);
    const chestResult = applyPickaxeHitToChest(chest);

    return {
      status:
        chestResult.event === 'buffer_triggered' ? 'chest_buffer_triggered' : 'chest_damaged',
      hit,
      digProgress: 0,
      wearApplied: wear,
      newDurability,
      drops: null,
      chestResult,
      affectedChunks: [],
      worldOp: {
        type: 'chest_damage',
        chestId: chest.id,
        source: 'pickaxe',
      },
    };
  }

  // Branch C: Diggable Terrain Stratum
  const stratum = STRATA[hit.stratumId];
  if (
    !accumulator.targetPos ||
    accumulator.stratumId !== hit.stratumId ||
    dist3(hit.point, accumulator.targetPos) > TARGET_RESET_DIST
  ) {
    accumulator.targetPos = [hit.point[0], hit.point[1], hit.point[2]];
    accumulator.stratumId = hit.stratumId;
    accumulator.accumulatedDamage = 0;
    accumulator.requiredHardness = stratum.hardness;
  }

  const wear = calcWearPerSwing(pickaxe.level, stratum.recLv, pickaxe.fortune);
  const newDurability = Math.max(0, currentDur - wear);
  const damage = calcDamagePerSwing(pickaxe.power, pickaxe.level, stratum.recLv);
  accumulator.accumulatedDamage += damage;

  if (accumulator.accumulatedDamage < accumulator.requiredHardness - 1e-9) {
    return {
      status: 'swing_hit',
      hit,
      digProgress: Math.max(
        0,
        Math.min(1, accumulator.accumulatedDamage / accumulator.requiredHardness),
      ),
      wearApplied: wear,
      newDurability,
      drops: null,
      chestResult: null,
      affectedChunks: [],
      worldOp: null,
    };
  }

  // Breakthrough: carve pocket, update local light, roll lucky micro-drops
  accumulator.targetPos = null;
  accumulator.stratumId = null;
  accumulator.accumulatedDamage = 0;
  accumulator.requiredHardness = 0;

  const [hx, hy, hz] = hit.point;
  const carveRes = world.carveSphere(hx, hy, hz, CARVE_RADIUS_PICKAXE, stratum.recLv, {
    excludeClay: true,
  });
  const lightChunks = recomputeLightAround(world, hx, hy, hz, CARVE_RADIUS_PICKAXE, illuminators);

  const mergedChunks = new Set<number>(carveRes.affectedChunks);
  for (let i = 0; i < lightChunks.length; i++) {
    mergedChunks.add(lightChunks[i]);
  }

  const drops = rollLuckyMicroDrop(hit.stratumId, chapterId, pickaxe.fortune, rng);

  return {
    status: 'carved',
    hit,
    digProgress: 1,
    wearApplied: wear,
    newDurability,
    drops,
    chestResult: null,
    affectedChunks: Array.from(mergedChunks),
    worldOp: {
      type: 'carve',
      x: hx,
      y: hy,
      z: hz,
      radius: CARVE_RADIUS_PICKAXE,
      maxRecLv: stratum.recLv,
    },
  };
}

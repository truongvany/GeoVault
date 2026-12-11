/**
 * T1.3 — BFS Voxel Lightmap (Packed 1-byte Sunlight + Illuminator Torchlight).
 * Track A Pure TypeScript: ZERO Three.js, ZERO DOM, ZERO per-call queue allocations.
 */

import type { Vec3Tuple } from '../types/game';
import {
  inBounds,
  ISO_LEVEL,
  TOTAL_VOXELS,
  voxelIndex,
  VoxelWorld,
  WORLD_D,
  WORLD_H,
  WORLD_W,
  WORLD_WH,
} from './voxelWorld';

export const MAX_SUN_LIGHT = 15;
export const ILLUMINATOR_LIGHT = 14; // Decays -2/voxel -> 7 lit shells (0..6), exact 7m radius
export const LIGHT_DECAY_STEP = 2;

// Pre-allocated power-of-two ring buffer queue (262,144 slots = 1 MB, zero GC)
const QUEUE_CAPACITY = 262_144;
const QUEUE_MASK = QUEUE_CAPACITY - 1;
const BFS_QUEUE = new Int32Array(QUEUE_CAPACITY);

const NEIGHBOR_DX = [1, -1, 0, 0, 0, 0] as const;
const NEIGHBOR_DY = [0, 0, 1, -1, 0, 0] as const;
const NEIGHBOR_DZ = [0, 0, 0, 0, 1, -1] as const;

export function packLight(sun: number, torch: number): number {
  return ((sun & 0x0f) << 4) | (torch & 0x0f);
}

export function getSunLight(packed: number): number {
  return (packed >>> 4) & 0x0f;
}

export function getTorchLight(packed: number): number {
  return packed & 0x0f;
}

function packCoord(x: number, y: number, z: number): number {
  return x | (y << 6) | (z << 12);
}

function clampInt(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function runSunBfs(
  world: VoxelWorld,
  headStart: number,
  tailStart: number,
  markDirty: boolean,
  affected?: Set<number>,
): void {
  const density = world.density;
  const light = world.light;
  let head = headStart;
  let tail = tailStart;

  while (head !== tail) {
    const packed = BFS_QUEUE[head & QUEUE_MASK];
    head++;

    const x = packed & 63;
    const y = (packed >> 6) & 63;
    const z = packed >> 12;

    const idx = x + y * WORLD_W + z * WORLD_WH;
    const curSun = (light[idx] >>> 4) & 0x0f;
    const nextSun = curSun - LIGHT_DECAY_STEP;
    if (nextSun <= 0) continue;

    for (let d = 0; d < 6; d++) {
      const nx = x + NEIGHBOR_DX[d];
      const ny = y + NEIGHBOR_DY[d];
      const nz = z + NEIGHBOR_DZ[d];
      if (nx < 0 || nx >= WORLD_W || ny < 0 || ny >= WORLD_H || nz < 0 || nz >= WORLD_D) {
        continue;
      }

      const nIdx = nx + ny * WORLD_W + nz * WORLD_WH;
      if (density[nIdx] >= ISO_LEVEL) continue;

      const curVal = light[nIdx];
      if (((curVal >>> 4) & 0x0f) < nextSun) {
        light[nIdx] = (curVal & 0x0f) | (nextSun << 4);
        if (markDirty) {
          world.markVoxelDirty(nx, ny, nz, affected);
        }
        BFS_QUEUE[tail & QUEUE_MASK] = packCoord(nx, ny, nz);
        tail++;
      }
    }
  }
}

function runTorchBfs(
  world: VoxelWorld,
  headStart: number,
  tailStart: number,
  markDirty: boolean,
  affected?: Set<number>,
): void {
  const density = world.density;
  const light = world.light;
  let head = headStart;
  let tail = tailStart;

  while (head !== tail) {
    const packed = BFS_QUEUE[head & QUEUE_MASK];
    head++;

    const x = packed & 63;
    const y = (packed >> 6) & 63;
    const z = packed >> 12;

    const idx = x + y * WORLD_W + z * WORLD_WH;
    const curTorch = light[idx] & 0x0f;
    const nextTorch = curTorch - LIGHT_DECAY_STEP;
    if (nextTorch <= 0) continue;

    for (let d = 0; d < 6; d++) {
      const nx = x + NEIGHBOR_DX[d];
      const ny = y + NEIGHBOR_DY[d];
      const nz = z + NEIGHBOR_DZ[d];
      if (nx < 0 || nx >= WORLD_W || ny < 0 || ny >= WORLD_H || nz < 0 || nz >= WORLD_D) {
        continue;
      }

      const nIdx = nx + ny * WORLD_W + nz * WORLD_WH;
      if (density[nIdx] >= ISO_LEVEL) continue;

      const curVal = light[nIdx];
      if ((curVal & 0x0f) < nextTorch) {
        light[nIdx] = (curVal & 0xf0) | nextTorch;
        if (markDirty) {
          world.markVoxelDirty(nx, ny, nz, affected);
        }
        BFS_QUEUE[tail & QUEUE_MASK] = packCoord(nx, ny, nz);
        tail++;
      }
    }
  }
}

/**
 * Computes full sky-column sunlight (level 15) + cave-mouth BFS spread (-2 per voxel).
 * Preserves existing torchlight nibble.
 */
export function computeInitialSunlight(world: VoxelWorld): void {
  const density = world.density;
  const light = world.light;

  for (let i = 0; i < TOTAL_VOXELS; i++) {
    light[i] &= 0x0f;
  }

  // Pass 1: Direct sky columns from top (y = WORLD_H - 1) down to first solid voxel
  for (let z = 0; z < WORLD_D; z++) {
    const zOff = z * WORLD_WH;
    for (let x = 0; x < WORLD_W; x++) {
      for (let y = WORLD_H - 1; y >= 0; y--) {
        const idx = x + y * WORLD_W + zOff;
        if (density[idx] >= ISO_LEVEL) break;
        light[idx] = (light[idx] & 0x0f) | (MAX_SUN_LIGHT << 4);
      }
    }
  }

  // Pass 2: Enqueue only sky-lit boundary voxels adjacent to unlit air (cave mouths/overhangs)
  let tail = 0;
  for (let z = 0; z < WORLD_D; z++) {
    const zOff = z * WORLD_WH;
    for (let y = 0; y < WORLD_H; y++) {
      const yzOff = y * WORLD_W + zOff;
      for (let x = 0; x < WORLD_W; x++) {
        const idx = x + yzOff;
        if (((light[idx] >>> 4) & 0x0f) !== MAX_SUN_LIGHT) continue;

        let bordersUnlitAir = false;
        for (let d = 0; d < 6; d++) {
          const nx = x + NEIGHBOR_DX[d];
          const ny = y + NEIGHBOR_DY[d];
          const nz = z + NEIGHBOR_DZ[d];
          if (nx < 0 || nx >= WORLD_W || ny < 0 || ny >= WORLD_H || nz < 0 || nz >= WORLD_D) {
            continue;
          }
          const nIdx = nx + ny * WORLD_W + nz * WORLD_WH;
          if (density[nIdx] < ISO_LEVEL && ((light[nIdx] >>> 4) & 0x0f) < MAX_SUN_LIGHT - LIGHT_DECAY_STEP) {
            bordersUnlitAir = true;
            break;
          }
        }

        if (bordersUnlitAir) {
          BFS_QUEUE[tail & QUEUE_MASK] = packCoord(x, y, z);
          tail++;
        }
      }
    }
  }

  runSunBfs(world, 0, tail, false);
}

/**
 * Adds a Cave Illuminator light source (default intensity 14 -> 7m radius) via 6-neighbor BFS.
 * Marks all affected chunks dirty and returns affected chunk keys.
 */
export function addLightSource(
  world: VoxelWorld,
  wx: number,
  wy: number,
  wz: number,
  intensity = ILLUMINATOR_LIGHT,
): number[] {
  const clampedIntensity = clampInt(Math.round(intensity), 0, 15);
  if (clampedIntensity <= 0) return [];

  let ix = clampInt(Math.round(wx), 0, WORLD_W - 1);
  let iy = clampInt(Math.round(wy), 0, WORLD_H - 1);
  let iz = clampInt(Math.round(wz), 0, WORLD_D - 1);

  // If the placement point landed inside solid rock, nudge to an adjacent air voxel
  if (world.density[voxelIndex(ix, iy, iz)] >= ISO_LEVEL) {
    for (let d = 0; d < 6; d++) {
      const nx = ix + NEIGHBOR_DX[d];
      const ny = iy + NEIGHBOR_DY[d];
      const nz = iz + NEIGHBOR_DZ[d];
      if (inBounds(nx, ny, nz) && world.density[voxelIndex(nx, ny, nz)] < ISO_LEVEL) {
        ix = nx;
        iy = ny;
        iz = nz;
        break;
      }
    }
  }

  const affected = new Set<number>();
  const startIdx = voxelIndex(ix, iy, iz);
  const curVal = world.light[startIdx];
  const curTorch = curVal & 0x0f;

  if (clampedIntensity > curTorch) {
    world.light[startIdx] = (curVal & 0xf0) | clampedIntensity;
    world.markVoxelDirty(ix, iy, iz, affected);
  }

  BFS_QUEUE[0] = packCoord(ix, iy, iz);
  runTorchBfs(world, 0, 1, true, affected);
  return Array.from(affected);
}

/**
 * Fast local incremental BFS (< 1.5ms) invoked after carveSphere opens new air cells.
 * Because carving only opens air, light strictly expands (zero dark-BFS pass needed).
 */
export function recomputeLightAround(
  world: VoxelWorld,
  cx: number,
  cy: number,
  cz: number,
  radius: number,
  illuminators?: ReadonlyArray<{ position: Vec3Tuple; lightLevel?: number }>,
): number[] {
  const pad = Math.ceil(radius) + 2;
  const minX = clampInt(Math.floor(cx - pad), 0, WORLD_W - 1);
  const maxX = clampInt(Math.ceil(cx + pad), 0, WORLD_W - 1);
  const minY = clampInt(Math.floor(cy - pad), 0, WORLD_H - 1);
  const maxY = clampInt(Math.ceil(cy + pad), 0, WORLD_H - 1);
  const minZ = clampInt(Math.floor(cz - pad), 0, WORLD_D - 1);
  const maxZ = clampInt(Math.ceil(cz + pad), 0, WORLD_D - 1);

  const density = world.density;
  const light = world.light;
  const affected = new Set<number>();

  // 1. Seed sunlight from newly opened vertical sky columns & lit perimeter neighbors
  let sunTail = 0;

  for (let z = minZ; z <= maxZ; z++) {
    const zOff = z * WORLD_WH;
    for (let x = minX; x <= maxX; x++) {
      // Check if column from top down to maxY is unobstructed air
      let skyOpen = true;
      for (let y = WORLD_H - 1; y > maxY; y--) {
        if (density[x + y * WORLD_W + zOff] >= ISO_LEVEL) {
          skyOpen = false;
          break;
        }
      }

      if (skyOpen) {
        for (let y = maxY; y >= 0; y--) {
          const idx = x + y * WORLD_W + zOff;
          if (density[idx] >= ISO_LEVEL) break;
          if (((light[idx] >>> 4) & 0x0f) < MAX_SUN_LIGHT) {
            light[idx] = (light[idx] & 0x0f) | (MAX_SUN_LIGHT << 4);
            world.markVoxelDirty(x, y, z, affected);
            BFS_QUEUE[sunTail & QUEUE_MASK] = packCoord(x, y, z);
            sunTail++;
          }
        }
      }
    }
  }

  for (let z = minZ; z <= maxZ; z++) {
    const zOff = z * WORLD_WH;
    for (let y = minY; y <= maxY; y++) {
      const yzOff = y * WORLD_W + zOff;
      for (let x = minX; x <= maxX; x++) {
        const idx = x + yzOff;
        if (density[idx] >= ISO_LEVEL) continue;

        let bestSun = (light[idx] >>> 4) & 0x0f;
        let improved = false;

        for (let d = 0; d < 6; d++) {
          const nx = x + NEIGHBOR_DX[d];
          const ny = y + NEIGHBOR_DY[d];
          const nz = z + NEIGHBOR_DZ[d];
          if (nx < 0 || nx >= WORLD_W || ny < 0 || ny >= WORLD_H || nz < 0 || nz >= WORLD_D) {
            continue;
          }
          const nIdx = nx + ny * WORLD_W + nz * WORLD_WH;
          const candSun = ((light[nIdx] >>> 4) & 0x0f) - LIGHT_DECAY_STEP;
          if (candSun > bestSun) {
            bestSun = candSun;
            improved = true;
          }
        }

        if (improved) {
          light[idx] = (light[idx] & 0x0f) | (bestSun << 4);
          world.markVoxelDirty(x, y, z, affected);
          BFS_QUEUE[sunTail & QUEUE_MASK] = packCoord(x, y, z);
          sunTail++;
        }
      }
    }
  }

  if (sunTail > 0) {
    runSunBfs(world, 0, sunTail, true, affected);
  }

  // 2. Seed torchlight from lit perimeter neighbors + nearby illuminators
  let torchTail = 0;

  if (illuminators && illuminators.length > 0) {
    const reachSq = (radius + 8) * (radius + 8);
    for (let i = 0; i < illuminators.length; i++) {
      const item = illuminators[i];
      const [ixF, iyF, izF] = item.position;
      const dx = ixF - cx;
      const dy = iyF - cy;
      const dz = izF - cz;
      if (dx * dx + dy * dy + dz * dz > reachSq) continue;

      const ix = clampInt(Math.round(ixF), 0, WORLD_W - 1);
      const iy = clampInt(Math.round(iyF), 0, WORLD_H - 1);
      const iz = clampInt(Math.round(izF), 0, WORLD_D - 1);
      const lvl = clampInt(Math.round(item.lightLevel ?? ILLUMINATOR_LIGHT), 0, 15);
      const idx = voxelIndex(ix, iy, iz);
      if ((light[idx] & 0x0f) < lvl) {
        light[idx] = (light[idx] & 0xf0) | lvl;
        world.markVoxelDirty(ix, iy, iz, affected);
      }
      BFS_QUEUE[torchTail & QUEUE_MASK] = packCoord(ix, iy, iz);
      torchTail++;
    }
  }

  for (let z = minZ; z <= maxZ; z++) {
    const zOff = z * WORLD_WH;
    for (let y = minY; y <= maxY; y++) {
      const yzOff = y * WORLD_W + zOff;
      for (let x = minX; x <= maxX; x++) {
        const idx = x + yzOff;
        if (density[idx] >= ISO_LEVEL) continue;

        let bestTorch = light[idx] & 0x0f;
        let improved = false;

        for (let d = 0; d < 6; d++) {
          const nx = x + NEIGHBOR_DX[d];
          const ny = y + NEIGHBOR_DY[d];
          const nz = z + NEIGHBOR_DZ[d];
          if (nx < 0 || nx >= WORLD_W || ny < 0 || ny >= WORLD_H || nz < 0 || nz >= WORLD_D) {
            continue;
          }
          const nIdx = nx + ny * WORLD_W + nz * WORLD_WH;
          const candTorch = (light[nIdx] & 0x0f) - LIGHT_DECAY_STEP;
          if (candTorch > bestTorch) {
            bestTorch = candTorch;
            improved = true;
          }
        }

        if (improved) {
          light[idx] = (light[idx] & 0xf0) | bestTorch;
          world.markVoxelDirty(x, y, z, affected);
          BFS_QUEUE[torchTail & QUEUE_MASK] = packCoord(x, y, z);
          torchTail++;
        }
      }
    }
  }

  if (torchTail > 0) {
    runTorchBfs(world, 0, torchTail, true, affected);
  }

  return Array.from(affected);
}

/**
 * Full torch channel rebuild from a list of illuminators (Co-op resync / removal).
 */
export function recomputeAllTorchLight(
  world: VoxelWorld,
  illuminators: ReadonlyArray<{ position: Vec3Tuple; lightLevel?: number }>,
): void {
  const light = world.light;
  for (let i = 0; i < TOTAL_VOXELS; i++) {
    light[i] &= 0xf0;
  }

  let tail = 0;
  for (let i = 0; i < illuminators.length; i++) {
    const item = illuminators[i];
    const [wx, wy, wz] = item.position;
    let ix = clampInt(Math.round(wx), 0, WORLD_W - 1);
    let iy = clampInt(Math.round(wy), 0, WORLD_H - 1);
    let iz = clampInt(Math.round(wz), 0, WORLD_D - 1);

    if (world.density[voxelIndex(ix, iy, iz)] >= ISO_LEVEL) {
      for (let d = 0; d < 6; d++) {
        const nx = ix + NEIGHBOR_DX[d];
        const ny = iy + NEIGHBOR_DY[d];
        const nz = iz + NEIGHBOR_DZ[d];
        if (inBounds(nx, ny, nz) && world.density[voxelIndex(nx, ny, nz)] < ISO_LEVEL) {
          ix = nx;
          iy = ny;
          iz = nz;
          break;
        }
      }
    }

    const lvl = clampInt(Math.round(item.lightLevel ?? ILLUMINATOR_LIGHT), 0, 15);
    const idx = voxelIndex(ix, iy, iz);
    if ((light[idx] & 0x0f) < lvl) {
      light[idx] = (light[idx] & 0xf0) | lvl;
    }
    BFS_QUEUE[tail & QUEUE_MASK] = packCoord(ix, iy, iz);
    tail++;
  }

  if (tail > 0) {
    runTorchBfs(world, 0, tail, false);
  }
  world.markAllChunksDirty();
}

/**
 * Samples normalized [sun01, torch01] in [0..1] slightly offset along the outward surface normal
 * (+0.6m into air) so Marching Cubes iso-surface vertices never self-shadow against solid voxels.
 */
export function sampleLightAt(
  world: VoxelWorld,
  wx: number,
  wy: number,
  wz: number,
  nx: number,
  ny: number,
  nz: number,
): [number, number] {
  let sx = wx + nx * 0.6;
  let sy = wy + ny * 0.6;
  let sz = wz + nz * 0.6;

  if (sx < 0) sx = 0;
  else if (sx > WORLD_W - 1.001) sx = WORLD_W - 1.001;
  if (sy < 0) sy = 0;
  else if (sy > WORLD_H - 1.001) sy = WORLD_H - 1.001;
  if (sz < 0) sz = 0;
  else if (sz > WORLD_D - 1.001) sz = WORLD_D - 1.001;

  const x0 = Math.floor(sx);
  const y0 = Math.floor(sy);
  const z0 = Math.floor(sz);
  const fx = sx - x0;
  const fy = sy - y0;
  const fz = sz - z0;

  const density = world.density;
  const light = world.light;

  let airWeightSum = 0;
  let airSunSum = 0;
  let airTorchSum = 0;

  let allSunSum = 0;
  let allTorchSum = 0;

  for (let dz = 0; dz <= 1; dz++) {
    const wzF = dz === 0 ? 1 - fz : fz;
    const zOff = (z0 + dz) * WORLD_WH;
    for (let dy = 0; dy <= 1; dy++) {
      const wyzF = wzF * (dy === 0 ? 1 - fy : fy);
      const yzOff = (y0 + dy) * WORLD_W + zOff;
      for (let dx = 0; dx <= 1; dx++) {
        const w = wyzF * (dx === 0 ? 1 - fx : fx);
        const idx = x0 + dx + yzOff;
        const packed = light[idx];
        const s = (packed >>> 4) & 0x0f;
        const t = packed & 0x0f;

        allSunSum += s * w;
        allTorchSum += t * w;

        if (density[idx] < ISO_LEVEL) {
          airWeightSum += w;
          airSunSum += s * w;
          airTorchSum += t * w;
        }
      }
    }
  }

  if (airWeightSum > 1e-4) {
    const inv = 1 / (airWeightSum * MAX_SUN_LIGHT);
    const sun01 = airSunSum * inv;
    const torch01 = airTorchSum * inv;
    return [sun01 > 1 ? 1 : sun01, torch01 > 1 ? 1 : torch01];
  }

  const invAll = 1 / MAX_SUN_LIGHT;
  const sun01 = allSunSum * invAll;
  const torch01 = allTorchSum * invAll;
  return [sun01 > 1 ? 1 : sun01, torch01 > 1 ? 1 : torch01];
}

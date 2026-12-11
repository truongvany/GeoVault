/**
 * T1.2 — Smooth Voxel Storage & Carving (64×48×64, 48 Chunks of 16³).
 * Track A Pure TypeScript: ZERO Three.js, ZERO DOM.
 */

import {
  getStratumByNumericId,
  NUMERIC_ID_TO_STRATUM,
  STRATUM_NUMERIC_ID,
} from '../data/strata';
import type { ChapterId, StratumId, Vec3Tuple } from '../types/game';

export const WORLD_W = 64;
export const WORLD_H = 48;
export const WORLD_D = 64;
export const WORLD_WH = WORLD_W * WORLD_H; // 3072
export const TOTAL_VOXELS = WORLD_W * WORLD_H * WORLD_D; // 196608

export const CHUNK_SIZE = 16;
export const CHUNKS_X = WORLD_W / CHUNK_SIZE; // 4
export const CHUNKS_Y = WORLD_H / CHUNK_SIZE; // 3
export const CHUNKS_Z = WORLD_D / CHUNK_SIZE; // 4
export const CHUNKS_XY = CHUNKS_X * CHUNKS_Y; // 12
export const TOTAL_CHUNKS = CHUNKS_X * CHUNKS_Y * CHUNKS_Z; // 48

export const ISO_LEVEL = 0.5;

export interface CarveOptions {
  /** Default true: pickaxe/bomb carving never deletes preservation_clay voxels. */
  excludeClay?: boolean;
}

export interface CarveResult {
  modifiedVoxels: number;
  affectedChunks: number[];
  bounds: {
    minX: number;
    minY: number;
    minZ: number;
    maxX: number;
    maxY: number;
    maxZ: number;
  };
}

export function voxelIndex(x: number, y: number, z: number): number {
  return x + y * WORLD_W + z * WORLD_WH;
}

export function inBounds(x: number, y: number, z: number): boolean {
  return x >= 0 && x < WORLD_W && y >= 0 && y < WORLD_H && z >= 0 && z < WORLD_D;
}

export function chunkKey(cx: number, cy: number, cz: number): number {
  return cx + cy * CHUNKS_X + cz * CHUNKS_XY;
}

export function unpackChunkKey(key: number): [number, number, number] {
  const cz = Math.floor(key / CHUNKS_XY);
  const rem = key - cz * CHUNKS_XY;
  const cy = Math.floor(rem / CHUNKS_X);
  const cx = rem - cy * CHUNKS_X;
  return [cx, cy, cz];
}

function clampInt(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export class VoxelWorld {
  readonly width = WORLD_W;
  readonly height = WORLD_H;
  readonly depth = WORLD_D;

  readonly density: Float32Array;
  readonly material: Uint8Array;
  readonly light: Uint8Array;
  readonly dirtyChunks: Set<number>;

  chapterId: ChapterId;
  siteSeed: number;
  surfaceY: number;

  constructor(chapterId: ChapterId = 'dong_son', siteSeed = 1001, surfaceY = 43) {
    this.density = new Float32Array(TOTAL_VOXELS);
    this.material = new Uint8Array(TOTAL_VOXELS);
    this.light = new Uint8Array(TOTAL_VOXELS);
    this.dirtyChunks = new Set<number>();
    this.chapterId = chapterId;
    this.siteSeed = siteSeed;
    this.surfaceY = surfaceY;
  }

  reset(chapterId: ChapterId, siteSeed: number, surfaceY = 43): void {
    this.density.fill(0);
    this.material.fill(STRATUM_NUMERIC_ID.air);
    this.light.fill(0);
    this.dirtyChunks.clear();
    this.chapterId = chapterId;
    this.siteSeed = siteSeed;
    this.surfaceY = surfaceY;
  }

  setVoxel(
    x: number,
    y: number,
    z: number,
    density: number,
    stratum: StratumId,
    markDirty = false,
  ): void {
    if (!inBounds(x, y, z)) return;
    const idx = voxelIndex(x, y, z);
    const clampedDensity = density < 0 ? 0 : density > 1 ? 1 : density;
    this.density[idx] = clampedDensity;
    this.material[idx] =
      clampedDensity < ISO_LEVEL ? STRATUM_NUMERIC_ID.air : STRATUM_NUMERIC_ID[stratum];
    if (markDirty) {
      this.markVoxelDirty(x, y, z);
    }
  }

  getDensityClamped(ix: number, iy: number, iz: number): number {
    const cx = clampInt(ix, 0, WORLD_W - 1);
    const cy = clampInt(iy, 0, WORLD_H - 1);
    const cz = clampInt(iz, 0, WORLD_D - 1);
    return this.density[cx + cy * WORLD_W + cz * WORLD_WH];
  }

  getMaterialClamped(ix: number, iy: number, iz: number): number {
    const cx = clampInt(ix, 0, WORLD_W - 1);
    const cy = clampInt(iy, 0, WORLD_H - 1);
    const cz = clampInt(iz, 0, WORLD_D - 1);
    return this.material[cx + cy * WORLD_W + cz * WORLD_WH];
  }

  /**
   * Trilinearly interpolated density at continuous world coordinates for physics & raymarch.
   */
  sampleDensity(x: number, y: number, z: number): number {
    if (y >= WORLD_H - 1) return 0.0;
    if (y <= 0) return 1.0;
    if (x < 0 || x >= WORLD_W - 1 || z < 0 || z >= WORLD_D - 1) {
      return y >= this.surfaceY ? 0.0 : 1.0;
    }

    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const z0 = Math.floor(z);
    const fx = x - x0;
    const fy = y - y0;
    const fz = z - z0;

    const d = this.density;
    const row00 = x0 + y0 * WORLD_W + z0 * WORLD_WH;
    const c000 = d[row00];
    const c100 = d[row00 + 1];
    const c010 = d[row00 + WORLD_W];
    const c110 = d[row00 + WORLD_W + 1];

    const row01 = row00 + WORLD_WH;
    const c001 = d[row01];
    const c101 = d[row01 + 1];
    const c011 = d[row01 + WORLD_W];
    const c111 = d[row01 + WORLD_W + 1];

    const c00 = c000 + (c100 - c000) * fx;
    const c10 = c010 + (c110 - c010) * fx;
    const c01 = c001 + (c101 - c001) * fx;
    const c11 = c011 + (c111 - c011) * fx;

    const c0 = c00 + (c10 - c00) * fy;
    const c1 = c01 + (c11 - c01) * fy;
    return c0 + (c1 - c0) * fz;
  }

  /**
   * Outward unit normal pointing from solid (1.0) toward air (0.0) via central differences.
   */
  computeNormal(x: number, y: number, z: number, eps = 0.5): Vec3Tuple {
    const nx = this.sampleDensity(x - eps, y, z) - this.sampleDensity(x + eps, y, z);
    const ny = this.sampleDensity(x, y - eps, z) - this.sampleDensity(x, y + eps, z);
    const nz = this.sampleDensity(x, y, z - eps) - this.sampleDensity(x, y, z + eps);

    const len = Math.sqrt(nx * nx + ny * ny + nz * nz);
    if (len < 1e-6) {
      return [0, 1, 0];
    }
    const inv = 1 / len;
    return [nx * inv, ny * inv, nz * inv];
  }

  /**
   * Returns StratumId at continuous world position ('air' if empty).
   * On iso-surface boundaries (density near 0.5), resolves the dominant solid corner.
   */
  getStratumAt(x: number, y: number, z: number): StratumId {
    if (y >= WORLD_H) return 'air';
    if (y < 0) return 'bedrock';

    const ix = clampInt(Math.round(x), 0, WORLD_W - 1);
    const iy = clampInt(Math.round(y), 0, WORLD_H - 1);
    const iz = clampInt(Math.round(z), 0, WORLD_D - 1);
    const idx = voxelIndex(ix, iy, iz);
    const mat = this.material[idx];

    if (this.density[idx] >= ISO_LEVEL && mat !== STRATUM_NUMERIC_ID.air) {
      return NUMERIC_ID_TO_STRATUM[mat] ?? 'air';
    }

    // If queried right on an iso-surface hit point, inspect surrounding 8 corners
    if (this.sampleDensity(x, y, z) >= ISO_LEVEL - 0.05) {
      const x0 = clampInt(Math.floor(x), 0, WORLD_W - 2);
      const y0 = clampInt(Math.floor(y), 0, WORLD_H - 2);
      const z0 = clampInt(Math.floor(z), 0, WORLD_D - 2);

      let bestDensity = -1;
      let bestMat = STRATUM_NUMERIC_ID.air;

      for (let dz = 0; dz <= 1; dz++) {
        for (let dy = 0; dy <= 1; dy++) {
          for (let dx = 0; dx <= 1; dx++) {
            const cIdx = voxelIndex(x0 + dx, y0 + dy, z0 + dz);
            const cd = this.density[cIdx];
            const cm = this.material[cIdx];
            if (cd >= ISO_LEVEL && cm !== STRATUM_NUMERIC_ID.air && cd > bestDensity) {
              bestDensity = cd;
              bestMat = cm;
            }
          }
        }
      }

      if (bestMat !== STRATUM_NUMERIC_ID.air) {
        return NUMERIC_ID_TO_STRATUM[bestMat] ?? 'air';
      }
    }

    return 'air';
  }

  /**
   * Marks owning chunk AND neighbor chunks dirty when voxel lies within 1..2 cells
   * of a 16-voxel chunk boundary (guarantees zero Marching Cubes seams & smooth normals).
   */
  markVoxelDirty(wx: number, wy: number, wz: number, outAffected?: Set<number>): void {
    const cx = wx >> 4;
    const cy = wy >> 4;
    const cz = wz >> 4;
    const lx = wx & 15;
    const ly = wy & 15;
    const lz = wz & 15;

    const minDx = lx <= 1 && cx > 0 ? -1 : 0;
    const maxDx = lx >= 14 && cx < CHUNKS_X - 1 ? 1 : 0;
    const minDy = ly <= 1 && cy > 0 ? -1 : 0;
    const maxDy = ly >= 14 && cy < CHUNKS_Y - 1 ? 1 : 0;
    const minDz = lz <= 1 && cz > 0 ? -1 : 0;
    const maxDz = lz >= 14 && cz < CHUNKS_Z - 1 ? 1 : 0;

    for (let dz = minDz; dz <= maxDz; dz++) {
      for (let dy = minDy; dy <= maxDy; dy++) {
        for (let dx = minDx; dx <= maxDx; dx++) {
          const key = chunkKey(cx + dx, cy + dy, cz + dz);
          this.dirtyChunks.add(key);
          if (outAffected) {
            outAffected.add(key);
          }
        }
      }
    }
  }

  markAllChunksDirty(): void {
    for (let k = 0; k < TOTAL_CHUNKS; k++) {
      this.dirtyChunks.add(k);
    }
  }

  /**
   * Smooth spherical carve using commutative Math.min falloff (M5 Co-op convergent).
   * Protects bedrock unconditionally, protects preservation_clay when excludeClay !== false,
   * and enforces recLv <= maxRecLv.
   */
  carveSphere(
    cx: number,
    cy: number,
    cz: number,
    radius: number,
    maxRecLv: number,
    options?: CarveOptions,
  ): CarveResult {
    const excludeClay = options?.excludeClay !== false;
    const outerRadius = radius + 1.0;

    const minX = clampInt(Math.floor(cx - outerRadius), 1, WORLD_W - 2);
    const maxX = clampInt(Math.ceil(cx + outerRadius), 1, WORLD_W - 2);
    const minY = clampInt(Math.floor(cy - outerRadius), 2, WORLD_H - 1);
    const maxY = clampInt(Math.ceil(cy + outerRadius), 2, WORLD_H - 1);
    const minZ = clampInt(Math.floor(cz - outerRadius), 1, WORLD_D - 2);
    const maxZ = clampInt(Math.ceil(cz + outerRadius), 1, WORLD_D - 2);

    const affected = new Set<number>();
    let modifiedVoxels = 0;

    const bedrockId = STRATUM_NUMERIC_ID.bedrock;
    const clayId = STRATUM_NUMERIC_ID.preservation_clay;
    const airId = STRATUM_NUMERIC_ID.air;

    for (let iz = minZ; iz <= maxZ; iz++) {
      const dz = iz - cz;
      const dz2 = dz * dz;
      const zOff = iz * WORLD_WH;

      for (let iy = minY; iy <= maxY; iy++) {
        const dy = iy - cy;
        const dyz2 = dy * dy + dz2;
        const yzOff = iy * WORLD_W + zOff;

        for (let ix = minX; ix <= maxX; ix++) {
          const dx = ix - cx;
          const distSq = dx * dx + dyz2;
          if (distSq > outerRadius * outerRadius) continue;

          const idx = ix + yzOff;
          const mat = this.material[idx];

          if (mat === bedrockId) continue;
          if (excludeClay && mat === clayId) continue;
          if (mat !== airId && mat !== clayId) {
            const stratum = getStratumByNumericId(mat);
            if (stratum.recLv > maxRecLv) continue;
          }

          const dist = Math.sqrt(distSq);
          let targetDensity = (dist - (radius - 0.5)) / 1.5;
          if (targetDensity < 0) targetDensity = 0;
          else if (targetDensity > 1) targetDensity = 1;

          const prev = this.density[idx];
          if (targetDensity < prev - 1e-4) {
            this.density[idx] = targetDensity;
            if (targetDensity < ISO_LEVEL) {
              this.material[idx] = airId;
            }
            this.markVoxelDirty(ix, iy, iz, affected);
            modifiedVoxels++;
          }
        }
      }
    }

    return {
      modifiedVoxels,
      affectedChunks: Array.from(affected),
      bounds: { minX, minY, minZ, maxX, maxY, maxZ },
    };
  }

  /**
   * Paints a solid sphere of a given stratum (e.g., preservation_clay around buried chests).
   * Never overwrites bedrock.
   */
  paintSphere(cx: number, cy: number, cz: number, radius: number, stratum: StratumId): void {
    const rCeil = Math.ceil(radius);
    const rSq = radius * radius;
    const minX = clampInt(Math.floor(cx - rCeil), 1, WORLD_W - 2);
    const maxX = clampInt(Math.ceil(cx + rCeil), 1, WORLD_W - 2);
    const minY = clampInt(Math.floor(cy - rCeil), 2, WORLD_H - 2);
    const maxY = clampInt(Math.ceil(cy + rCeil), 2, WORLD_H - 2);
    const minZ = clampInt(Math.floor(cz - rCeil), 1, WORLD_D - 2);
    const maxZ = clampInt(Math.ceil(cz + rCeil), 1, WORLD_D - 2);

    const code = STRATUM_NUMERIC_ID[stratum];
    const bedrockId = STRATUM_NUMERIC_ID.bedrock;

    for (let iz = minZ; iz <= maxZ; iz++) {
      const dz = iz - cz;
      const dz2 = dz * dz;
      const zOff = iz * WORLD_WH;

      for (let iy = minY; iy <= maxY; iy++) {
        const dy = iy - cy;
        const dyz2 = dy * dy + dz2;
        const yzOff = iy * WORLD_W + zOff;

        for (let ix = minX; ix <= maxX; ix++) {
          const dx = ix - cx;
          if (dx * dx + dyz2 > rSq) continue;

          const idx = ix + yzOff;
          if (this.material[idx] === bedrockId) continue;

          this.density[idx] = 1.0;
          this.material[idx] = code;
          this.markVoxelDirty(ix, iy, iz);
        }
      }
    }
  }
}

import type { ChapterStratumPalette } from '../types/game';
import { STRATUM_NUMERIC_ID } from '../data/strata';
import {
  CHUNK_SIZE,
  ISO_LEVEL,
  WORLD_D,
  WORLD_H,
  WORLD_W,
  WORLD_WH,
  chunkKey,
  type VoxelWorld,
} from './voxelWorld';
import { sampleLightAt } from './voxelLighting';
import {
  EDGE_TABLE,
  TRI_TABLE,
} from './marchingCubesTables';

export interface ChunkMeshData {
  chunkKey: number;
  cx: number;
  cy: number;
  cz: number;
  positions: Float32Array;
  normals: Float32Array;
  colors: Float32Array;
  /** Per-vertex normalized 4-strata blend weights: [wSand, wEarth, wLimestone, wMonolith]. */
  stratumWeights: Float32Array;
  vertexCount: number;
}

/**
 * Pre-parsed chapter palette LUT:
 * - baseRgb: Float32Array(7 * 3) indexed by STRATUM_NUMERIC_ID (0..6)
 * - monolithVeinRgb: [r, g, b] from ChapterStratumPalette.sealed_monolith_vein
 * - clayGlintRgb: [r, g, b] from ChapterStratumPalette.preservation_clay_glint
 */
export interface ChapterPaletteLut {
  baseRgb: Float32Array;
  monolithVeinRgb: readonly [number, number, number];
  clayGlintRgb: readonly [number, number, number];
}

// Pre-allocated module-level scratch buffers for zero hot-loop GC (< 3ms per 16^3 chunk).
const MAX_VERTS = CHUNK_SIZE * CHUNK_SIZE * CHUNK_SIZE * 15; // 61,440 verts
const MAX_FLOATS = MAX_VERTS * 3; // 184,320 floats
const MAX_WEIGHT_FLOATS = MAX_VERTS * 4; // 245,760 floats
const SCRATCH_POS = new Float32Array(MAX_FLOATS);
const SCRATCH_NORM = new Float32Array(MAX_FLOATS);
const SCRATCH_COL = new Float32Array(MAX_FLOATS);
const SCRATCH_WEIGHTS = new Float32Array(MAX_WEIGHT_FLOATS);

// Chunk-local vertex & gradient caches (17^3 corners, 17^3 * 3 edges) using generation stamps.
// Each shared grid edge is evaluated once instead of 4x; each shared corner gradient once instead of 8x.
const GRID_DIM = CHUNK_SIZE + 1; // 17
const GRID_SLICE = GRID_DIM * GRID_DIM; // 289
const GRID_CORNERS = GRID_DIM * GRID_DIM * GRID_DIM; // 4,913
const GRID_EDGES = GRID_CORNERS * 3; // 14,739

const GRAD_STAMP = new Uint32Array(GRID_CORNERS);
const GRAD_CACHE = new Float32Array(GRID_CORNERS * 3);

const EDGE_STAMP = new Uint32Array(GRID_EDGES);
const EDGE_CACHE_POS = new Float32Array(GRID_EDGES * 3);
const EDGE_CACHE_NORM = new Float32Array(GRID_EDGES * 3);
const EDGE_CACHE_COL = new Float32Array(GRID_EDGES * 3);
const EDGE_CACHE_WEIGHTS = new Float32Array(GRID_EDGES * 4);

let currentStamp = 0;

const CELL_EDGE_OFFSET = new Int32Array(12);
const CELL_EDGE_WOFFSET = new Int32Array(12);

// Minimum cave ambient floor so rock strata textures remain legible at flashlight edges (M6 T6.3).
const CAVE_AMBIENT_FLOOR = 0.14;

/**
 * Normalized 4-channel stratum weight LUT indexed by STRATUM_NUMERIC_ID (0..6):
 * [wSand, wEarth, wLimestone, wMonolith], each row sums to 1.0.
 */
const STRATUM_WEIGHT_LUT = new Float32Array([
  1.0, 0.0, 0.0, 0.0, // 0: air (fallback -> alluvial_sand)
  1.0, 0.0, 0.0, 0.0, // 1: alluvial_sand
  0.0, 1.0, 0.0, 0.0, // 2: rammed_earth
  0.0, 0.0, 1.0, 0.0, // 3: ancient_limestone
  0.0, 0.0, 0.0, 1.0, // 4: sealed_monolith
  0.65, 0.35, 0.0, 0.0, // 5: preservation_clay (fine sand/earth blend + golden glint in vertex color)
  0.0, 0.0, 0.35, 0.65, // 6: bedrock (dark fractured limestone/monolith blend)
]);

// Canonical edge endpoints (already sorted so corner A always has strictly smaller voxel index than corner B).
// Corner 0:(0,0,0), 1:(1,0,0), 2:(1,1,0), 3:(0,1,0), 4:(0,0,1), 5:(1,0,1), 6:(1,1,1), 7:(0,1,1)
const CORNER_DX = new Int8Array([0, 1, 1, 0, 0, 1, 1, 0]);
const CORNER_DY = new Int8Array([0, 0, 1, 1, 0, 0, 1, 1]);
const CORNER_DZ = new Int8Array([0, 0, 0, 0, 1, 1, 1, 1]);

// Canonicalized edge corners: EDGE_A[e] always has smaller (dx + dy*64 + dz*3072) than EDGE_B[e],
// ensuring bit-exact evaluation of shared edges across adjacent chunks.
const EDGE_A = new Int8Array([0, 1, 3, 0, 4, 5, 7, 4, 0, 1, 2, 3]);
const EDGE_B = new Int8Array([1, 2, 2, 3, 5, 6, 6, 7, 4, 5, 6, 7]);

// Mapping from cell edge index (0..11) -> (dx, dy, dz, axis) in chunk-local edge cache.
const EDGE_DX = new Int8Array([0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 1, 0]);
const EDGE_DY = new Int8Array([0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 1]);
const EDGE_DZ = new Int8Array([0, 0, 0, 0, 1, 1, 1, 1, 0, 0, 0, 0]);
const EDGE_AXIS = new Int8Array([0, 1, 0, 1, 0, 1, 0, 1, 2, 2, 2, 2]);

const MAT_AIR = STRATUM_NUMERIC_ID.air;
const MAT_ALLUVIAL = STRATUM_NUMERIC_ID.alluvial_sand;
const MAT_MONOLITH = STRATUM_NUMERIC_ID.sealed_monolith;
const MAT_CLAY = STRATUM_NUMERIC_ID.preservation_clay;

function parseHexRgb(hex: string): [number, number, number] {
  const clean = hex.startsWith('#') ? hex.slice(1) : hex;
  const num = Number.parseInt(clean, 16);
  if (Number.isNaN(num)) return [0.5, 0.5, 0.5];
  return [
    ((num >> 16) & 0xff) / 255,
    ((num >> 8) & 0xff) / 255,
    (num & 0xff) / 255,
  ];
}

function writeRgb(target: Float32Array, stratumId: number, rgb: readonly [number, number, number]): void {
  const o = stratumId * 3;
  target[o] = rgb[0];
  target[o + 1] = rgb[1];
  target[o + 2] = rgb[2];
}

export function createPaletteLut(palette: ChapterStratumPalette): ChapterPaletteLut {
  const baseRgb = new Float32Array(7 * 3);
  writeRgb(baseRgb, STRATUM_NUMERIC_ID.air, [0, 0, 0]);
  writeRgb(baseRgb, STRATUM_NUMERIC_ID.alluvial_sand, parseHexRgb(palette.alluvial_sand));
  writeRgb(baseRgb, STRATUM_NUMERIC_ID.rammed_earth, parseHexRgb(palette.rammed_earth));
  writeRgb(baseRgb, STRATUM_NUMERIC_ID.ancient_limestone, parseHexRgb(palette.ancient_limestone));
  writeRgb(baseRgb, STRATUM_NUMERIC_ID.sealed_monolith, parseHexRgb(palette.sealed_monolith));
  writeRgb(baseRgb, STRATUM_NUMERIC_ID.preservation_clay, parseHexRgb(palette.preservation_clay));
  writeRgb(baseRgb, STRATUM_NUMERIC_ID.bedrock, parseHexRgb(palette.bedrock));

  return {
    baseRgb,
    monolithVeinRgb: parseHexRgb(palette.sealed_monolith_vein),
    clayGlintRgb: parseHexRgb(palette.preservation_clay_glint),
  };
}

function ensureCornerGradient(
  density: Float32Array,
  localCornerId: number,
  wx: number,
  wy: number,
  wz: number,
  stamp: number,
): number {
  const gOff = localCornerId * 3;
  if (GRAD_STAMP[localCornerId] === stamp) return gOff;

  const xm = wx > 0 ? wx - 1 : 0;
  const xp = wx < WORLD_W - 1 ? wx + 1 : WORLD_W - 1;
  const ym = wy > 0 ? wy - 1 : 0;
  const yp = wy < WORLD_H - 1 ? wy + 1 : WORLD_H - 1;
  const zm = wz > 0 ? wz - 1 : 0;
  const zp = wz < WORLD_D - 1 ? wz + 1 : WORLD_D - 1;

  const yRow = wy * WORLD_W;
  const zSlice = wz * WORLD_WH;

  GRAD_CACHE[gOff] = density[xm + yRow + zSlice] - density[xp + yRow + zSlice];
  GRAD_CACHE[gOff + 1] = density[wx + ym * WORLD_W + zSlice] - density[wx + yp * WORLD_W + zSlice];
  GRAD_CACHE[gOff + 2] = density[wx + yRow + zm * WORLD_WH] - density[wx + yRow + zp * WORLD_WH];
  GRAD_STAMP[localCornerId] = stamp;

  return gOff;
}

export function buildChunkMeshData(
  world: VoxelWorld,
  cx: number,
  cy: number,
  cz: number,
  paletteLut: ChapterPaletteLut,
): ChunkMeshData {
  currentStamp++;
  if (currentStamp >= 0xfffffff0) {
    GRAD_STAMP.fill(0);
    EDGE_STAMP.fill(0);
    currentStamp = 1;
  }
  const stamp = currentStamp;

  const ox = cx * CHUNK_SIZE;
  const oy = cy * CHUNK_SIZE;
  const oz = cz * CHUNK_SIZE;

  const maxLx = Math.min(CHUNK_SIZE, WORLD_W - 1 - ox);
  const maxLy = Math.min(CHUNK_SIZE, WORLD_H - 1 - oy);
  const maxLz = Math.min(CHUNK_SIZE, WORLD_D - 1 - oz);

  const density = world.density;
  const material = world.material;
  const baseRgb = paletteLut.baseRgb;
  const veinR = paletteLut.monolithVeinRgb[0];
  const veinG = paletteLut.monolithVeinRgb[1];
  const veinB = paletteLut.monolithVeinRgb[2];
  const glintR = paletteLut.clayGlintRgb[0];
  const glintG = paletteLut.clayGlintRgb[1];
  const glintB = paletteLut.clayGlintRgb[2];

  let outPtr = 0;
  let outWPtr = 0;

  for (let lz = 0; lz < maxLz; lz++) {
    const wz = oz + lz;
    const zSlice0 = wz * WORLD_WH;
    const zSlice1 = (wz + 1) * WORLD_WH;
    const lzOff0 = lz * GRID_SLICE;

    for (let ly = 0; ly < maxLy; ly++) {
      const wy = oy + ly;
      const yRow0 = wy * WORLD_W;
      const yRow1 = (wy + 1) * WORLD_W;
      const lyzOff = ly * GRID_DIM + lzOff0;

      for (let lx = 0; lx < maxLx; lx++) {
        const wx = ox + lx;
        const wx1 = wx + 1;

        const d0 = density[wx + yRow0 + zSlice0];
        const d1 = density[wx1 + yRow0 + zSlice0];
        const d2 = density[wx1 + yRow1 + zSlice0];
        const d3 = density[wx + yRow1 + zSlice0];
        const d4 = density[wx + yRow0 + zSlice1];
        const d5 = density[wx1 + yRow0 + zSlice1];
        const d6 = density[wx1 + yRow1 + zSlice1];
        const d7 = density[wx + yRow1 + zSlice1];

        let cubeIndex = 0;
        if (d0 >= ISO_LEVEL) cubeIndex |= 1;
        if (d1 >= ISO_LEVEL) cubeIndex |= 2;
        if (d2 >= ISO_LEVEL) cubeIndex |= 4;
        if (d3 >= ISO_LEVEL) cubeIndex |= 8;
        if (d4 >= ISO_LEVEL) cubeIndex |= 16;
        if (d5 >= ISO_LEVEL) cubeIndex |= 32;
        if (d6 >= ISO_LEVEL) cubeIndex |= 64;
        if (d7 >= ISO_LEVEL) cubeIndex |= 128;

        const edgeMask = EDGE_TABLE[cubeIndex];
        if (edgeMask === 0) continue;

        const baseLocal = lx + lyzOff;

        for (let e = 0; e < 12; e++) {
          if ((edgeMask & (1 << e)) === 0) continue;

          const edgeSlot =
            (baseLocal + EDGE_DX[e] + EDGE_DY[e] * GRID_DIM + EDGE_DZ[e] * GRID_SLICE) * 3 +
            EDGE_AXIS[e];
          const eOff = edgeSlot * 3;
          const wOff = edgeSlot * 4;
          CELL_EDGE_OFFSET[e] = eOff;
          CELL_EDGE_WOFFSET[e] = wOff;

          if (EDGE_STAMP[edgeSlot] === stamp) continue;

          const a = EDGE_A[e];
          const b = EDGE_B[e];

          const dax = CORNER_DX[a];
          const day = CORNER_DY[a];
          const daz = CORNER_DZ[a];
          const dbx = CORNER_DX[b];
          const dby = CORNER_DY[b];
          const dbz = CORNER_DZ[b];

          const wax = wx + dax;
          const way = wy + day;
          const waz = wz + daz;
          const wbx = wx + dbx;
          const wby = wy + dby;
          const wbz = wz + dbz;

          const ia = wax + way * WORLD_W + waz * WORLD_WH;
          const ib = wbx + wby * WORLD_W + wbz * WORLD_WH;

          const da = density[ia];
          const db = density[ib];
          const denom = db - da;
          let t = Math.abs(denom) < 1e-6 ? 0.5 : (ISO_LEVEL - da) / denom;
          if (t < 0) t = 0;
          else if (t > 1) t = 1;

          const vx = wax + (wbx - wax) * t;
          const vy = way + (wby - way) * t;
          const vz = waz + (wbz - waz) * t;

          const localA = baseLocal + dax + day * GRID_DIM + daz * GRID_SLICE;
          const localB = baseLocal + dbx + dby * GRID_DIM + dbz * GRID_SLICE;
          const ga = ensureCornerGradient(density, localA, wax, way, waz, stamp);
          const gb = ensureCornerGradient(density, localB, wbx, wby, wbz, stamp);

          let nx = GRAD_CACHE[ga] + (GRAD_CACHE[gb] - GRAD_CACHE[ga]) * t;
          let ny = GRAD_CACHE[ga + 1] + (GRAD_CACHE[gb + 1] - GRAD_CACHE[ga + 1]) * t;
          let nz = GRAD_CACHE[ga + 2] + (GRAD_CACHE[gb + 2] - GRAD_CACHE[ga + 2]) * t;

          const nLenSq = nx * nx + ny * ny + nz * nz;
          if (nLenSq > 1e-12) {
            const invLen = 1 / Math.sqrt(nLenSq);
            nx *= invLen;
            ny *= invLen;
            nz *= invLen;
          } else {
            nx = 0;
            ny = 1;
            nz = 0;
          }

          let mat = da >= ISO_LEVEL ? material[ia] : material[ib];
          if (mat === MAT_AIR || mat > 6) mat = MAT_ALLUVIAL;

          const mOff = mat * 3;
          let br = baseRgb[mOff];
          let bg = baseRgb[mOff + 1];
          let bb = baseRgb[mOff + 2];

          if (mat === MAT_MONOLITH) {
            const s = Math.sin(vx * 1.9 + vy * 2.3 + vz * 1.7) * 0.5 + 0.5;
            const s2 = s * s;
            const v = s2 * s2 * s2 * 0.55;
            br += (veinR - br) * v;
            bg += (veinG - bg) * v;
            bb += (veinB - bb) * v;
          } else if (mat === MAT_CLAY) {
            const s = Math.sin(vx * 3.1 - vz * 2.7) * 0.5 + 0.5;
            const s2 = s * s;
            const g = s2 * s2 * 0.35;
            br += (glintR - br) * g;
            bg += (glintG - bg) * g;
            bb += (glintB - bb) * g;
          }

          const lightSample = sampleLightAt(world, vx, vy, vz, nx, ny, nz);
          const sun = lightSample[0];
          const torch = lightSample[1];

          const lr = Math.min(1.0, CAVE_AMBIENT_FLOOR + sun * 0.85 + torch * 1.0);
          const lg = Math.min(1.0, CAVE_AMBIENT_FLOOR + sun * 0.92 + torch * 0.72);
          const lb = Math.min(1.0, CAVE_AMBIENT_FLOOR + sun * 1.0 + torch * 0.35);

          EDGE_CACHE_POS[eOff] = vx;
          EDGE_CACHE_POS[eOff + 1] = vy;
          EDGE_CACHE_POS[eOff + 2] = vz;

          EDGE_CACHE_NORM[eOff] = nx;
          EDGE_CACHE_NORM[eOff + 1] = ny;
          EDGE_CACHE_NORM[eOff + 2] = nz;

          EDGE_CACHE_COL[eOff] = br * lr;
          EDGE_CACHE_COL[eOff + 1] = bg * lg;
          EDGE_CACHE_COL[eOff + 2] = bb * lb;

          const lutOff = mat * 4;
          EDGE_CACHE_WEIGHTS[wOff] = STRATUM_WEIGHT_LUT[lutOff];
          EDGE_CACHE_WEIGHTS[wOff + 1] = STRATUM_WEIGHT_LUT[lutOff + 1];
          EDGE_CACHE_WEIGHTS[wOff + 2] = STRATUM_WEIGHT_LUT[lutOff + 2];
          EDGE_CACHE_WEIGHTS[wOff + 3] = STRATUM_WEIGHT_LUT[lutOff + 3];

          EDGE_STAMP[edgeSlot] = stamp;
        }

        const triBase = cubeIndex * 16;
        for (let t = 0; t < 16; t += 3) {
          const e0 = TRI_TABLE[triBase + t];
          if (e0 === -1) break;
          // Emit (e0, e2, e1) so triangle winding is outward CCW for front-face culling.
          const e1 = TRI_TABLE[triBase + t + 2];
          const e2 = TRI_TABLE[triBase + t + 1];

          const o0 = CELL_EDGE_OFFSET[e0];
          const o1 = CELL_EDGE_OFFSET[e1];
          const o2 = CELL_EDGE_OFFSET[e2];
          const w0 = CELL_EDGE_WOFFSET[e0];
          const w1 = CELL_EDGE_WOFFSET[e1];
          const w2 = CELL_EDGE_WOFFSET[e2];

          // Skip zero-area degenerate triangles (e.g., when a corner sits exactly at ISO_LEVEL).
          const x0 = EDGE_CACHE_POS[o0];
          const y0 = EDGE_CACHE_POS[o0 + 1];
          const z0 = EDGE_CACHE_POS[o0 + 2];
          const e1x = EDGE_CACHE_POS[o1] - x0;
          const e1y = EDGE_CACHE_POS[o1 + 1] - y0;
          const e1z = EDGE_CACHE_POS[o1 + 2] - z0;
          const e2x = EDGE_CACHE_POS[o2] - x0;
          const e2y = EDGE_CACHE_POS[o2 + 1] - y0;
          const e2z = EDGE_CACHE_POS[o2 + 2] - z0;
          const cxp = e1y * e2z - e1z * e2y;
          const cyp = e1z * e2x - e1x * e2z;
          const czp = e1x * e2y - e1y * e2x;
          if (cxp * cxp + cyp * cyp + czp * czp <= 1e-12) continue;

          SCRATCH_POS[outPtr] = x0;
          SCRATCH_POS[outPtr + 1] = y0;
          SCRATCH_POS[outPtr + 2] = z0;
          SCRATCH_NORM[outPtr] = EDGE_CACHE_NORM[o0];
          SCRATCH_NORM[outPtr + 1] = EDGE_CACHE_NORM[o0 + 1];
          SCRATCH_NORM[outPtr + 2] = EDGE_CACHE_NORM[o0 + 2];
          SCRATCH_COL[outPtr] = EDGE_CACHE_COL[o0];
          SCRATCH_COL[outPtr + 1] = EDGE_CACHE_COL[o0 + 1];
          SCRATCH_COL[outPtr + 2] = EDGE_CACHE_COL[o0 + 2];
          outPtr += 3;
          SCRATCH_WEIGHTS[outWPtr] = EDGE_CACHE_WEIGHTS[w0];
          SCRATCH_WEIGHTS[outWPtr + 1] = EDGE_CACHE_WEIGHTS[w0 + 1];
          SCRATCH_WEIGHTS[outWPtr + 2] = EDGE_CACHE_WEIGHTS[w0 + 2];
          SCRATCH_WEIGHTS[outWPtr + 3] = EDGE_CACHE_WEIGHTS[w0 + 3];
          outWPtr += 4;

          SCRATCH_POS[outPtr] = EDGE_CACHE_POS[o1];
          SCRATCH_POS[outPtr + 1] = EDGE_CACHE_POS[o1 + 1];
          SCRATCH_POS[outPtr + 2] = EDGE_CACHE_POS[o1 + 2];
          SCRATCH_NORM[outPtr] = EDGE_CACHE_NORM[o1];
          SCRATCH_NORM[outPtr + 1] = EDGE_CACHE_NORM[o1 + 1];
          SCRATCH_NORM[outPtr + 2] = EDGE_CACHE_NORM[o1 + 2];
          SCRATCH_COL[outPtr] = EDGE_CACHE_COL[o1];
          SCRATCH_COL[outPtr + 1] = EDGE_CACHE_COL[o1 + 1];
          SCRATCH_COL[outPtr + 2] = EDGE_CACHE_COL[o1 + 2];
          outPtr += 3;
          SCRATCH_WEIGHTS[outWPtr] = EDGE_CACHE_WEIGHTS[w1];
          SCRATCH_WEIGHTS[outWPtr + 1] = EDGE_CACHE_WEIGHTS[w1 + 1];
          SCRATCH_WEIGHTS[outWPtr + 2] = EDGE_CACHE_WEIGHTS[w1 + 2];
          SCRATCH_WEIGHTS[outWPtr + 3] = EDGE_CACHE_WEIGHTS[w1 + 3];
          outWPtr += 4;

          SCRATCH_POS[outPtr] = EDGE_CACHE_POS[o2];
          SCRATCH_POS[outPtr + 1] = EDGE_CACHE_POS[o2 + 1];
          SCRATCH_POS[outPtr + 2] = EDGE_CACHE_POS[o2 + 2];
          SCRATCH_NORM[outPtr] = EDGE_CACHE_NORM[o2];
          SCRATCH_NORM[outPtr + 1] = EDGE_CACHE_NORM[o2 + 1];
          SCRATCH_NORM[outPtr + 2] = EDGE_CACHE_NORM[o2 + 2];
          SCRATCH_COL[outPtr] = EDGE_CACHE_COL[o2];
          SCRATCH_COL[outPtr + 1] = EDGE_CACHE_COL[o2 + 1];
          SCRATCH_COL[outPtr + 2] = EDGE_CACHE_COL[o2 + 2];
          outPtr += 3;
          SCRATCH_WEIGHTS[outWPtr] = EDGE_CACHE_WEIGHTS[w2];
          SCRATCH_WEIGHTS[outWPtr + 1] = EDGE_CACHE_WEIGHTS[w2 + 1];
          SCRATCH_WEIGHTS[outWPtr + 2] = EDGE_CACHE_WEIGHTS[w2 + 2];
          SCRATCH_WEIGHTS[outWPtr + 3] = EDGE_CACHE_WEIGHTS[w2 + 3];
          outWPtr += 4;
        }
      }
    }
  }

  return {
    chunkKey: chunkKey(cx, cy, cz),
    cx,
    cy,
    cz,
    positions: SCRATCH_POS.slice(0, outPtr),
    normals: SCRATCH_NORM.slice(0, outPtr),
    colors: SCRATCH_COL.slice(0, outPtr),
    stratumWeights: SCRATCH_WEIGHTS.slice(0, outWPtr),
    vertexCount: outPtr / 3,
  };
}

# Phase M1 Implementation Plan — Smooth Voxel Engine, Site Generator & FPS Physics

> **Milestone:** M1 (`T1.1` → `T1.6`)  
> **Track:** Track A — Pure TypeScript Engine (`src/engine/`)  
> **Hard Guardrails:** ZERO imports of `three`, `@react-three/*`, `window`, or `document`. 100% deterministic and testable in Node via Vitest.  
> **Source of Truth:** [spec.md](../spec.md), [PLAN.md](../PLAN.md), [TASK.md](../TASK.md), [SKILL.md](../SKILL.md), [LESSONS.md](../LESSONS.md), [src/types/game.ts](../src/types/game.ts), [src/data/strata.ts](../src/data/strata.ts), [src/data/chapters.ts](../src/data/chapters.ts)

---

## 0. Architectural Invariants & Shared Constants

Every M1 module adheres to these locked invariants:

1. **World Volume:** `W = 64`, `H = 48`, `D = 64` (`196,608` voxels at `1.0 m / voxel`).
2. **Chunk Topology:** `CHUNK_SIZE = 16` → `4 × 3 × 4 = 48` chunks.
3. **Flat TypedArray Index Math:**
   - Voxel index: `idx(x, y, z) = x + y * 64 + z * 3072` (`W = 64`, `W * H = 64 * 48 = 3072`).
   - Chunk key: `chunkKey(cx, cy, cz) = cx + cy * 4 + cz * 12` (`0..47`).
   - Inverse chunk key:
     - `cz = Math.floor(key / 12)`
     - `cy = Math.floor((key - cz * 12) / 4)`
     - `cx = key - cz * 12 - cy * 4`
4. **Scalar Field Convention:** `density ∈ [0.0, 1.0]`, `ISO_LEVEL = 0.5`. Air `< 0.5`, Solid `>= 0.5`.
5. **Single Source of Truth for Data:** Reuse `STRATUM_NUMERIC_ID`, `NUMERIC_ID_TO_STRATUM`, `STRATA`, `getStratumByNumericId` from `src/data/strata.ts`, `CHAPTERS_BY_ID`, `getChapter` from `src/data/chapters.ts`, and `EMERGENCY_RETREAT_HOLD_SEC` from `src/data/equipment.ts`. Never duplicate static tables.
6. **Seam-Free Neighbor Padding (`L005`):** Marching Cubes evaluates `16×16×16` cells per chunk by sampling `17×17×17` grid corners `[ox..ox+16]` directly from the global flat array (capped at `[0..62]`, `[0..46]`, `[0..62]` on the final chunk per axis). Any mutation at local coord `<= 1` or `>= 14` marks the corresponding neighbor chunk(s) dirty.
7. **Zero-GC Hot Loops:** Marching Cubes and BFS Lighting use pre-allocated module-level TypedArray scratch/ring buffers.
8. **Commutative Carving (`PLAN.md §5`):** `carveSphere` applies `density[i] = Math.min(density[i], falloff)` so M5 Co-op clients converge identically regardless of local timing.

---

## T1.1 — Seeded PRNG & Deterministic 3D Noise (`src/engine/prng.ts`)

### Dependencies
- None (pure standalone TS).

### Exact Exports & Function Signatures

```ts
export type Rng = () => number; // Deterministic float in [0, 1)

export function mulberry32(seed: number): Rng;
export function hashSeed(baseSeed: number, salt: number): number;
export function randRange(rng: Rng, min: number, max: number): number;
export function randInt(rng: Rng, minInclusive: number, maxInclusive: number): number;

export interface Noise3D {
  /** Returns deterministic smooth 3D gradient noise in [-1, 1]. */
  sample(x: number, y: number, z: number): number;
  /** Returns deterministic smooth 3D noise remapped to [0, 1]. */
  sample01(x: number, y: number, z: number): number;
  /** Normalized Fractal Brownian Motion in [-1, 1]. */
  fbm(
    x: number,
    y: number,
    z: number,
    octaves?: number,     // default 3
    lacunarity?: number,  // default 2.0
    gain?: number         // default 0.5
  ): number;
}

export function createNoise3D(seed: number): Noise3D;
```

### Implementation Details
- **`mulberry32(seed)`**:
  ```ts
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  ```
- **`hashSeed(baseSeed, salt)`**: 32-bit Murmur3-style avalanche mix `(baseSeed ^ Math.imul(salt, 0x9e3779b1)) >>> 0` followed by `x ^= x >>> 16; x = Math.imul(x, 0x85ebca6b); x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); return (x ^ (x >>> 16)) >>> 0;` so terrain, caves, and chest streams never correlate.
- **`createNoise3D(seed)`**:
  - Build permutation table `perm = new Uint8Array(512)`: fill `0..255`, Fisher-Yates shuffle with `mulberry32(seed)`, duplicate into `256..511`.
  - Classic Ken Perlin Improved 3D Gradient Noise (`fade(t) = t*t*t*(t*(t*6 - 15) + 10)`, 12 edge gradient vectors `grad(hash, x, y, z)`).
  - `fbm`: sum `amp * sample(x * freq, y * freq, z * freq)` and divide by `ampSum` so output is strictly bounded to `[-1, 1]`.
  - **Zero `Math.random()` usage anywhere.**

### Vitest Test Cases (`src/engine/__tests__/prng.test.ts`)
1. **Bitwise determinism (`mulberry32`)**: Two calls with `seed = 123456` produce identical sequences over `1,000` iterations; all values in `[0, 1)`.
2. **Seed divergence**: `seed = 123456` vs `seed = 123457` diverge on first sample.
3. **3D Noise determinism & bounds**: `createNoise3D(42)` sampled across `500` fractional 3D points returns identical bit-for-bit values on second instance; all `sample` values `∈ [-1, 1]`, `sample01 ∈ [0, 1]`, `fbm ∈ [-1, 1]`, zero `NaN`.
4. **Spatial smoothness**: Adjacent points `(x, y, z)` and `(x + 0.05, y, z)` differ by `< 0.15`.

---

## T1.2 — Smooth Voxel Storage & Carving (`src/engine/voxelWorld.ts`)

### Dependencies
- `src/types/game.ts` (`ChapterId`, `StratumId`, `Vec3Tuple`)
- `src/data/strata.ts` (`STRATA`, `STRATUM_NUMERIC_ID`, `NUMERIC_ID_TO_STRATUM`, `getStratumByNumericId`)

### Exact Exports, Constants & Signatures

```ts
export const WORLD_W = 64;
export const WORLD_H = 48;
export const WORLD_D = 64;
export const WORLD_WH = WORLD_W * WORLD_H;                 // 3072
export const TOTAL_VOXELS = WORLD_W * WORLD_H * WORLD_D;   // 196608

export const CHUNK_SIZE = 16;
export const CHUNKS_X = WORLD_W / CHUNK_SIZE;              // 4
export const CHUNKS_Y = WORLD_H / CHUNK_SIZE;              // 3
export const CHUNKS_Z = WORLD_D / CHUNK_SIZE;              // 4
export const TOTAL_CHUNKS = CHUNKS_X * CHUNKS_Y * CHUNKS_Z; // 48

export const ISO_LEVEL = 0.5;

// Material numeric codes are imported directly from src/data/strata.ts:
// STRATUM_NUMERIC_ID (0: air .. 6: bedrock) & NUMERIC_ID_TO_STRATUM.

export interface CarveOptions {
  /** Default true: pickaxe/bomb carving never deletes preservation_clay voxels. */
  excludeClay?: boolean;
}

export interface CarveResult {
  modifiedVoxels: number;
  affectedChunks: number[];
  bounds: {
    minX: number; minY: number; minZ: number;
    maxX: number; maxY: number; maxZ: number;
  };
}

export function voxelIndex(x: number, y: number, z: number): number;
export function inBounds(x: number, y: number, z: number): boolean;
export function chunkKey(cx: number, cy: number, cz: number): number;
export function unpackChunkKey(key: number): [number, number, number];

export class VoxelWorld {
  readonly width = WORLD_W;
  readonly height = WORLD_H;
  readonly depth = WORLD_D;

  readonly density: Float32Array;   // length 196,608 (0.0 air .. 1.0 solid)
  readonly material: Uint8Array;    // length 196,608 (STRATUM_NUMERIC_ID 0..6)
  readonly light: Uint8Array;       // length 196,608 ((sun << 4) | torch)
  readonly dirtyChunks: Set<number>;

  chapterId: ChapterId;
  siteSeed: number;
  surfaceY: number;                 // Loaded dynamically from chapter.depthConfig.surfaceY (43)

  constructor(chapterId?: ChapterId, siteSeed?: number, surfaceY?: number);

  reset(chapterId: ChapterId, siteSeed: number, surfaceY?: number): void;
  setVoxel(x: number, y: number, z: number, density: number, stratum: StratumId, markDirty?: boolean): void;
  getDensityClamped(ix: number, iy: number, iz: number): number;
  getMaterialClamped(ix: number, iy: number, iz: number): number;
  /** Trilinearly interpolated density for physics & raymarch. */
  sampleDensity(x: number, y: number, z: number): number;
  /** Outward unit normal pointing from solid (1.0) toward air (0.0) via central differences. */
  computeNormal(x: number, y: number, z: number, eps?: number): Vec3Tuple;
  /** Returns StratumId at continuous world position ('air' if density < ISO_LEVEL). */
  getStratumAt(x: number, y: number, z: number): StratumId;
  /** Marks owning chunk AND neighbor chunks if voxel lies within 1..2 cells of a 16-voxel boundary. */
  markVoxelDirty(wx: number, wy: number, wz: number): void;
  markAllChunksDirty(): void;
  /** Smooth spherical carve using commutative Math.min falloff. */
  carveSphere(
    cx: number,
    cy: number,
    cz: number,
    radius: number,
    maxRecLv: number,
    options?: CarveOptions
  ): CarveResult;
  /** Paints a solid sphere of preservation_clay around a BuriedChest. */
  paintSphere(cx: number, cy: number, cz: number, radius: number, stratum: StratumId): void;
}
```

### Critical Implementation Details
- **Boundary Semantics for `sampleDensity(x, y, z)`**:
  - `y >= WORLD_H - 1` → `0.0` (open sky above camp).
  - `y <= 0` → `1.0` (solid bedrock below).
  - `x < 0 || x >= WORLD_W - 1 || z < 0 || z >= WORLD_D - 1`: if `y >= this.surfaceY` return `0.0` (sky), else return `1.0` (solid rock perimeter).
  - Inside bounds: trilinear interpolation of 8 integer corners `(x0, y0, z0)` .. `(x0+1, y0+1, z0+1)`.
- **`markVoxelDirty(wx, wy, wz)` Neighbor Logic (`L005`)**:
  ```ts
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
        this.dirtyChunks.add(chunkKey(cx + dx, cy + dy, cz + dz));
      }
    }
  }
  ```
  Why `lx <= 1` and `lx >= 14`?
  - Chunk `cx - 1` reads `wx = cx * 16` (`lx === 0`) as its 17th corner AND reads `wx = cx * 16 + 1` (`lx === 1`) for smooth central-difference normals at the shared seam.
  - Chunk `cx + 1` reads `wx = cx * 16 + 15` (`lx === 15`) for smooth normals at its left seam (`wx = (cx+1)*16`). Including `lx >= 14` guarantees zero lighting/normal seam artifacts.
- **`carveSphere` Falloff & Material Guard**:
  - Clamp loop bounds to `x ∈ [1, 62]`, `y ∈ [2, 46]`, `z ∈ [1, 62]` (protects perimeter shell and bedrock floor `y < bedrockMaxY`).
  - Lookup stratum via `getStratumByNumericId(mat)`.
  - Skip voxel if `mat === STRATUM_NUMERIC_ID.bedrock`.
  - Skip voxel if `excludeClay !== false && mat === STRATUM_NUMERIC_ID.preservation_clay`.
  - Hardness gate: if `mat !== STRATUM_NUMERIC_ID.air && mat !== STRATUM_NUMERIC_ID.preservation_clay && stratum.recLv > maxRecLv`, skip.
  - Smooth falloff:
    ```ts
    const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (dist > radius + 1.0) continue;
    const targetDensity = Math.max(0, Math.min(1, (dist - (radius - 0.5)) / 1.5));
    const prev = this.density[idx];
    if (targetDensity < prev - 1e-4) {
      this.density[idx] = targetDensity;
      if (targetDensity < ISO_LEVEL) {
        this.material[idx] = STRATUM_NUMERIC_ID.air;
      }
      this.markVoxelDirty(ix, iy, iz);
      modifiedVoxels++;
    }
    ```
  - Commutativity: `Math.min(prev, targetDensity)` is strictly associative and commutative — applying `carveSphere(A)` then `carveSphere(B)` yields identical `density[]` to `B` then `A`.

### Vitest Test Cases (`src/engine/__tests__/voxelWorld.test.ts`)
1. **Index bijection**: Every `(cx, cy, cz)` in `4×3×4` round-trips cleanly through `chunkKey` ↔ `unpackChunkKey` covering `0..47` with zero collisions.
2. **Trilinear sampling**: Midpoint `(10.5, 10.5, 10.5)` between `0.0` and `1.0` corners yields `0.5` accurately.
3. **Carve sphere radius & commutativity**: Carving at `(32, 20, 32)` with `r = 2.0` makes center `density === 0.0` (`air`) while `(36, 20, 32)` stays `1.0`; carving two overlapping spheres in order `A→B` vs `B→A` produces identical `Float32Array` values.
4. **Bedrock, Monolith & Clay protection**:
   - `carveSphere` at `y = 1.5` never modifies `bedrock` at `y = 0..1`.
   - `carveSphere(..., maxRecLv = 3)` leaves `sealed_monolith` (`recLv = 4`) untouched, whereas `maxRecLv = 4` carves it.
   - `carveSphere(..., { excludeClay: true })` leaves `preservation_clay` untouched; `{ excludeClay: false }` removes it.
5. **Chunk boundary dirty propagation**: Carving at `x = 16, y = 16, z = 16` marks chunks `(0,0,0)` through `(1,1,1)` dirty (specifically both `cx = 0` and `cx = 1`).

---

## T1.3 — BFS Voxel Lightmap (`src/engine/voxelLighting.ts`)

### Dependencies
- `src/types/game.ts` (`Vec3Tuple`)
- `src/engine/voxelWorld.ts` (`VoxelWorld`, `WORLD_W`, `WORLD_H`, `WORLD_D`, `ISO_LEVEL`, `voxelIndex`, `inBounds`)

### Byte Packing Format (`Uint8Array` `world.light`)
- Bits `7..4` (high nibble): **`sunLight`** ∈ `[0..15]` (`byte >>> 4`).
- Bits `3..0` (low nibble): **`torchLight`** ∈ `[0..15]` (`byte & 0x0F`).
- Pack: `((sun & 0x0F) << 4) | (torch & 0x0F)`.

### Zero-GC Ring Buffer Queue
- Pre-allocated module-level `const BFS_QUEUE = new Int32Array(262_144);` with mask `const QUEUE_MASK = 262_143;` storing bit-packed coords `x | (y << 6) | (z << 12)` (`x = p & 63; y = (p >> 6) & 63; z = p >> 12;`). Zero heap allocations and zero integer division inside the BFS loop.

### Exact Exports & Function Signatures

```ts
export const MAX_SUN_LIGHT = 15;
export const ILLUMINATOR_LIGHT = 14;  // Decays -2/voxel -> exact radius 7 voxels (spec.md §2.5)
export const LIGHT_DECAY_STEP = 2;

export function packLight(sun: number, torch: number): number;
export function getSunLight(packed: number): number;
export function getTorchLight(packed: number): number;

/** Computes full sky column light + cave mouth BFS spread. Used once on site generation. */
export function computeInitialSunlight(world: VoxelWorld): void;

/** Adds an illuminator light source (level 14, radius 7) via 6-neighbor BFS. Marks dirty chunks. */
export function addLightSource(
  world: VoxelWorld,
  wx: number,
  wy: number,
  wz: number,
  intensity?: number // default 14
): number[];

/** Local incremental BFS after carveSphere opens new air cells (< 1.5ms). */
export function recomputeLightAround(
  world: VoxelWorld,
  cx: number,
  cy: number,
  cz: number,
  radius: number,
  illuminators?: ReadonlyArray<{ position: Vec3Tuple; lightLevel?: number }>
): number[];

/** Full torch channel rebuild (for Co-op resync or illuminator removal). */
export function recomputeAllTorchLight(
  world: VoxelWorld,
  illuminators: ReadonlyArray<{ position: Vec3Tuple; lightLevel?: number }>
): void;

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
  nz: number
): [number, number];
```

### Critical Implementation Details
- **Sunlight (`computeInitialSunlight`)**:
  - Clear sun nibble of all voxels (`world.light[i] &= 0x0F`).
  - For each `(x, z)` in `[0..63] × [0..63]`: walk `y` from `47` down to `0`. While `density[idx] < ISO_LEVEL`, set `sun = 15` and push packed coord onto `BFS_QUEUE`. Break on first solid voxel.
  - Drain `BFS_QUEUE`: propagate to 6 orthogonal neighbors (`±x, ±y, ±z`): if `density[nIdx] < ISO_LEVEL` and `nextSun = curSun - 2 > getSunLight(light[nIdx])`, set `sun = nextSun`, push neighbor.
- **Illuminator BFS (`addLightSource`)**:
  - Round `(wx, wy, wz)` to integer `(ix, iy, iz)`. If that voxel is solid (`density >= 0.5`), pick the nearest air 6-neighbor so light isn't trapped inside rock.
  - Set `torch = Math.max(curTorch, intensity)` (`14`), push onto `BFS_QUEUE`, propagate 6 neighbors with `next = cur - 2` (`14 → 12 → 10 → 8 → 6 → 4 → 2 → 0`, covering **7m radius**).
  - For every voxel whose torch value increased, call `world.markVoxelDirty(nx, ny, nz)` and collect affected chunk keys.
- **Carve Light Update (`recomputeLightAround`)**:
  - Scan local box `[cx - r - 2 .. cx + r + 2]` (clamped).
  - For every air voxel inside box: check sky visibility upward (if clear to `y = 47`, seed `sun = 15`), and check 6 neighbors for `sun > 2` or `torch > 2` sources that can now enter the newly carved pocket.
  - Also re-seed any `illuminator` within `radius + 8` of `(cx, cy, cz)`.
  - Run sun BFS + torch BFS (carving strictly increases reachable air, so light monotonically expands without a dark-BFS removal pass).
- **Normal-Offset Sampling (`sampleLightAt`)**:
  - Sample point `sx = wx + nx * 0.6`, `sy = wy + ny * 0.6`, `sz = wz + nz * 0.6`.
  - Trilinearly blend the 8 surrounding grid voxels, weighting air voxels (`density < 0.5`) normally and setting solid-voxel weight to `0` so interior solid zeros never darken cave wall vertices; normalize by `weightSum` (fallback to nearest voxel if all 8 solid).

### Vitest Test Cases (`src/engine/__tests__/voxelLighting.test.ts`)
1. **Byte packing**: Every `(sun, torch)` pair in `0..15 × 0..15` round-trips cleanly via `packLight` / `getSunLight` / `getTorchLight` without cross-channel corruption.
2. **Sunlight occlusion**: Open sky column at `y = 45` gets `sun = 15`; sealed underground chamber at `y = 15` gets `sun = 0`; carving a shaft connecting surface to chamber fills the chamber with `sun > 0` via `recomputeLightAround`.
3. **Illuminator exact 7-voxel radius**: Placing `addLightSource(world, 32, 20, 32, 14)` in open air produces `torch = 14` at distance `0`, `12` at distance `1`, ..., `2` at distance `6`, `0` at distance `7`.
4. **Performance benchmark**: `addLightSource` and `recomputeLightAround` each complete in `< 1.5ms` average over `20` iterations.

---

## T1.4 — Marching Cubes Tables & Mesher (`src/engine/marchingCubesTables.ts`, `src/engine/marchingCubes.ts`)

### Dependencies
- `src/types/game.ts` (`ChapterStratumPalette`)
- `src/data/strata.ts` (`STRATUM_NUMERIC_ID`)
- `src/engine/voxelWorld.ts` (`VoxelWorld`, `WORLD_W`, `WORLD_H`, `WORLD_D`, `ISO_LEVEL`, `chunkKey`)
- `src/engine/voxelLighting.ts` (`sampleLightAt`)

### `src/engine/marchingCubesTables.ts`
- `export const EDGE_TABLE: Int32Array` (length `256`, standard Paul Bourke 12-bit edge mask).
- `export const TRI_TABLE: Int8Array` (flat length `256 * 16 = 4096`, each 16-slot row terminated by `-1`).
- `export const CORNER_OFFSETS: readonly [number, number, number][]` (exact Paul Bourke corner ordering):
  - `0: [0,0,0]`, `1: [1,0,0]`, `2: [1,1,0]`, `3: [0,1,0]`
  - `4: [0,0,1]`, `5: [1,0,1]`, `6: [1,1,1]`, `7: [0,1,1]`
- `export const EDGE_CORNERS: readonly [number, number][]`:
  - `0:[0,1], 1:[1,2], 2:[2,3], 3:[3,0], 4:[4,5], 5:[5,6], 6:[6,7], 7:[7,4], 8:[0,4], 9:[1,5], 10:[2,6], 11:[3,7]`.

### `src/engine/marchingCubes.ts` — Exact Exports & Signatures

```ts
export interface ChunkMeshData {
  chunkKey: number;
  cx: number;
  cy: number;
  cz: number;
  positions: Float32Array;
  normals: Float32Array;
  colors: Float32Array;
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

export function createPaletteLut(palette: ChapterStratumPalette): ChapterPaletteLut;

export function buildChunkMeshData(
  world: VoxelWorld,
  cx: number,
  cy: number,
  cz: number,
  paletteLut: ChapterPaletteLut
): ChunkMeshData;
```

### Scratch Buffer Sizing (`< 3ms` Rebuild, Zero Hot-Loop GC)
- Max cells per chunk: `16 × 16 × 16 = 4,096`.
- Max triangles per cell: `5` → max vertices per cell: `15`.
- Max vertices per chunk: `4,096 × 15 = 61,440` → `184,320` floats per attribute.
- Pre-allocated module-level buffers:
  ```ts
  const MAX_FLOATS = 16 * 16 * 16 * 15 * 3; // 184,320 floats (~737 KB each)
  const SCRATCH_POS = new Float32Array(MAX_FLOATS);
  const SCRATCH_NORM = new Float32Array(MAX_FLOATS);
  const SCRATCH_COL = new Float32Array(MAX_FLOATS);

  const CELL_DENSITY = new Float32Array(8);
  const CELL_MAT = new Uint8Array(8);
  const EDGE_POS = new Float32Array(12 * 3);
  const EDGE_NORM = new Float32Array(12 * 3);
  const EDGE_COL = new Float32Array(12 * 3);
  ```
- End of `buildChunkMeshData`: slice exact `vertexCount * 3` length (`SCRATCH_POS.slice(0, floatCount)`, etc.) — zero per-cell/per-vertex heap allocations.

### Seam-Free 17×17×17 Iteration, Winding & Vertex Shading
1. **Cell Loop Bounds**:
   - `ox = cx * 16`, `oy = cy * 16`, `oz = cz * 16`.
   - `maxLx = Math.min(16, WORLD_W - 1 - ox)` (`16` for `cx = 0,1,2`; `15` for `cx = 3` so `wx + 1 <= 63`); identical for `Y` (`WORLD_H - 1 - oy`) and `Z` (`WORLD_D - 1 - oz`).
   - Chunk `0` samples corners `0..16`, chunk `1` samples `16..32`, chunk `2` samples `32..48`, chunk `3` samples `48..63` — exact shared seam coordinates with zero gaps.
2. **Fast Early-Out**:
   - Compute 8-bit `cubeIndex` (`bit i = CELL_DENSITY[i] >= ISO_LEVEL ? 1 << i : 0`).
   - `const edgeMask = EDGE_TABLE[cubeIndex]; if (edgeMask === 0) continue;`
3. **Edge Vertex Interpolation & Smooth Gradient Normals**:
   - Linearly interpolate vertex position `(vx, vy, vz)` along each active edge at `t = clamp((ISO_LEVEL - d0) / (d1 - d0), 0, 1)`.
   - Compute smooth grid gradients at `c0` and `c1` via central differences `gx = d(x-1) - d(x+1)` (pointing solid → air), lerp by `t`, normalize → `(nx, ny, nz)` (fallback `[0, 1, 0]`).
4. **Vertex Color & Stratum Veining (`SKILL.md §3`)**:
   - Pick material code `mat` from the solid corner on the edge (`d0 >= ISO_LEVEL ? CELL_MAT[c0] : CELL_MAT[c1]`, fallback to first solid corner).
   - Base `[br, bg, bb]` from `paletteLut.baseRgb[mat * 3 .. mat * 3 + 2]`.
   - Procedural stratum micro-accent:
     - `mat === STRATUM_NUMERIC_ID.sealed_monolith`: cyan vein factor `v = (Math.sin(vx * 1.9 + vy * 2.3 + vz * 1.7) * 0.5 + 0.5) ** 6`, blend toward `paletteLut.monolithVeinRgb` by `v * 0.55`.
     - `mat === STRATUM_NUMERIC_ID.preservation_clay`: subtle gold glint `g = (Math.sin(vx * 3.1 - vz * 2.7) * 0.5 + 0.5) ** 4`, blend toward `paletteLut.clayGlintRgb` by `g * 0.35`.
   - Sample `[sun, torch] = sampleLightAt(world, vx, vy, vz, nx, ny, nz)`.
   - Apply lighting tint (`SKILL.md §3`):
     - `lr = Math.min(1.0, 0.05 + sun * 0.85 + torch * 1.00)`
     - `lg = Math.min(1.0, 0.05 + sun * 0.92 + torch * 0.72)`
     - `lb = Math.min(1.0, 0.05 + sun * 1.00 + torch * 0.35)`
     - Output `[br * lr, bg * lg, bb * lb]`.
5. **Triangle Winding Verification**:
   - Emit triangles with outward CCW winding for WebGL `THREE.FrontSide` culling — explicitly verified by unit test asserting `dot(cross(v1 - v0, v2 - v0), avgVertexNormal) > 0`.

### Vitest Test Cases (`src/engine/__tests__/marchingCubes.test.ts`)
1. **Empty & fully solid chunks**: All-air and all-solid chunks both return `vertexCount === 0`.
2. **Valid geometry & outward winding**: Solid sphere centered at `(8, 8, 8)` with `r = 4` produces `vertexCount > 0`, `vertexCount % 3 === 0`, zero `NaN` in positions/normals/colors, all normals unit length (`|len - 1| < 1e-3`), and `> 95%` of triangles satisfy `dot(faceNormal, avgVertexNormal) > 0`.
3. **Zero chunk seams (`L005`)**: Carve a tunnel crossing `x = 16` across chunks `(0,1,1)` and `(1,1,1)`; verify every boundary vertex with `x === 16.0` in chunk `0` has a matching vertex at `(16.0, y, z)` in chunk `1` (within `1e-4`).
4. **Performance benchmark (`< 3ms`)**: Build a complex noise-filled chunk (`16×16×16`) 10 times; assert warm average `< 3.0 ms`.

---

## T1.5 — Procedural Site Generator (`src/engine/siteGenerator.ts`)

### Dependencies
- `src/types/game.ts` (`BuriedChest`, `ChapterId`, `ChestTier`, `StratumId`, `Vec3Tuple`)
- `src/data/chapters.ts` (`CHAPTERS_BY_ID`, `getChapter`)
- `src/data/dropTables.ts` (`CHEST_INTEGRITY_RULES`, `CHEST_TIER_DROP_TABLES`)
- `src/engine/prng.ts` (`mulberry32`, `hashSeed`, `createNoise3D`, `randRange`)
- `src/engine/voxelWorld.ts` (`VoxelWorld`, `WORLD_W`, `WORLD_H`, `WORLD_D`)
- `src/engine/voxelLighting.ts` (`computeInitialSunlight`)

### Shared Surface Camp & Shaft Coordinate Contract (Synced with M3 `CampScene` & M4 `MuseumScene`)
All vertical surface positions derive dynamically from `const surfaceY = chapter.depthConfig.surfaceY` (`43` in `src/data/chapters.ts` for all 3 chapters):

- **Camp Plateau:** Flat terrain at `y = surfaceY` (`43`) across `x ∈ [18..46]`, `z ∈ [6..36]`.
- **Camp Center:** `[32, surfaceY, 20]` (Camp auto-recharge zone: `distXZ <= 18.0m` AND `y >= surfaceY - 1.5`).
- **Player Spawn:** `[32, surfaceY + 0.2, 22]` (standing on plateau facing `+Z` toward Base Camp stations & glowing mine shaft arch).
- **Cave Entrance Shaft:** `[32, surfaceY, 32]` (descending walkable ramp sloping south-downward into the underground cavern).
- **Museum Archway:** `[32, surfaceY, 10]` (north side of plateau leading into `MuseumScene` floor at `y = surfaceY`).

### Exact Exports & Function Signatures

```ts
export const CAMP_CENTER_XZ: readonly [number, number] = [32, 20];
export const PLAYER_SPAWN_XZ: readonly [number, number] = [32, 22];
export const CAVE_ENTRANCE_XZ: readonly [number, number] = [32, 32];
export const CAMP_ZONE_RADIUS_M = 18.0;

export interface GeneratedSite {
  world: VoxelWorld;
  chests: BuriedChest[];
  surfaceY: number;
  spawnPoint: Vec3Tuple;
  campCenter: Vec3Tuple;
  entrancePoint: Vec3Tuple;
}

export function generateSite(chapterId: ChapterId, seed: number): GeneratedSite;
export function isInCampZone(pos: readonly [number, number, number], surfaceY: number): boolean;
```

### Generation Pipeline (100% Deterministic for `(chapterId, seed)`)
1. **Load Chapter Config**:
   - `const chapter = getChapter(chapterId);` (`CHAPTERS_BY_ID[chapterId]`).
   - Read all depth parameters directly from `const cfg = chapter.depthConfig`:
     - `surfaceY` (`43`), `bedrockMaxY` (`2`), `alluvialMinY` (`34/35/36`), `rammedEarthMinY` (`23/24/25`), `limestoneMinY` (`11/12/13`), `horizonNoiseAmplitude` (`2.5/2.8/3.0`), `chestCounts` (`{ common_chest, rare_chest, royal_chest }`, total `16–17`), `minChestSpacingM` (`8`).
   - Initialize `world = new VoxelWorld(chapterId, seed, cfg.surfaceY)`.
2. **Create Independent Seeded Streams**:
   - `strataNoise = createNoise3D(hashSeed(seed, 101))`
   - `caveNoise = createNoise3D(hashSeed(seed, 202))`
   - `chestRng = mulberry32(hashSeed(seed, 303))`
3. **Base Density & 4-Layer Geological Stratification**:
   - Surface height `groundY(x, z)`:
     - Inside camp plateau (`x ∈ [18..46] && z ∈ [6..36]`): `groundY = cfg.surfaceY`.
     - Outside plateau: smooth blend to rolling rim `cfg.surfaceY + strataNoise.fbm(x * 0.06, 0, z * 0.06, 2) * 1.8` clamped `[cfg.surfaceY - 1.5, cfg.surfaceY + 2.0]`.
   - Smooth surface density: `density = clamp(groundY - y + 0.5, 0, 1)`.
   - Assign `StratumId` for solid voxels (`density >= 0.5`) using `warpedY = y + strataNoise.fbm(x * 0.08, y * 0.08, z * 0.08, 3) * cfg.horizonNoiseAmplitude`:
     - `y < cfg.bedrockMaxY` (`y = 0, 1`): `'bedrock'`.
     - `warpedY >= cfg.alluvialMinY`: `'alluvial_sand'`.
     - `warpedY >= cfg.rammedEarthMinY`: `'rammed_earth'`.
     - `warpedY >= cfg.limestoneMinY`: `'ancient_limestone'`.
     - Else: `'sealed_monolith'`.
4. **Walkable Cave Entrance Ramp & Starter Cavern**:
   - Carve a wide walkable descending tunnel (`radius = 2.6m`) along a spline from `[32, cfg.surfaceY, 32]` down to `[32, cfg.rammedEarthMinY + 6, 49]` (slope ~33°, easily walkable without ladder), opening into a starter arrival cavern (`radius = 3.6m`) with 2 short exploratory side pockets exposing `alluvial_sand` and `rammed_earth`.
5. **Organic Underground Cave Pockets**:
   - For `y ∈ [cfg.bedrockMaxY + 3 .. cfg.alluvialMinY + 2]` and `x, z ∈ [5..58]` (excluding cylinder beneath Camp plateau at `y >= cfg.alluvialMinY`):
     - Evaluate `n = caveNoise.fbm(x * 0.075, y * 0.09, z * 0.075, 3)`.
     - Where `n > 0.44`, carve smoothly via `Math.min(density, clamp((0.52 - n) / 0.08, 0, 1))`, clearing `material` to `air` when `< 0.5`.
6. **3-Tier Buried Chest Placement Constraints**:
   - Place exact counts from `cfg.chestCounts` (`dong_son`: `7/6/3 = 16`, `cham_pa`: `6/6/4 = 16`, `imperial_citadel`: `5/7/5 = 17`), iterating `royal_chest` → `rare_chest` → `common_chest` (tightest stratum first).
   - Target stratum for each tier read from `CHEST_TIER_DROP_TABLES[tier].targetStratum` (`rammed_earth` / `ancient_limestone` / `sealed_monolith`).
   - Rejection-sampling constraints (up to `500` random attempts per chest, then deterministic grid scan fallback):
     1. Edge margin: `x ∈ [6..57]`, `z ∈ [6..57]`, `y >= cfg.bedrockMaxY + 2`.
     2. Solid burial: `world.sampleDensity(px, py, pz) >= 0.85` (inside solid rock, not floating in cave air).
     3. Matching stratum: `world.getStratumAt(px, py, pz) === targetStratum`.
     4. Separation: 3D Euclidean distance to every already-placed chest `>= cfg.minChestSpacingM` (`8.0m`, `distSq >= 64`).
     5. Ramp clearance: distance to entrance ramp & spawn `>= 3.0m`.
   - **Preservation Clay Shell**: Paint solid sphere `world.paintSphere(px, py, pz, CHEST_INTEGRITY_RULES.clayShellRadiusM, 'preservation_clay')` (`r = 1.2m`) around every placed chest.
   - Create `BuriedChest`: `{ id: `chest_${seed}_${idx}`, tier, position: [px, py, pz], clayRemaining: CHEST_INTEGRITY_RULES.initialClay, integrity: CHEST_INTEGRITY_RULES.initialIntegrity, bufferTriggered: false, extracted: false }`.
7. **Initial Sunlight & Dirty Flags**:
   - Call `computeInitialSunlight(world)` and `world.markAllChunksDirty()`.

### Vitest Test Cases (`src/engine/__tests__/siteGenerator.test.ts`)
1. **10-seed & 3-chapter invariant**: Across 10 seeds (`1..10`) × all 3 chapters (`dong_son`, `cham_pa`, `imperial_citadel`):
   - Exact tier counts match `chapter.depthConfig.chestCounts` (total `16–17`, strictly within `14–18`).
   - Pairwise 3D distance between all chests `>= chapter.depthConfig.minChestSpacingM` (`8.0m`).
   - Every chest center voxel has `material === STRATUM_NUMERIC_ID.preservation_clay`.
   - Bedrock layer `y < chapter.depthConfig.bedrockMaxY` is 100% solid `bedrock`.
2. **Walkable entrance guarantee**: Sample points along the entrance ramp from `spawnPoint` through `entrancePoint` down to the starter cavern have `sampleDensity < 0.5` and `sunLight > 0`.
3. **Full determinism**: Generating `('dong_son', 999)` twice produces identical chest coordinates and identical `density` / `material` buffers.

---

## T1.6 — FPS Smooth-Voxel Physics, Auto-Step & Ladder State Machine (`src/engine/fpsPhysics.ts`)

### Dependencies
- `src/types/game.ts` (`PlacedLadder`, `Vec3Tuple`)
- `src/data/equipment.ts` (`EMERGENCY_RETREAT_HOLD_SEC`)
- `src/engine/voxelWorld.ts` (`VoxelWorld`, `ISO_LEVEL`, `WORLD_W`, `WORLD_D`)

### Exact Constants, Types & Function Signatures

```ts
export const PLAYER_RADIUS = 0.35;          // m
export const PLAYER_HEIGHT = 1.70;          // m
export const PLAYER_EYE_HEIGHT = 1.52;      // m
export const AUTO_STEP_MAX = 0.60;          // m (spec.md §1.2)
export const GRAVITY = -20.0;               // m/s²
export const JUMP_VELOCITY = 7.2;           // m/s
export const WALK_SPEED = 4.6;              // m/s
export const SPRINT_SPEED = 6.2;            // m/s
export const SLOW_SPEED = 2.8;              // m/s (precision walk while holding Trowel)
export const LADDER_CLIMB_SPEED = 3.2;      // m/s (SKILL.md §4)
export const LADDER_ATTACH_RADIUS = 0.65;   // m
export const MAX_PHYSICS_DT = 0.05;         // s (fixed-timestep clamp)
// Recall hold duration imported from src/data/equipment.ts: EMERGENCY_RETREAT_HOLD_SEC (1.5s)

export interface PlayerPhysicsState {
  position: Vec3Tuple;                      // Foot position (x, y, z)
  velocity: Vec3Tuple;                      // (vx, vy, vz)
  yaw: number;                              // Radians
  pitch: number;                            // Radians clamped [-1.48, 1.48]
  grounded: boolean;
  onLadder: boolean;
  activeLadderId: string | null;
  ladderDetachCooldown: number;
  recallHoldTime: number;                   // 0..1.5s while [H] held
}

export interface PlayerMoveInput {
  forward: number;                          // -1..1 (W=+1, S=-1)
  right: number;                            // -1..1 (D=+1, A=-1)
  jump: boolean;                            // Space
  sprint: boolean;                          // Shift
  holdingTrowel: boolean;                   // Slows speed while brushing clay
  recallHeld: boolean;                      // H
}

export interface PhysicsStepResult {
  state: PlayerPhysicsState;
  recalledToCamp: boolean;
  recallProgress: number;                   // 0..1
  landedImpactSpeed: number;                // > 0 on touchdown frame
}

export function createInitialPhysicsState(spawnPoint: readonly [number, number, number]): PlayerPhysicsState;

/** Tests 3 capsule rings (foot/waist/head × 8 points at r=0.35) + top/bottom centers against density >= 0.5. */
export function collidesCapsule(world: VoxelWorld, x: number, y: number, z: number): boolean;

/** Advances player physics by dt (clamped to <= 0.05s, sub-stepped if > 1/60s). */
export function stepFpsPhysics(
  state: PlayerPhysicsState,
  input: PlayerMoveInput,
  dt: number,
  world: VoxelWorld,
  ladders: readonly PlacedLadder[],
  spawnPoint: readonly [number, number, number]
): PhysicsStepResult;
```

### Detailed Collision, Auto-Step & Ladder Logic
1. **Capsule Collision (`collidesCapsule`)**:
   - World clamp: `x < 1.2 || x > WORLD_W - 1.2 || z < 1.2 || z > WORLD_D - 1.2 || y < 2.0` → `true`.
   - 3 horizontal rings at `yOffsets = [0.20, 0.85, 1.55]` × 8 precomputed circle offsets at `r = PLAYER_RADIUS` (`0.35m`) + top center `(x, y + 1.68, z)` + bottom center `(x, y + 0.04, z)` = 26 `sampleDensity` checks (`< 0.02ms`).
2. **Axis-Separated Move + Auto-Step (`<= 0.60m`)**:
   - Compute horizontal direction from `yaw` (`forwardDir = [-sin(yaw), -cos(yaw)]`, `rightDir = [cos(yaw), -sin(yaw)]`), normalized when diagonal length `> 1`.
   - Speed: `holdingTrowel ? SLOW_SPEED : (sprint ? SPRINT_SPEED : WALK_SPEED)`.
   - **Move X**: test `(x + dx, y, z)`. If blocked and `(grounded || vy <= 0.5)`: test ascending `s ∈ [0.15, 0.30, 0.45, 0.60]`. On first free `s`, accept `x += dx` and snap `y` down in `0.05m` steps to exact ledge surface (`grounded = true`).
   - **Move Z**: identical logic with `0.60m` auto-step.
   - **Move Y**: jump if `grounded && input.jump`; integrate gravity `vy += GRAVITY * subDt`; test `ny = y + vy * subDt`; on downward impact binary-search (6 iterations) to snap flush onto surface (`grounded = true`, `vy = 0`).
3. **Ladder State Machine (`PlacedLadder` using `ladder.heightM`)**:
   - Each `PlacedLadder` (`src/types/game.ts`) has `{ id, position: [lx, ly, lz], normal: [nx, ny, nz], heightM: 3.0, placedAt }`.
   - **Attach (`ladderDetachCooldown <= 0`)**: horizontal distance `hypot(x - lx, z - lz) < LADDER_ATTACH_RADIUS` (`0.65m`) AND `y >= ly - 0.3` AND `y <= ly + ladder.heightM + 0.15`. Sets `onLadder = true`, `activeLadderId = ladder.id`, `vy = 0`, `grounded = false`.
   - **While On Ladder**:
     - Gravity `= 0`.
     - Vertical climb: `(input.forward > 0 || input.jump) ? LADDER_CLIMB_SPEED : (input.forward < 0 ? -LADDER_CLIMB_SPEED : 0)` (scaled `0.65×` if `input.sprint` held per `spec.md §1.2`).
     - **Top-out assist**: if `y >= ly + ladder.heightM - 0.15` and climbing up, nudge onto top ledge `(x - nx * 0.45, y + 0.25, z - nz * 0.45)` if clear and detach.
     - **Jump-off detach**: `input.jump && input.forward < 0` pushes outward `normal * 3.2`, `vy = 4.2`, `ladderDetachCooldown = 0.25`.
     - **Bottom/Side detach**: if `y < ly - 0.35` or horizontal distance `> 0.75`, clear `onLadder`.
4. **Emergency Recall (`[H]` Hold `EMERGENCY_RETREAT_HOLD_SEC = 1.5s`)**:
   - Accumulate `recallHoldTime += dt` while `input.recallHeld`.
   - When `recallHoldTime >= EMERGENCY_RETREAT_HOLD_SEC`: teleport `position = [...spawnPoint]`, zero `velocity`, clear `onLadder`, reset `recallHoldTime = 0`, return `recalledToCamp = true`.
   - Releasing early resets `recallHoldTime = 0`.

### Vitest Test Cases (`src/engine/__tests__/fpsPhysics.test.ts`)
1. **Gravity & floor landing**: Spawn player `2m` above flat solid floor at `y = 20`; step `60` ticks (`dt = 1/60`); assert `grounded === true`, `y ≈ 20.0..20.1`, never falls through floor.
2. **Solid wall blocking**: Walk into vertical rock wall; assert player stops cleanly outside `wall - PLAYER_RADIUS`.
3. **Auto-step `<= 0.6m` vs blocked `> 0.6m`**:
   - Step height `0.5m` ahead: walking forward climbs smoothly onto ledge (`y` increases `~0.5m`).
   - Step height `1.2m` ahead: walking forward without jumping is blocked.
4. **Ladder climb up, climb down & top-out**: Place `PlacedLadder` (`heightM = 3.0`) on shaft wall; enter shaft, hold `forward = 1` for `1.2s`; assert `onLadder === true` and `y` rises `>= 2.5m`; hold `forward = -1` and assert `y` descends cleanly.
5. **Emergency recall `[H]`**: Hold `recallHeld = true` for `1.0s` → `recalledToCamp === false`, `recallProgress ≈ 0.667`; hold another `0.6s` → `recalledToCamp === true` and `position` equals `spawnPoint`. Releasing early resets `recallHoldTime = 0`.

---

## M1 Verification Gate Checklist

Before marking M1 complete in [TASK.md](../TASK.md):
- [ ] `npx tsc --noEmit` — 0 TypeScript errors (`strict: true`, `noUnusedLocals: true`).
- [ ] `npx vitest run` — 100% pass across `prng.test.ts`, `voxelWorld.test.ts`, `voxelLighting.test.ts`, `marchingCubes.test.ts`, `siteGenerator.test.ts`, `fpsPhysics.test.ts`.
- [ ] Static import audit: zero imports of `three`, `@react-three/*`, `window`, or `document` inside `src/engine/`.
- [ ] Marching Cubes benchmark `< 3ms` per `16³` chunk; local lighting update `< 1.5ms`.

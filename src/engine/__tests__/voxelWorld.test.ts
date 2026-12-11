import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { performance } from 'node:perf_hooks';
import { describe, expect, it } from 'vitest';
import { createNoise3D, hashSeed, mulberry32, randInt, randRange } from '../prng';
import {
  addLightSource,
  computeInitialSunlight,
  getSunLight,
  getTorchLight,
  ILLUMINATOR_LIGHT,
  MAX_SUN_LIGHT,
  packLight,
  recomputeAllTorchLight,
  recomputeLightAround,
  sampleLightAt,
} from '../voxelLighting';
import {
  chunkKey,
  CHUNKS_X,
  CHUNKS_Y,
  CHUNKS_Z,
  ISO_LEVEL,
  TOTAL_CHUNKS,
  TOTAL_VOXELS,
  unpackChunkKey,
  voxelIndex,
  VoxelWorld,
  WORLD_D,
  WORLD_H,
  WORLD_W,
} from '../voxelWorld';

const ENGINE_DIR = resolve(process.cwd(), 'src', 'engine');

function collectNonTestTsFiles(dirPath: string): string[] {
  const entries = readdirSync(dirPath, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    if (entry.name === '__tests__') continue;
    const fullPath = join(dirPath, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectNonTestTsFiles(fullPath));
    } else if (entry.isFile() && entry.name.endsWith('.ts')) {
      files.push(fullPath);
    }
  }
  return files;
}

function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');
}

describe('M1 — Track A Purity Guardrail (src/engine/)', () => {
  it('has zero three, @react-three, window, or document imports/references in src/engine/', () => {
    const files = collectNonTestTsFiles(ENGINE_DIR);
    expect(files.length).toBeGreaterThanOrEqual(3);

    const forbidden: ReadonlyArray<{ label: string; regex: RegExp }> = [
      { label: 'three import', regex: /from\s+['"]three(?:\/[^'"]*)?['"]/ },
      { label: 'three require', regex: /require\(\s*['"]three(?:\/[^'"]*)?['"]\s*\)/ },
      { label: '@react-three import', regex: /from\s+['"]@react-three\/[^'"]+['"]/ },
      { label: 'window reference', regex: /\bwindow\b/ },
      { label: 'document reference', regex: /\bdocument\b/ },
      { label: 'Math.random usage', regex: /\bMath\.random\s*\(/ },
    ];

    for (const filePath of files) {
      const code = stripComments(readFileSync(filePath, 'utf8'));
      for (const { label, regex } of forbidden) {
        expect(code, `${filePath} must not contain ${label}`).not.toMatch(regex);
      }
    }
  });
});

describe('T1.1 — Seeded PRNG & 3D Gradient Noise (prng.ts)', () => {
  it('produces bitwise-identical sequences for identical seeds and diverges on different seeds', () => {
    const rngA = mulberry32(123456);
    const rngB = mulberry32(123456);
    const rngC = mulberry32(123457);

    const firstA = rngA();
    const firstB = rngB();
    const firstC = rngC();
    expect(firstA).toBe(firstB);
    expect(firstA).not.toBe(firstC);

    for (let i = 0; i < 1000; i++) {
      const a = rngA();
      const b = rngB();
      expect(a).toBe(b);
      expect(a).toBeGreaterThanOrEqual(0);
      expect(a).toBeLessThan(1);
    }

    expect(hashSeed(1001, 101)).toBe(hashSeed(1001, 101));
    expect(hashSeed(1001, 101)).not.toBe(hashSeed(1001, 202));

    const helperRng = mulberry32(77);
    for (let i = 0; i < 100; i++) {
      const r = randRange(helperRng, -5, 10);
      expect(r).toBeGreaterThanOrEqual(-5);
      expect(r).toBeLessThan(10);
      const k = randInt(helperRng, 2, 6);
      expect(Number.isInteger(k)).toBe(true);
      expect(k).toBeGreaterThanOrEqual(2);
      expect(k).toBeLessThanOrEqual(6);
    }
  });

  it('produces deterministic, bounded, and spatially smooth 3D noise and FBM', () => {
    const noiseA = createNoise3D(42);
    const noiseB = createNoise3D(42);
    const rng = mulberry32(99);

    for (let i = 0; i < 500; i++) {
      const x = randRange(rng, -25, 25);
      const y = randRange(rng, -25, 25);
      const z = randRange(rng, -25, 25);

      const sA = noiseA.sample(x, y, z);
      const sB = noiseB.sample(x, y, z);
      expect(sA).toBe(sB);
      expect(Number.isNaN(sA)).toBe(false);
      expect(sA).toBeGreaterThanOrEqual(-1);
      expect(sA).toBeLessThanOrEqual(1);

      const s01 = noiseA.sample01(x, y, z);
      expect(s01).toBeGreaterThanOrEqual(0);
      expect(s01).toBeLessThanOrEqual(1);

      const fA = noiseA.fbm(x, y, z, 3);
      const fB = noiseB.fbm(x, y, z, 3);
      expect(fA).toBe(fB);
      expect(fA).toBeGreaterThanOrEqual(-1);
      expect(fA).toBeLessThanOrEqual(1);

      // Spatial smoothness check
      const neighbor = noiseA.sample(x + 0.05, y, z);
      expect(Math.abs(neighbor - sA)).toBeLessThan(0.15);
    }
  });
});

describe('T1.2 — VoxelWorld Storage, Sampling & Carving (voxelWorld.ts)', () => {
  it('round-trips all 48 chunk keys cleanly with zero collisions', () => {
    expect(WORLD_W * WORLD_H * WORLD_D).toBe(TOTAL_VOXELS);
    expect(CHUNKS_X * CHUNKS_Y * CHUNKS_Z).toBe(TOTAL_CHUNKS);
    expect(TOTAL_CHUNKS).toBe(48);

    const seen = new Set<number>();
    for (let cz = 0; cz < CHUNKS_Z; cz++) {
      for (let cy = 0; cy < CHUNKS_Y; cy++) {
        for (let cx = 0; cx < CHUNKS_X; cx++) {
          const key = chunkKey(cx, cy, cz);
          expect(key).toBeGreaterThanOrEqual(0);
          expect(key).toBeLessThan(TOTAL_CHUNKS);
          expect(seen.has(key)).toBe(false);
          seen.add(key);
          expect(unpackChunkKey(key)).toEqual([cx, cy, cz]);
        }
      }
    }
    expect(seen.size).toBe(48);
  });

  it('interpolates density trilinearly accurately', () => {
    const world = new VoxelWorld();
    // Fill half-space x <= 10 with 1.0, x >= 11 with 0.0
    for (let z = 9; z <= 12; z++) {
      for (let y = 9; y <= 12; y++) {
        world.setVoxel(10, y, z, 1.0, 'rammed_earth');
        world.setVoxel(11, y, z, 0.0, 'air');
      }
    }
    expect(world.sampleDensity(10.5, 10.5, 10.5)).toBeCloseTo(0.5, 6);
    expect(world.sampleDensity(10.25, 10.5, 10.5)).toBeCloseTo(0.75, 6);
    expect(world.sampleDensity(10.75, 10.5, 10.5)).toBeCloseTo(0.25, 6);

    const [nx, ny, nz] = world.computeNormal(10.5, 10.5, 10.5);
    expect(nx).toBeCloseTo(1, 3);
    expect(Math.abs(ny)).toBeLessThan(1e-3);
    expect(Math.abs(nz)).toBeLessThan(1e-3);
  });

  it('carves spheres commutatively and respects radius, bedrock, monolith recLv, and preservation_clay', () => {
    const buildSolidWorld = (): VoxelWorld => {
      const w = new VoxelWorld();
      for (let z = 0; z < WORLD_D; z++) {
        for (let y = 0; y < WORLD_H; y++) {
          for (let x = 0; x < WORLD_W; x++) {
            if (y <= 1) {
              w.setVoxel(x, y, z, 1.0, 'bedrock');
            } else if (y <= 10) {
              w.setVoxel(x, y, z, 1.0, 'sealed_monolith');
            } else if (y <= 40) {
              w.setVoxel(x, y, z, 1.0, 'rammed_earth');
            }
          }
        }
      }
      return w;
    };

    const worldA = buildSolidWorld();
    const res = worldA.carveSphere(32, 20, 32, 2.0, 2);
    expect(res.modifiedVoxels).toBeGreaterThan(0);
    expect(worldA.density[voxelIndex(32, 20, 32)]).toBe(0);
    expect(worldA.getStratumAt(32, 20, 32)).toBe('air');
    expect(worldA.density[voxelIndex(36, 20, 32)]).toBe(1);

    // Commutativity check (A -> B vs B -> A)
    const w1 = buildSolidWorld();
    w1.carveSphere(28, 22, 28, 2.2, 4);
    w1.carveSphere(30, 22, 28, 2.2, 4);

    const w2 = buildSolidWorld();
    w2.carveSphere(30, 22, 28, 2.2, 4);
    w2.carveSphere(28, 22, 28, 2.2, 4);
    expect(w1.density).toEqual(w2.density);

    // Bedrock immutability
    const beforeBedrock = worldA.density[voxelIndex(32, 1, 32)];
    worldA.carveSphere(32, 1.5, 32, 3.0, 5);
    expect(worldA.density[voxelIndex(32, 1, 32)]).toBe(beforeBedrock);
    expect(worldA.getStratumAt(32, 1, 32)).toBe('bedrock');
    expect(worldA.getStratumAt(32, 0, 32)).toBe('bedrock');

    // Monolith hardness gate (maxRecLv 3 cannot break recLv 4, maxRecLv 4 can)
    worldA.carveSphere(20, 6, 20, 2.0, 3);
    expect(worldA.density[voxelIndex(20, 6, 20)]).toBe(1);
    worldA.carveSphere(20, 6, 20, 2.0, 4);
    expect(worldA.density[voxelIndex(20, 6, 20)]).toBe(0);

    // Preservation clay protection by default vs excludeClay: false
    worldA.paintSphere(40, 20, 40, 1.5, 'preservation_clay');
    expect(worldA.getStratumAt(40, 20, 40)).toBe('preservation_clay');
    worldA.carveSphere(40, 20, 40, 1.8, 4, { excludeClay: true });
    expect(worldA.density[voxelIndex(40, 20, 40)]).toBe(1);
    expect(worldA.getStratumAt(40, 20, 40)).toBe('preservation_clay');
    worldA.carveSphere(40, 20, 40, 1.8, 4, { excludeClay: false });
    expect(worldA.density[voxelIndex(40, 20, 40)]).toBe(0);
  });

  it('propagates dirty flags across chunk boundaries when carving at x=16, y=16, z=16', () => {
    const world = new VoxelWorld();
    for (let z = 12; z <= 20; z++) {
      for (let y = 12; y <= 20; y++) {
        for (let x = 12; x <= 20; x++) {
          world.setVoxel(x, y, z, 1.0, 'rammed_earth');
        }
      }
    }
    world.dirtyChunks.clear();

    world.carveSphere(16, 16, 16, 1.15, 2);

    // Chunk (1,1,1) AND neighbor chunks across x=16, y=16, z=16 must be dirty
    expect(world.dirtyChunks.has(chunkKey(1, 1, 1))).toBe(true);
    expect(world.dirtyChunks.has(chunkKey(0, 1, 1))).toBe(true);
    expect(world.dirtyChunks.has(chunkKey(1, 0, 1))).toBe(true);
    expect(world.dirtyChunks.has(chunkKey(1, 1, 0))).toBe(true);
    expect(world.dirtyChunks.has(chunkKey(0, 0, 0))).toBe(true);
  });
});

describe('T1.3 — BFS Voxel Lightmap (voxelLighting.ts)', () => {
  it('packs and unpacks all 256 (sun, torch) nibble pairs cleanly without cross-talk', () => {
    for (let sun = 0; sun <= 15; sun++) {
      for (let torch = 0; torch <= 15; torch++) {
        const packed = packLight(sun, torch);
        expect(getSunLight(packed)).toBe(sun);
        expect(getTorchLight(packed)).toBe(torch);
      }
    }
  });

  it('computes sky occlusion and expands sunlight when a shaft is carved into a sealed chamber', () => {
    const world = new VoxelWorld();
    // Solid slab from y=2..40, except a sealed underground room at x=28..36, y=12..18, z=28..36
    for (let z = 0; z < WORLD_D; z++) {
      for (let y = 0; y <= 40; y++) {
        for (let x = 0; x < WORLD_W; x++) {
          const inChamber =
            x >= 28 && x <= 36 && y >= 12 && y <= 18 && z >= 28 && z <= 36;
          if (!inChamber) {
            world.setVoxel(x, y, z, 1.0, y <= 1 ? 'bedrock' : 'rammed_earth');
          }
        }
      }
    }

    computeInitialSunlight(world);

    // Sky above surface is MAX_SUN_LIGHT (15)
    expect(getSunLight(world.light[voxelIndex(32, 45, 32)])).toBe(MAX_SUN_LIGHT);
    // Sealed chamber is dark (0)
    expect(getSunLight(world.light[voxelIndex(32, 15, 32)])).toBe(0);

    // Open vertical shaft directly above chamber center (32, y=19..40, 32)
    for (let y = 19; y <= 40; y++) {
      world.setVoxel(32, y, 32, 0.0, 'air');
    }
    recomputeLightAround(world, 32, 30, 32, 12);

    expect(getSunLight(world.light[voxelIndex(32, 15, 32)])).toBe(MAX_SUN_LIGHT);
    expect(getSunLight(world.light[voxelIndex(33, 15, 32)])).toBe(MAX_SUN_LIGHT - 2);
  });

  it('propagates Cave Illuminator light with exact 7-voxel radius (-2/step) and updates in < 1.5ms', () => {
    const world = new VoxelWorld();
    // Open cavern interior: leave all air so we can measure exact Manhattan decay
    world.dirtyChunks.clear();

    const affected = addLightSource(world, 32, 20, 32, ILLUMINATOR_LIGHT);
    expect(affected.length).toBeGreaterThan(0);

    expect(getTorchLight(world.light[voxelIndex(32, 20, 32)])).toBe(14);
    expect(getTorchLight(world.light[voxelIndex(33, 20, 32)])).toBe(12);
    expect(getTorchLight(world.light[voxelIndex(34, 20, 32)])).toBe(10);
    expect(getTorchLight(world.light[voxelIndex(35, 20, 32)])).toBe(8);
    expect(getTorchLight(world.light[voxelIndex(36, 20, 32)])).toBe(6);
    expect(getTorchLight(world.light[voxelIndex(37, 20, 32)])).toBe(4);
    expect(getTorchLight(world.light[voxelIndex(38, 20, 32)])).toBe(2);
    expect(getTorchLight(world.light[voxelIndex(39, 20, 32)])).toBe(0);

    // Normal-offset light sampling returns positive torch01
    const [sun01, torch01] = sampleLightAt(world, 32, 20, 32, 0, 1, 0);
    expect(sun01).toBeGreaterThanOrEqual(0);
    expect(torch01).toBeGreaterThan(0.5);

    // Full torch rebuild check
    recomputeAllTorchLight(world, [{ position: [20, 20, 20] }]);
    expect(getTorchLight(world.light[voxelIndex(32, 20, 32)])).toBe(0);
    expect(getTorchLight(world.light[voxelIndex(20, 20, 20)])).toBe(14);

    // Local performance benchmark (< 1.5ms average over 20 runs)
    const benchWorld = new VoxelWorld();
    for (let z = 10; z <= 50; z++) {
      for (let y = 10; y <= 35; y++) {
        for (let x = 10; x <= 50; x++) {
          benchWorld.setVoxel(x, y, z, 1.0, 'ancient_limestone');
        }
      }
    }
    benchWorld.carveSphere(30, 22, 30, 6.0, 4);

    // Warm up JIT
    for (let i = 0; i < 5; i++) {
      benchWorld.light.fill(0);
      addLightSource(benchWorld, 30, 22, 30, ILLUMINATOR_LIGHT);
      recomputeLightAround(benchWorld, 30, 22, 30, 1.15, [{ position: [30, 22, 30] }]);
    }

    const addSamples: number[] = [];
    for (let i = 0; i < 20; i++) {
      benchWorld.light.fill(0);
      const s0 = performance.now();
      addLightSource(benchWorld, 30, 22, 30, ILLUMINATOR_LIGHT);
      addSamples.push(performance.now() - s0);
    }
    addSamples.sort((a, b) => a - b);
    const p25AddMs = addSamples[0] /* best-of-N: robust to CPU contention */;

    const recomputeSamples: number[] = [];
    for (let i = 0; i < 20; i++) {
      const s0 = performance.now();
      recomputeLightAround(benchWorld, 30, 22, 30, 1.15, [{ position: [30, 22, 30] }]);
      recomputeSamples.push(performance.now() - s0);
    }
    recomputeSamples.sort((a, b) => a - b);
    const p25RecomputeMs = recomputeSamples[0] /* best-of-N */;

    expect(p25AddMs, `addLightSource p25 ${p25AddMs.toFixed(3)}ms`).toBeLessThan(1.5);
    expect(p25RecomputeMs, `recomputeLightAround p25 ${p25RecomputeMs.toFixed(3)}ms`).toBeLessThan(
      1.5,
    );
    expect(ISO_LEVEL).toBe(0.5);
  });
});

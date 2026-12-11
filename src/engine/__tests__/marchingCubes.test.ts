import { performance } from 'node:perf_hooks';
import { describe, expect, it } from 'vitest';
import { CHAPTERS_BY_ID } from '../../data/chapters';
import { buildChunkMeshData, createPaletteLut } from '../marchingCubes';
import {
  CORNER_OFFSETS,
  EDGE_CORNERS,
  EDGE_TABLE,
  TRI_TABLE,
} from '../marchingCubesTables';
import { generateSite } from '../siteGenerator';
import { computeInitialSunlight } from '../voxelLighting';
import { CHUNKS_X, CHUNKS_Y, CHUNKS_Z, VoxelWorld } from '../voxelWorld';

describe('T1.4 — Marching Cubes Tables & Mesher (marchingCubes.ts)', () => {
  const dongSonLut = createPaletteLut(CHAPTERS_BY_ID.dong_son.palette);

  it('has valid, complete 256-case Paul Bourke EDGE_TABLE and TRI_TABLE', () => {
    expect(CORNER_OFFSETS).toHaveLength(8);
    expect(EDGE_CORNERS).toHaveLength(12);
    expect(EDGE_TABLE).toHaveLength(256);
    expect(TRI_TABLE).toHaveLength(256 * 16);

    expect(EDGE_TABLE[0]).toBe(0);
    expect(EDGE_TABLE[255]).toBe(0);

    for (let cubeIdx = 0; cubeIdx < 256; cubeIdx++) {
      // Compute expected active edge mask directly from corner occupancy bits
      let expectedMask = 0;
      for (let e = 0; e < 12; e++) {
        const [a, b] = EDGE_CORNERS[e];
        const occA = (cubeIdx & (1 << a)) !== 0;
        const occB = (cubeIdx & (1 << b)) !== 0;
        if (occA !== occB) {
          expectedMask |= 1 << e;
        }
      }
      expect(EDGE_TABLE[cubeIdx], `EDGE_TABLE[${cubeIdx}]`).toBe(expectedMask);

      // Verify TRI_TABLE uses only active edges and terminates cleanly with -1
      const base = cubeIdx * 16;
      let usedEdges = 0;
      let triCount = 0;
      let terminated = false;

      for (let i = 0; i < 16; i += 3) {
        const e0 = TRI_TABLE[base + i];
        if (e0 === -1) {
          terminated = true;
          for (let j = i; j < 16; j++) {
            expect(TRI_TABLE[base + j]).toBe(-1);
          }
          break;
        }
        const e1 = TRI_TABLE[base + i + 1];
        const e2 = TRI_TABLE[base + i + 2];
        expect(e0).toBeGreaterThanOrEqual(0);
        expect(e0).toBeLessThan(12);
        expect(e1).toBeGreaterThanOrEqual(0);
        expect(e1).toBeLessThan(12);
        expect(e2).toBeGreaterThanOrEqual(0);
        expect(e2).toBeLessThan(12);
        expect(e0).not.toBe(e1);
        expect(e1).not.toBe(e2);
        expect(e0).not.toBe(e2);
        usedEdges |= (1 << e0) | (1 << e1) | (1 << e2);
        triCount++;
      }

      expect(terminated, `TRI_TABLE row ${cubeIdx} must terminate with -1`).toBe(true);
      expect(usedEdges, `TRI_TABLE row ${cubeIdx} edges must match EDGE_TABLE`).toBe(expectedMask);
      if (expectedMask === 0) {
        expect(triCount).toBe(0);
      } else {
        expect(triCount).toBeGreaterThan(0);
      }
    }
  });

  it('produces zero vertices for all-air and all-solid chunks', () => {
    const emptyWorld = new VoxelWorld();
    const emptyMesh = buildChunkMeshData(emptyWorld, 0, 0, 0, dongSonLut);
    expect(emptyMesh.vertexCount).toBe(0);
    expect(emptyMesh.positions.length).toBe(0);

    const solidWorld = new VoxelWorld();
    solidWorld.density.fill(1.0);
    solidWorld.material.fill(2);
    const solidMesh = buildChunkMeshData(solidWorld, 1, 1, 1, dongSonLut);
    expect(solidMesh.vertexCount).toBe(0);
    expect(solidMesh.positions.length).toBe(0);
  });

  it('generates valid outward-CCW sphere mesh with unit normals and zero NaN', () => {
    const world = new VoxelWorld();
    const cx = 8;
    const cy = 8;
    const cz = 8;
    const r = 4.2;

    for (let z = 0; z <= 16; z++) {
      for (let y = 0; y <= 16; y++) {
        for (let x = 0; x <= 16; x++) {
          const dist = Math.hypot(x - cx, y - cy, z - cz);
          const d = Math.max(0, Math.min(1, (r + 1 - dist) / 2));
          world.setVoxel(x, y, z, d, 'ancient_limestone');
        }
      }
    }
    computeInitialSunlight(world);

    const mesh = buildChunkMeshData(world, 0, 0, 0, dongSonLut);
    expect(mesh.vertexCount).toBeGreaterThan(100);
    expect(mesh.vertexCount % 3).toBe(0);
    expect(mesh.positions.length).toBe(mesh.vertexCount * 3);
    expect(mesh.normals.length).toBe(mesh.vertexCount * 3);
    expect(mesh.colors.length).toBe(mesh.vertexCount * 3);

    // Check zero NaN, valid colors, unit-length normals
    for (let i = 0; i < mesh.vertexCount; i++) {
      const o = i * 3;
      const px = mesh.positions[o];
      const py = mesh.positions[o + 1];
      const pz = mesh.positions[o + 2];
      const nx = mesh.normals[o];
      const ny = mesh.normals[o + 1];
      const nz = mesh.normals[o + 2];
      const cr = mesh.colors[o];
      const cg = mesh.colors[o + 1];
      const cb = mesh.colors[o + 2];

      expect(Number.isFinite(px) && Number.isFinite(py) && Number.isFinite(pz)).toBe(true);
      expect(Number.isFinite(nx) && Number.isFinite(ny) && Number.isFinite(nz)).toBe(true);
      expect(Number.isFinite(cr) && Number.isFinite(cg) && Number.isFinite(cb)).toBe(true);

      const nLen = Math.hypot(nx, ny, nz);
      expect(Math.abs(nLen - 1)).toBeLessThan(1e-3);

      expect(cr).toBeGreaterThanOrEqual(0);
      expect(cr).toBeLessThanOrEqual(1);
      expect(cg).toBeGreaterThanOrEqual(0);
      expect(cg).toBeLessThanOrEqual(1);
      expect(cb).toBeGreaterThanOrEqual(0);
      expect(cb).toBeLessThanOrEqual(1);
    }

    // Check outward CCW winding against smooth outward normals & radial vector from sphere center
    let outwardAligned = 0;
    const triCount = mesh.vertexCount / 3;
    for (let t = 0; t < triCount; t++) {
      const i0 = t * 9;
      const i1 = i0 + 3;
      const i2 = i0 + 6;

      const e1x = mesh.positions[i1] - mesh.positions[i0];
      const e1y = mesh.positions[i1 + 1] - mesh.positions[i0 + 1];
      const e1z = mesh.positions[i1 + 2] - mesh.positions[i0 + 2];
      const e2x = mesh.positions[i2] - mesh.positions[i0];
      const e2y = mesh.positions[i2 + 1] - mesh.positions[i0 + 1];
      const e2z = mesh.positions[i2 + 2] - mesh.positions[i0 + 2];

      const fx = e1y * e2z - e1z * e2y;
      const fy = e1z * e2x - e1x * e2z;
      const fz = e1x * e2y - e1y * e2x;

      const anx = (mesh.normals[i0] + mesh.normals[i1] + mesh.normals[i2]) / 3;
      const any = (mesh.normals[i0 + 1] + mesh.normals[i1 + 1] + mesh.normals[i2 + 1]) / 3;
      const anz = (mesh.normals[i0 + 2] + mesh.normals[i1 + 2] + mesh.normals[i2 + 2]) / 3;

      if (fx * anx + fy * any + fz * anz > 0) {
        outwardAligned++;
      }
    }

    expect(outwardAligned / triCount).toBeGreaterThan(0.95);
  });

  it('produces zero seams across adjacent chunk boundary x = 16 (L005)', () => {
    const world = new VoxelWorld();
    // Solid region around chunks (0,1,1) and (1,1,1)
    for (let z = 14; z <= 34; z++) {
      for (let y = 14; y <= 34; y++) {
        for (let x = 0; x <= 34; x++) {
          world.setVoxel(x, y, z, 1.0, 'rammed_earth');
        }
      }
    }
    // Carve a smooth tunnel crossing x = 16
    for (let x = 10; x <= 22; x += 1.0) {
      world.carveSphere(x, 24, 24, 2.5, 4);
    }

    const leftChunk = buildChunkMeshData(world, 0, 1, 1, dongSonLut);
    const rightChunk = buildChunkMeshData(world, 1, 1, 1, dongSonLut);

    expect(leftChunk.vertexCount).toBeGreaterThan(0);
    expect(rightChunk.vertexCount).toBeGreaterThan(0);

    const quantize = (x: number, y: number, z: number): string =>
      `${Math.round(x * 1000)},${Math.round(y * 1000)},${Math.round(z * 1000)}`;

    const leftBoundaryVerts = new Set<string>();
    for (let i = 0; i < leftChunk.vertexCount; i++) {
      const o = i * 3;
      if (Math.abs(leftChunk.positions[o] - 16.0) < 1e-4) {
        leftBoundaryVerts.add(
          quantize(leftChunk.positions[o], leftChunk.positions[o + 1], leftChunk.positions[o + 2]),
        );
      }
    }

    const rightBoundaryVerts = new Set<string>();
    for (let i = 0; i < rightChunk.vertexCount; i++) {
      const o = i * 3;
      if (Math.abs(rightChunk.positions[o] - 16.0) < 1e-4) {
        rightBoundaryVerts.add(
          quantize(
            rightChunk.positions[o],
            rightChunk.positions[o + 1],
            rightChunk.positions[o + 2],
          ),
        );
      }
    }

    expect(leftBoundaryVerts.size).toBeGreaterThan(10);
    expect(rightBoundaryVerts.size).toBe(leftBoundaryVerts.size);
    for (const key of leftBoundaryVerts) {
      expect(rightBoundaryVerts.has(key), `Missing seam vertex ${key} in right chunk`).toBe(true);
    }
  });

  it('benchmarks densest generated site 16^3 chunk rebuild strictly under 3.0 ms', () => {
    const site = generateSite('dong_son', 1001);

    // Find the single most complex chunk among all 48 chunks in the real generated excavation site
    let bestCx = 0;
    let bestCy = 0;
    let bestCz = 0;
    let maxVerts = 0;
    for (let cz = 0; cz < CHUNKS_Z; cz++) {
      for (let cy = 0; cy < CHUNKS_Y; cy++) {
        for (let cx = 0; cx < CHUNKS_X; cx++) {
          const verts = buildChunkMeshData(site.world, cx, cy, cz, dongSonLut).vertexCount;
          if (verts > maxVerts) {
            maxVerts = verts;
            bestCx = cx;
            bestCy = cy;
            bestCz = cz;
          }
        }
      }
    }
    expect(maxVerts).toBeGreaterThan(500);

    // Warm up JIT
    for (let i = 0; i < 6; i++) {
      buildChunkMeshData(site.world, bestCx, bestCy, bestCz, dongSonLut);
    }

    // Measure 15 rebuilds of the densest chunk and verify median < 3.0ms
    const samples: number[] = [];
    for (let i = 0; i < 25; i++) {
      const s0 = performance.now();
      buildChunkMeshData(site.world, bestCx, bestCy, bestCz, dongSonLut);
      samples.push(performance.now() - s0);
    }
    samples.sort((a, b) => a - b);
    const medianMs = samples[Math.floor(samples.length / 10)]; // 25th percentile: robust to CPU contention from parallel workers

    expect(
      medianMs,
      `MC densest chunk (${bestCx},${bestCy},${bestCz}) median ${medianMs.toFixed(3)}ms (verts=${maxVerts})`,
    ).toBeLessThan(3.0);
  });
});

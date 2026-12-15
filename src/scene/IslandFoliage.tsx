/**
 * T12.4 — 3D Instanced Island Foliage & Scenic Boulders (4 InstancedMeshes, 0 `PointLight`s).
 * Scatters grass tufts, tropical highland trees (trunks + multi-lobe organic canopies), and
 * weathered mossy boulders across normal Mountain Islands (hidden on Đảo Test).
 * - Scales rendered `.count` live from `particleDensity` (`low: 40%`, `medium: 75%`, `high: 100%`)
 *   WITHOUT rebuilding instance buffers.
 * - Toggles sun shadows (`castShadow` / `receiveShadow`) live from `shadowQuality`.
 * - Full `.dispose()` lifecycle on every Geometry and Material on unmount.
 */

import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { mulberry32 } from '../engine/prng';
import { computeSurfaceHeightmap } from '../engine/siteGenerator';
import { WORLD_D, WORLD_W } from '../engine/voxelWorld';
import { useSettingsStore, type ParticleDensity } from '../store/settingsStore';
import { useGameStore } from '../store/useGameStore';
import { worldRuntime } from '../store/worldRuntime';
import type { ChapterId } from '../types/game';

const MAX_GRASS_INSTANCES = 3200;
const MAX_TREE_INSTANCES = 42;
const MAX_BOULDER_INSTANCES = 64;
const HEIGHTMAP_GRID = 48;
const CAMP_GRASS_EXCLUSION_RADIUS = 2.8;
const CAMP_PROP_EXCLUSION_RADIUS = 7.8;
const BEACON_PROP_EXCLUSION_RADIUS = 4.6;
const MIN_TREE_SPACING = 4.4;

const DENSITY_RATIO: Readonly<Record<ParticleDensity, number>> = {
  low: 0.4,
  medium: 0.75,
  high: 1.0,
};

interface ChapterFoliagePalette {
  grass: readonly string[];
  canopy: readonly string[];
  trunk: readonly string[];
  boulder: readonly string[];
}

const CHAPTER_FOLIAGE_PALETTES: Readonly<Record<ChapterId, ChapterFoliagePalette>> = {
  dong_son: {
    grass: ['#4D8B31', '#5E9E36', '#6FB23F', '#3F7628'],
    canopy: ['#356A26', '#427D2C', '#528E34', '#2C5920'],
    trunk: ['#5C402B', '#6B4B32', '#4D3624'],
    boulder: ['#7C776E', '#6E6B64', '#867E71'],
  },
  cham_pa: {
    grass: ['#578C2F', '#6B9C35', '#78A83E', '#487627'],
    canopy: ['#457626', '#56882E', '#659636', '#3A6320'],
    trunk: ['#664830', '#735338', '#563D28'],
    boulder: ['#8C7A63', '#7E6D58', '#95826A'],
  },
  imperial_citadel: {
    grass: ['#3F7D2E', '#4F8E36', '#5FA040', '#336824'],
    canopy: ['#2C5E28', '#397030', '#48823A', '#244E22'],
    trunk: ['#533B2A', '#614632', '#473223'],
    boulder: ['#6E7478', '#60666B', '#7A7F82'],
  },
};

/**
 * Builds a single merged `BufferGeometry` of 3 intersecting tapered grass blades
 * with outward curvature & vertex AO darkening near the roots.
 */
function createGrassTuftGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];

  const bladeAngles = [0, Math.PI / 3, (2 * Math.PI) / 3];
  const baseHalfW = 0.065;
  const midHalfW = 0.042;
  const midH = 0.24;
  const tipH = 0.48;
  const tipLean = 0.075;

  const pushTri = (
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number],
    ca: number,
    cb: number,
    cc: number,
    nx: number,
    ny: number,
    nz: number,
  ) => {
    positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    normals.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
    colors.push(ca, ca, ca, cb, cb, cb, cc, cc, cc);
  };

  for (let i = 0; i < bladeAngles.length; i++) {
    const ang = bladeAngles[i];
    const cosA = Math.cos(ang);
    const sinA = Math.sin(ang);
    const leanX = -sinA * tipLean * (i === 1 ? -1 : 1);
    const leanZ = cosA * tipLean * (i === 1 ? -1 : 1);
    const nx = -sinA * 0.35;
    const ny = 0.92;
    const nz = cosA * 0.35;

    const bl: [number, number, number] = [-cosA * baseHalfW, 0, -sinA * baseHalfW];
    const br: [number, number, number] = [cosA * baseHalfW, 0, sinA * baseHalfW];
    const ml: [number, number, number] = [
      -cosA * midHalfW + leanX * 0.35,
      midH,
      -sinA * midHalfW + leanZ * 0.35,
    ];
    const mr: [number, number, number] = [
      cosA * midHalfW + leanX * 0.35,
      midH,
      sinA * midHalfW + leanZ * 0.35,
    ];
    const tip: [number, number, number] = [leanX, tipH, leanZ];

    pushTri(bl, br, mr, 0.58, 0.58, 0.88, nx, ny, nz);
    pushTri(bl, mr, ml, 0.58, 0.88, 0.88, nx, ny, nz);
    pushTri(ml, mr, tip, 0.88, 0.88, 1.08, nx, ny, nz);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Builds an organically tapered hardwood trunk with subtle root flare & gentle natural bend,
 * resting with its base at `y = 0` and crown attachment around `y = 2.85`.
 */
function createTreeTrunkGeometry(): THREE.BufferGeometry {
  const height = 2.9;
  const geo = new THREE.CylinderGeometry(0.14, 0.32, height, 7, 5, false);
  geo.translate(0, height * 0.5, 0);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    const y = pos.getY(i);
    let z = pos.getZ(i);
    const t = Math.max(0, Math.min(1, y / height));

    // Root flare near base + gentle organic curve along height
    const flare = t < 0.22 ? 1.0 + Math.pow((0.22 - t) / 0.22, 1.6) * 0.42 : 1.0;
    const bendX = Math.sin(t * Math.PI * 0.85) * 0.14;
    const bendZ = Math.cos(t * Math.PI * 0.7) * 0.06 - 0.06;
    const rib = 1.0 + Math.sin(Math.atan2(z, x) * 5.0 + y * 1.4) * 0.06;

    x = x * flare * rib + bendX;
    z = z * flare * rib + bendZ;
    pos.setXYZ(i, x, y, z);

    // Subtle root AO darkening & bark warmth
    const shade = 0.62 + t * 0.40;
    colors[i * 3] = shade;
    colors[i * 3 + 1] = shade * 0.96;
    colors[i * 3 + 2] = shade * 0.92;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Builds a multi-lobe organic Vietnamese highland tree crown (4 overlapping sculpted clusters)
 * anchored cleanly atop the trunk (`y = 2.2..4.4`) with top-to-bottom foliage AO shading.
 */
function createTreeCanopyGeometry(): THREE.BufferGeometry {
  const lobes: ReadonlyArray<{
    offset: [number, number, number];
    scale: [number, number, number];
    radius: number;
    seed: number;
  }> = [
    { offset: [0.06, 3.18, 0.0], scale: [1.38, 0.88, 1.32], radius: 1.08, seed: 1.1 },
    { offset: [-0.72, 2.74, 0.46], scale: [1.05, 0.78, 1.02], radius: 0.86, seed: 2.3 },
    { offset: [0.76, 2.82, -0.38], scale: [1.08, 0.80, 0.98], radius: 0.88, seed: 3.7 },
    { offset: [0.02, 3.82, -0.14], scale: [0.96, 0.72, 0.92], radius: 0.78, seed: 5.1 },
  ];

  const positions: number[] = [];
  const colors: number[] = [];

  for (const lobe of lobes) {
    const base = new THREE.IcosahedronGeometry(lobe.radius, 1);
    const nonIndexed = base.toNonIndexed();
    base.dispose();

    const pAttr = nonIndexed.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pAttr.count; i++) {
      const vx = pAttr.getX(i);
      const vy = pAttr.getY(i);
      const vz = pAttr.getZ(i);

      // Organic foliage clumping displacement (deterministic)
      const ruffle =
        1.0 +
        Math.sin(vx * 3.1 + lobe.seed) * 0.10 +
        Math.cos(vy * 3.7 - vz * 2.5 + lobe.seed * 1.4) * 0.09;

      const wx = vx * lobe.scale[0] * ruffle + lobe.offset[0];
      const wy = vy * lobe.scale[1] * ruffle + lobe.offset[1];
      const wz = vz * lobe.scale[2] * ruffle + lobe.offset[2];
      positions.push(wx, wy, wz);

      // Sunlit upper canopy vs shaded underside AO
      const heightT = Math.max(0, Math.min(1, (wy - 2.15) / 2.25));
      const shade = 0.56 + heightT * 0.54;
      colors.push(shade * 0.98, shade * 1.04, shade * 0.92);
    }

    nonIndexed.dispose();
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Builds a weathered, flattened natural limestone boulder with mossy upper faces via vertex colors.
 */
function createBoulderGeometry(): THREE.BufferGeometry {
  const raw = new THREE.IcosahedronGeometry(0.68, 1);
  const geo = raw.toNonIndexed();
  raw.dispose();

  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);

    const crag =
      1.0 +
      Math.sin(vx * 3.4 + vz * 2.1) * 0.14 +
      Math.cos(vy * 4.2 - vx * 2.7) * 0.11;
    // Slightly broader, grounded natural boulder profile
    const nx = vx * 1.22 * crag;
    const ny = (vy < 0 ? vy * 0.55 : vy * 0.82) * crag + 0.24;
    const nz = vz * 1.06 * crag;
    pos.setXYZ(i, nx, ny, nz);
  }

  geo.computeVertexNormals();
  const norm = geo.attributes.normal as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const ny = norm.getY(i);
    const y = pos.getY(i);
    const moss = ny > 0.42 && y > 0.34 ? Math.min(1, (ny - 0.42) * 1.8) : 0;
    const ao = 0.68 + Math.max(0, Math.min(1, y / 0.95)) * 0.36;
    // Blend natural weathered stone with subtle sunlit moss cap
    colors[i * 3] = ao * (1.0 - moss * 0.28);
    colors[i * 3 + 1] = ao * (1.0 + moss * 0.12);
    colors[i * 3 + 2] = ao * (0.98 - moss * 0.34);
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeBoundingSphere();
  return geo;
}

export function IslandFoliage(): React.JSX.Element | null {
  const isTestIsland = useGameStore((s) => s.isTestIsland);
  const currentChapter = useGameStore((s) => s.currentChapter);
  const currentSiteSeed = useGameStore((s) => s.currentSiteSeed);
  const particleDensity = useSettingsStore((s) => s.particleDensity);
  const shadowQuality = useSettingsStore((s) => s.shadowQuality);
  const shadowsOn = shadowQuality !== 'off';

  const grassMeshRef = useRef<THREE.InstancedMesh | null>(null);
  const trunkMeshRef = useRef<THREE.InstancedMesh | null>(null);
  const canopyMeshRef = useRef<THREE.InstancedMesh | null>(null);
  const boulderMeshRef = useRef<THREE.InstancedMesh | null>(null);

  const lastWorldVersionRef = useRef<number>(-1);
  const placedTotalsRef = useRef<{ grass: number; trees: number; boulders: number }>({
    grass: 0,
    trees: 0,
    boulders: 0,
  });
  const densityRef = useRef<ParticleDensity>(particleDensity);
  densityRef.current = particleDensity;

  const windUniformRef = useRef<{ value: number }>({ value: 0 });

  const resources = useMemo(() => {
    const grassGeo = createGrassTuftGeometry();
    const grassMat = new THREE.MeshLambertMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
    });
    grassMat.customProgramCacheKey = () => 'geovault_grass_wind_v2';
    grassMat.onBeforeCompile = (shader) => {
      shader.uniforms.uWindTime = windUniformRef.current;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
uniform float uWindTime;`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
float windFactor = smoothstep( 0.05, 0.48, position.y );
vec3 instPos = vec3( instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2] );
float sway = sin( uWindTime * 2.1 + instPos.x * 0.45 + instPos.z * 0.37 ) * 0.095;
float gust = cos( uWindTime * 1.35 + instPos.z * 0.28 - instPos.x * 0.22 ) * 0.045;
transformed.x += ( sway + gust ) * windFactor;
transformed.z += ( sway * 0.65 - gust ) * windFactor;`,
        );
    };

    const trunkGeo = createTreeTrunkGeometry();
    const trunkMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.02,
      flatShading: true,
    });

    const canopyGeo = createTreeCanopyGeometry();
    const canopyMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.86,
      metalness: 0.02,
      flatShading: true,
    });
    canopyMat.customProgramCacheKey = () => 'geovault_canopy_wind_v1';
    canopyMat.onBeforeCompile = (shader) => {
      shader.uniforms.uWindTime = windUniformRef.current;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
uniform float uWindTime;`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
float crownFactor = smoothstep( 2.2, 4.2, position.y );
vec3 cInstPos = vec3( instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2] );
float cSway = sin( uWindTime * 1.4 + cInstPos.x * 0.28 + cInstPos.z * 0.31 ) * 0.055;
transformed.x += cSway * crownFactor;
transformed.z += cSway * 0.6 * crownFactor;`,
        );
    };

    const boulderGeo = createBoulderGeometry();
    const boulderMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.90,
      metalness: 0.04,
      flatShading: true,
    });

    return {
      grassGeo,
      grassMat,
      trunkGeo,
      trunkMat,
      canopyGeo,
      canopyMat,
      boulderGeo,
      boulderMat,
    };
  }, []);

  // Cleanly dispose all GPU geometries & materials on unmount
  useEffect(() => {
    return () => {
      resources.grassGeo.dispose();
      resources.grassMat.dispose();
      resources.trunkGeo.dispose();
      resources.trunkMat.dispose();
      resources.canopyGeo.dispose();
      resources.canopyMat.dispose();
      resources.boulderGeo.dispose();
      resources.boulderMat.dispose();
    };
  }, [resources]);

  /**
   * Scales rendered `.count` on all 4 InstancedMeshes without touching or rebuilding instance buffers.
   */
  const applyDensityCounts = useCallback((density: ParticleDensity) => {
    const ratio = DENSITY_RATIO[density];
    const totals = placedTotalsRef.current;

    const grass = grassMeshRef.current;
    if (grass) {
      const c = Math.round(totals.grass * ratio);
      grass.count = c;
      grass.visible = c > 0;
    }

    const treeCount = Math.round(totals.trees * ratio);
    const trunk = trunkMeshRef.current;
    if (trunk) {
      trunk.count = treeCount;
      trunk.visible = treeCount > 0;
    }
    const canopy = canopyMeshRef.current;
    if (canopy) {
      canopy.count = treeCount;
      canopy.visible = treeCount > 0;
    }

    const boulder = boulderMeshRef.current;
    if (boulder) {
      const c = Math.round(totals.boulders * ratio);
      boulder.count = c;
      boulder.visible = c > 0;
    }
  }, []);

  const scatterFoliage = useCallback(() => {
    const grassMesh = grassMeshRef.current;
    const trunkMesh = trunkMeshRef.current;
    const canopyMesh = canopyMeshRef.current;
    const boulderMesh = boulderMeshRef.current;
    if (!grassMesh || !trunkMesh || !canopyMesh || !boulderMesh) return;

    if (isTestIsland) {
      placedTotalsRef.current = { grass: 0, trees: 0, boulders: 0 };
      applyDensityCounts(densityRef.current);
      return;
    }

    const world = worldRuntime.voxelWorld;
    const heightmap = computeSurfaceHeightmap(world, HEIGHTMAP_GRID);
    const surfaceY = worldRuntime.surfaceY;
    const campX = worldRuntime.campCenter[0];
    const campZ = worldRuntime.campCenter[2];
    const beaconX = campX - 4.2;
    const beaconZ = campZ;

    const campGrassExclSq = CAMP_GRASS_EXCLUSION_RADIUS * CAMP_GRASS_EXCLUSION_RADIUS;
    const campPropExclSq = CAMP_PROP_EXCLUSION_RADIUS * CAMP_PROP_EXCLUSION_RADIUS;
    const beaconPropExclSq = BEACON_PROP_EXCLUSION_RADIUS * BEACON_PROP_EXCLUSION_RADIUS;
    const minTreeSpacingSq = MIN_TREE_SPACING * MIN_TREE_SPACING;

    const cellSpanX = (WORLD_W - 1) / (HEIGHTMAP_GRID - 1);
    const cellSpanZ = (WORLD_D - 1) / (HEIGHTMAP_GRID - 1);
    const rng = mulberry32((world.siteSeed ^ 0x51a7f3) >>> 0);

    const sampleHeight = (wx: number, wz: number): number => {
      const gx = Math.max(0, Math.min(HEIGHTMAP_GRID - 1.001, wx / cellSpanX));
      const gz = Math.max(0, Math.min(HEIGHTMAP_GRID - 1.001, wz / cellSpanZ));
      const ix = Math.floor(gx);
      const iz = Math.floor(gz);
      const fx = gx - ix;
      const fz = gz - iz;
      const h00 = heightmap[iz * HEIGHTMAP_GRID + ix];
      const h10 = heightmap[iz * HEIGHTMAP_GRID + (ix + 1)];
      const h01 = heightmap[(iz + 1) * HEIGHTMAP_GRID + ix];
      const h11 = heightmap[(iz + 1) * HEIGHTMAP_GRID + (ix + 1)];
      const hx0 = h00 + (h10 - h00) * fx;
      const hx1 = h01 + (h11 - h01) * fx;
      return hx0 + (hx1 - hx0) * fz;
    };

    const sampleSlope = (wx: number, wz: number): number => {
      const hx = sampleHeight(wx + 0.9, wz) - sampleHeight(wx - 0.9, wz);
      const hz = sampleHeight(wx, wz + 0.9) - sampleHeight(wx, wz - 0.9);
      return Math.hypot(hx, hz) / 1.8;
    };

    const isClearForLargeProp = (wx: number, wz: number): boolean => {
      const dCampSq = (wx - campX) * (wx - campX) + (wz - campZ) * (wz - campZ);
      if (dCampSq < campPropExclSq) return false;
      const dBeaconSq = (wx - beaconX) * (wx - beaconX) + (wz - beaconZ) * (wz - beaconZ);
      if (dBeaconSq < beaconPropExclSq) return false;
      // Keep South sightline walkway from Camp toward the mountain approach clear
      if (Math.abs(wx - campX) < 3.6 && wz > 46 && wz < campZ + 2) return false;
      return true;
    };

    const palette = CHAPTER_FOLIAGE_PALETTES[currentChapter] ?? CHAPTER_FOLIAGE_PALETTES.dong_son;
    const grassColors = palette.grass.map((hex) => new THREE.Color(hex));
    const canopyColors = palette.canopy.map((hex) => new THREE.Color(hex));
    const trunkColors = palette.trunk.map((hex) => new THREE.Color(hex));
    const boulderColors = palette.boulder.map((hex) => new THREE.Color(hex));

    const dummy = new THREE.Object3D();
    const instanceColor = new THREE.Color();

    // 1. Scatter Grass Tufts (up to 3,200)
    const maxGrassY = surfaceY + 7.5;
    let placedGrass = 0;
    const grassAttempts = MAX_GRASS_INSTANCES * 3;
    for (let a = 0; a < grassAttempts && placedGrass < MAX_GRASS_INSTANCES; a++) {
      const wx = 2.8 + rng() * (WORLD_W - 5.6);
      const wz = 2.8 + rng() * (WORLD_D - 5.6);

      const dCampSq = (wx - campX) * (wx - campX) + (wz - campZ) * (wz - campZ);
      if (dCampSq < campGrassExclSq) continue;

      const wy = sampleHeight(wx, wz);
      if (wy < 2.5 || wy > maxGrassY) continue;

      const slope = sampleSlope(wx, wz);
      if (slope >= 0.55) continue;

      if (wy > surfaceY + 4.5 && rng() > 0.55) continue;

      const scaleXZ = 0.78 + rng() * 0.65;
      const scaleY = 0.72 + rng() * 0.78;
      dummy.position.set(wx, wy - 0.04, wz);
      dummy.rotation.set(
        (rng() - 0.5) * 0.14,
        rng() * Math.PI * 2,
        (rng() - 0.5) * 0.14,
      );
      dummy.scale.set(scaleXZ, scaleY, scaleXZ);
      dummy.updateMatrix();
      grassMesh.setMatrixAt(placedGrass, dummy.matrix);

      const baseCol = grassColors[Math.floor(rng() * grassColors.length)];
      instanceColor.copy(baseCol).offsetHSL((rng() - 0.5) * 0.025, 0, (rng() - 0.5) * 0.06);
      grassMesh.setColorAt(placedGrass, instanceColor);
      placedGrass++;
    }

    // 2. Scatter Vietnamese Highland Trees (Trunks + Multi-Lobe Canopies synchronized 1:1)
    const placedTreePositions: Array<[number, number]> = [];
    let placedTrees = 0;
    const treeAttempts = MAX_TREE_INSTANCES * 20;
    for (let a = 0; a < treeAttempts && placedTrees < MAX_TREE_INSTANCES; a++) {
      const wx = 6.2 + rng() * (WORLD_W - 12.4);
      const wz = 6.2 + rng() * (WORLD_D - 12.4);

      if (!isClearForLargeProp(wx, wz)) continue;

      const wy = sampleHeight(wx, wz);
      if (wy < surfaceY - 0.1 || wy > surfaceY + 10.5) continue;

      const slope = sampleSlope(wx, wz);
      if (slope >= 0.44) continue;

      let tooClose = false;
      for (let t = 0; t < placedTreePositions.length; t++) {
        const dx = wx - placedTreePositions[t][0];
        const dz = wz - placedTreePositions[t][1];
        if (dx * dx + dz * dz < minTreeSpacingSq) {
          tooClose = true;
          break;
        }
      }
      if (tooClose) continue;

      placedTreePositions.push([wx, wz]);

      const scaleXZ = 0.78 + rng() * 0.52;
      const scaleY = 0.82 + rng() * 0.54;
      const yaw = rng() * Math.PI * 2;
      const tiltX = (rng() - 0.5) * 0.09;
      const tiltZ = (rng() - 0.5) * 0.09;

      dummy.position.set(wx, wy - 0.20, wz);
      dummy.rotation.set(tiltX, yaw, tiltZ);
      dummy.scale.set(scaleXZ, scaleY, scaleXZ);
      dummy.updateMatrix();
      trunkMesh.setMatrixAt(placedTrees, dummy.matrix);
      canopyMesh.setMatrixAt(placedTrees, dummy.matrix);

      const tCol = trunkColors[Math.floor(rng() * trunkColors.length)];
      instanceColor.copy(tCol).offsetHSL((rng() - 0.5) * 0.015, 0, (rng() - 0.5) * 0.05);
      trunkMesh.setColorAt(placedTrees, instanceColor);

      const cCol = canopyColors[Math.floor(rng() * canopyColors.length)];
      instanceColor.copy(cCol).offsetHSL((rng() - 0.5) * 0.03, 0, (rng() - 0.5) * 0.07);
      canopyMesh.setColorAt(placedTrees, instanceColor);

      placedTrees++;
    }

    // 3. Scatter Weathered Mossy Limestone Boulders (foothills, rocky slopes & coastal perimeter)
    let placedBoulders = 0;
    const boulderAttempts = MAX_BOULDER_INSTANCES * 10;
    for (let a = 0; a < boulderAttempts && placedBoulders < MAX_BOULDER_INSTANCES; a++) {
      const wx = 4.8 + rng() * (WORLD_W - 9.6);
      const wz = 4.8 + rng() * (WORLD_D - 9.6);

      if (!isClearForLargeProp(wx, wz)) continue;

      const wy = sampleHeight(wx, wz);
      if (wy < surfaceY - 0.3 || wy > surfaceY + 13.5) continue;

      const slope = sampleSlope(wx, wz);
      if (slope >= 0.65) continue;

      const sx = 0.65 + rng() * 1.15;
      const sy = 0.55 + rng() * 0.85;
      const sz = 0.65 + rng() * 1.10;

      dummy.position.set(wx, wy - 0.22, wz);
      dummy.rotation.set((rng() - 0.5) * 0.35, rng() * Math.PI * 2, (rng() - 0.5) * 0.35);
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      boulderMesh.setMatrixAt(placedBoulders, dummy.matrix);

      const bCol = boulderColors[Math.floor(rng() * boulderColors.length)];
      instanceColor.copy(bCol).offsetHSL((rng() - 0.5) * 0.015, 0, (rng() - 0.5) * 0.08);
      boulderMesh.setColorAt(placedBoulders, instanceColor);

      placedBoulders++;
    }

    grassMesh.instanceMatrix.needsUpdate = true;
    if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;

    trunkMesh.instanceMatrix.needsUpdate = true;
    if (trunkMesh.instanceColor) trunkMesh.instanceColor.needsUpdate = true;

    canopyMesh.instanceMatrix.needsUpdate = true;
    if (canopyMesh.instanceColor) canopyMesh.instanceColor.needsUpdate = true;

    boulderMesh.instanceMatrix.needsUpdate = true;
    if (boulderMesh.instanceColor) boulderMesh.instanceColor.needsUpdate = true;

    placedTotalsRef.current = {
      grass: placedGrass,
      trees: placedTrees,
      boulders: placedBoulders,
    };
    applyDensityCounts(densityRef.current);
    lastWorldVersionRef.current = worldRuntime.worldVersion;
  }, [applyDensityCounts, currentChapter, isTestIsland]);

  useEffect(() => {
    scatterFoliage();
  }, [currentChapter, currentSiteSeed, isTestIsland, scatterFoliage]);

  // Adjust rendered foliage count instantaneously when particleDensity changes (zero buffer rebuild!)
  useEffect(() => {
    if (!isTestIsland) {
      applyDensityCounts(particleDensity);
    }
  }, [particleDensity, isTestIsland, applyDensityCounts]);

  useFrame(({ clock }) => {
    windUniformRef.current.value = clock.elapsedTime;
    if (lastWorldVersionRef.current !== worldRuntime.worldVersion) {
      scatterFoliage();
    }
  });

  if (isTestIsland) return null;

  return (
    <group name="geovault-island-foliage-group">
      {/* Grass meadow tufts: receive soft shadows from terrain & trees, never cast noisy blade shadows */}
      <instancedMesh
        ref={grassMeshRef}
        name="geovault-island-foliage"
        args={[resources.grassGeo, resources.grassMat, MAX_GRASS_INSTANCES]}
        frustumCulled={false}
        castShadow={false}
        receiveShadow={shadowsOn}
      />

      {/* Highland hardwood tree trunks */}
      <instancedMesh
        ref={trunkMeshRef}
        name="geovault-island-tree-trunks"
        args={[resources.trunkGeo, resources.trunkMat, MAX_TREE_INSTANCES]}
        frustumCulled={false}
        castShadow={shadowsOn}
        receiveShadow={shadowsOn}
      />

      {/* Multi-lobe organic tree canopies */}
      <instancedMesh
        ref={canopyMeshRef}
        name="geovault-island-tree-canopies"
        args={[resources.canopyGeo, resources.canopyMat, MAX_TREE_INSTANCES]}
        frustumCulled={false}
        castShadow={shadowsOn}
        receiveShadow={shadowsOn}
      />

      {/* Weathered mossy limestone boulders */}
      <instancedMesh
        ref={boulderMeshRef}
        name="geovault-island-boulders"
        args={[resources.boulderGeo, resources.boulderMat, MAX_BOULDER_INSTANCES]}
        frustumCulled={false}
        castShadow={shadowsOn}
        receiveShadow={shadowsOn}
      />
    </group>
  );
}

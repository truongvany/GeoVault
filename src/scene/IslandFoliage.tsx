/**
 * 3D Instanced Grass Meadow Foliage (`InstancedMesh`, 1 single draw call, 0 `PointLight`s).
 * Scatters ~2,600–3,200 multi-blade crossed grass tufts across grassy foothills and gentle
 * lower slopes of normal Mountain Islands (hidden on Đảo Test), with subtle GPU wind sway
 * via `onBeforeCompile` and clean `.dispose()` lifecycle.
 */

import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { mulberry32 } from '../engine/prng';
import { computeSurfaceHeightmap } from '../engine/siteGenerator';
import { WORLD_D, WORLD_W } from '../engine/voxelWorld';
import { useGameStore } from '../store/useGameStore';
import { worldRuntime } from '../store/worldRuntime';

const MAX_GRASS_INSTANCES = 3200;
const HEIGHTMAP_GRID = 48;
const CAMP_EXCLUSION_RADIUS = 2.8;
const GRASS_PALETTE_HEX: readonly string[] = ['#4D8B31', '#5E9E36', '#6FB23F', '#3F7628'];

/**
 * Builds a single merged `BufferGeometry` of 3 intersecting tapered grass blades
 * (with subtle outward curvature & vertex AO darkening near the roots).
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
    // Outward lean perpendicular to blade plane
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

    // Root-to-mid quad (2 tris) + mid-to-tip tapered triangle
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

export function IslandFoliage(): React.JSX.Element | null {
  const isTestIsland = useGameStore((s) => s.isTestIsland);
  const currentChapter = useGameStore((s) => s.currentChapter);
  const currentSiteSeed = useGameStore((s) => s.currentSiteSeed);

  const meshRef = useRef<THREE.InstancedMesh | null>(null);
  const lastWorldVersionRef = useRef<number>(-1);
  const windUniformRef = useRef<{ value: number }>({ value: 0 });

  const { geometry, material } = useMemo(() => {
    const geo = createGrassTuftGeometry();
    const mat = new THREE.MeshLambertMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
    });
    mat.customProgramCacheKey = () => 'geovault_grass_wind_v1';
    mat.onBeforeCompile = (shader) => {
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
    return { geometry: geo, material: mat };
  }, []);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  const scatterGrass = useCallback(() => {
    const mesh = meshRef.current;
    if (!mesh) return;

    if (isTestIsland) {
      mesh.count = 0;
      mesh.visible = false;
      return;
    }

    const world = worldRuntime.voxelWorld;
    const heightmap = computeSurfaceHeightmap(world, HEIGHTMAP_GRID);
    const surfaceY = worldRuntime.surfaceY;
    const maxGrassY = surfaceY + 7.5;
    const campX = worldRuntime.campCenter[0];
    const campZ = worldRuntime.campCenter[2];
    const campExclSq = CAMP_EXCLUSION_RADIUS * CAMP_EXCLUSION_RADIUS;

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

    const dummy = new THREE.Object3D();
    const paletteColors = GRASS_PALETTE_HEX.map((hex) => new THREE.Color(hex));
    const instanceColor = new THREE.Color();

    let placed = 0;
    const attempts = MAX_GRASS_INSTANCES * 3;

    for (let a = 0; a < attempts && placed < MAX_GRASS_INSTANCES; a++) {
      const wx = 2.5 + rng() * (WORLD_W - 5.0);
      const wz = 2.5 + rng() * (WORLD_D - 5.0);

      // Keep Landing Pad clear
      const dCampSq = (wx - campX) * (wx - campX) + (wz - campZ) * (wz - campZ);
      if (dCampSq < campExclSq) continue;

      const wy = sampleHeight(wx, wz);
      if (wy < 2.5 || wy > maxGrassY) continue;

      // Estimate local slope from heightmap finite differences
      const hx = sampleHeight(wx + 0.9, wz) - sampleHeight(wx - 0.9, wz);
      const hz = sampleHeight(wx, wz + 0.9) - sampleHeight(wx, wz - 0.9);
      const slope = Math.hypot(hx, hz) / 1.8;
      if (slope >= 0.55) continue;

      // Slight organic clumping fade near upper grassline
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
      mesh.setMatrixAt(placed, dummy.matrix);

      const baseCol = paletteColors[Math.floor(rng() * paletteColors.length)];
      instanceColor.copy(baseCol).offsetHSL((rng() - 0.5) * 0.025, 0, (rng() - 0.5) * 0.06);
      mesh.setColorAt(placed, instanceColor);
      placed++;
    }

    mesh.count = placed;
    mesh.visible = placed > 0;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) {
      mesh.instanceColor.needsUpdate = true;
    }
    lastWorldVersionRef.current = worldRuntime.worldVersion;
  }, [isTestIsland]);

  useEffect(() => {
    scatterGrass();
  }, [currentChapter, currentSiteSeed, isTestIsland, scatterGrass]);

  useFrame(({ clock }) => {
    windUniformRef.current.value = clock.elapsedTime;
    if (lastWorldVersionRef.current !== worldRuntime.worldVersion) {
      scatterGrass();
    }
  });

  if (isTestIsland) return null;

  return (
    <instancedMesh
      ref={meshRef}
      name="geovault-island-foliage"
      args={[geometry, material, MAX_GRASS_INSTANCES]}
      frustumCulled={false}
      castShadow={false}
      receiveShadow={false}
    />
  );
}

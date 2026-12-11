/**
 * T3.1 — Smooth Voxel Terrain Renderer (48 Marching Cubes Chunks, 16³ each).
 * Guardrails:
 * - Reads mutable `worldRuntime.voxelWorld` directly inside `useFrame` (zero React voxel state).
 * - Throttles dirty chunk rebuilds to `MAX_CHUNKS_PER_FRAME = 4`, nearest-to-camera first.
 * - Strict `.dispose()` lifecycle on every chunk rebuild, site/chapter change, and unmount.
 */

import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getChapter } from '../data/chapters';
import { buildChunkMeshData, createPaletteLut, type ChapterPaletteLut } from '../engine/marchingCubes';
import { CHUNK_SIZE, TOTAL_CHUNKS, unpackChunkKey } from '../engine/voxelWorld';
import { useGameStore } from '../store/useGameStore';
import { worldRuntime } from '../store/worldRuntime';
import {
  getRockRoughnessTexture,
  getStrataBumpAtlasTexture,
  getStrataDetailAtlasTexture,
} from './textures';

const MAX_CHUNKS_PER_FRAME = 4;
const UV_WORLD_SCALE = 0.35;
const CHUNK_INDICES: readonly number[] = Array.from({ length: TOTAL_CHUNKS }, (_, i) => i);

/**
 * Generates seamless box-projected UVs from world-space vertex positions & smooth normals
 * so tiled rock roughness/bump maps stay crisp across curved Marching Cubes tunnels.
 */
function computeBoxUvs(
  positions: Float32Array,
  normals: Float32Array,
  vertexCount: number,
): Float32Array {
  const uvs = new Float32Array(vertexCount * 2);
  for (let i = 0; i < vertexCount; i++) {
    const pOff = i * 3;
    const uOff = i * 2;
    const px = positions[pOff];
    const py = positions[pOff + 1];
    const pz = positions[pOff + 2];
    const anx = Math.abs(normals[pOff]);
    const any = Math.abs(normals[pOff + 1]);
    const anz = Math.abs(normals[pOff + 2]);

    if (anx >= any && anx >= anz) {
      uvs[uOff] = pz * UV_WORLD_SCALE;
      uvs[uOff + 1] = py * UV_WORLD_SCALE;
    } else if (any >= anz) {
      uvs[uOff] = px * UV_WORLD_SCALE;
      uvs[uOff + 1] = pz * UV_WORLD_SCALE;
    } else {
      uvs[uOff] = px * UV_WORLD_SCALE;
      uvs[uOff + 1] = py * UV_WORLD_SCALE;
    }
  }
  return uvs;
}

function chunkCenterDistSq(chunkIdx: number, px: number, py: number, pz: number): number {
  const [cx, cy, cz] = unpackChunkKey(chunkIdx);
  const mx = (cx + 0.5) * CHUNK_SIZE;
  const my = (cy + 0.5) * CHUNK_SIZE;
  const mz = (cz + 0.5) * CHUNK_SIZE;
  const dx = mx - px;
  const dy = my - py;
  const dz = mz - pz;
  return dx * dx + dy * dy + dz * dz;
}

export function VoxelWorldRenderer(): React.JSX.Element {
  const currentChapter = useGameStore((s) => s.currentChapter);
  const currentSiteSeed = useGameStore((s) => s.currentSiteSeed);

  const meshRefs = useRef<(THREE.Mesh | null)[]>(new Array<THREE.Mesh | null>(TOTAL_CHUNKS).fill(null));
  const geomRefs = useRef<(THREE.BufferGeometry | null)[]>(
    new Array<THREE.BufferGeometry | null>(TOTAL_CHUNKS).fill(null),
  );
  const lastWorldVersionRef = useRef<number>(-1);
  const sortCandidatesRef = useRef<number[]>([]);

  const paletteLut: ChapterPaletteLut = useMemo(
    () => createPaletteLut(getChapter(currentChapter).palette),
    [currentChapter],
  );

  const terrainMaterial = useMemo(() => {
    const roughnessMap = getRockRoughnessTexture();
    const strataDetailAtlas = getStrataDetailAtlasTexture();
    const strataBumpAtlas = getStrataBumpAtlasTexture();

    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.86,
      metalness: 0.08,
      roughnessMap,
      bumpMap: strataBumpAtlas,
      bumpScale: 0.36,
      side: THREE.FrontSide,
    });

    mat.customProgramCacheKey = () => 'geovault_strata_triplanar_v1';
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uStrataDetailAtlas = { value: strataDetailAtlas };
      shader.uniforms.uStrataBumpAtlas = { value: strataBumpAtlas };
      shader.uniforms.uStrataTileScale = { value: 0.42 };

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
attribute vec4 aStratumWeights;
varying vec4 vStratumWeights;
varying vec3 vTriWorldPos;
varying vec3 vTriWorldNormal;`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
vStratumWeights = aStratumWeights;
vTriWorldPos = position;
vTriWorldNormal = normalize( normal );`,
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
uniform sampler2D uStrataDetailAtlas;
uniform sampler2D uStrataBumpAtlas;
uniform float uStrataTileScale;
varying vec4 vStratumWeights;
varying vec3 vTriWorldPos;
varying vec3 vTriWorldNormal;

vec2 strataQuadUv( vec2 localUv, vec2 quadOrigin ) {
  return quadOrigin + ( vec2( 0.004 ) + fract( localUv ) * 0.992 ) * 0.5;
}

vec4 sampleTriplanarQuad(
  sampler2D detailTex,
  sampler2D bumpTex,
  vec2 uvX,
  vec2 uvY,
  vec2 uvZ,
  vec3 triW,
  vec2 quadOrigin
) {
  vec3 col = vec3( 0.0 );
  float h = 0.0;
  if ( triW.x > 0.02 ) {
    vec2 qx = strataQuadUv( uvX, quadOrigin );
    col += texture2D( detailTex, qx ).rgb * triW.x;
    h += texture2D( bumpTex, qx ).r * triW.x;
  }
  if ( triW.y > 0.02 ) {
    vec2 qy = strataQuadUv( uvY, quadOrigin );
    col += texture2D( detailTex, qy ).rgb * triW.y;
    h += texture2D( bumpTex, qy ).r * triW.y;
  }
  if ( triW.z > 0.02 ) {
    vec2 qz = strataQuadUv( uvZ, quadOrigin );
    col += texture2D( detailTex, qz ).rgb * triW.z;
    h += texture2D( bumpTex, qz ).r * triW.z;
  }
  return vec4( col, h );
}`,
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
vec3 triW = pow( abs( normalize( vTriWorldNormal ) ), vec3( 4.0 ) );
triW /= max( triW.x + triW.y + triW.z, 1e-5 );
vec2 triUvX = vTriWorldPos.zy * uStrataTileScale;
vec2 triUvY = vTriWorldPos.xz * uStrataTileScale;
vec2 triUvZ = vTriWorldPos.xy * uStrataTileScale;

vec4 sw = max( vStratumWeights, vec4( 0.0 ) );
float swSum = sw.x + sw.y + sw.z + sw.w;
sw = swSum > 1e-5 ? ( sw / swSum ) : vec4( 1.0, 0.0, 0.0, 0.0 );

vec4 strataSample = vec4( 0.0 );
if ( sw.x > 0.005 ) {
  strataSample += sampleTriplanarQuad( uStrataDetailAtlas, uStrataBumpAtlas, triUvX, triUvY, triUvZ, triW, vec2( 0.0, 0.0 ) ) * sw.x;
}
if ( sw.y > 0.005 ) {
  strataSample += sampleTriplanarQuad( uStrataDetailAtlas, uStrataBumpAtlas, triUvX, triUvY, triUvZ, triW, vec2( 0.5, 0.0 ) ) * sw.y;
}
if ( sw.z > 0.005 ) {
  strataSample += sampleTriplanarQuad( uStrataDetailAtlas, uStrataBumpAtlas, triUvX, triUvY, triUvZ, triW, vec2( 0.0, 0.5 ) ) * sw.z;
}
if ( sw.w > 0.005 ) {
  strataSample += sampleTriplanarQuad( uStrataDetailAtlas, uStrataBumpAtlas, triUvX, triUvY, triUvZ, triW, vec2( 0.5, 0.5 ) ) * sw.w;
}

float strataBumpH = strataSample.a;
diffuseColor.rgb *= mix( vec3( 1.0 ), strataSample.rgb * 1.28, 0.88 );
float monolithVein = smoothstep( 0.78, 0.96, strataSample.b ) * smoothstep( 0.70, 0.92, strataSample.g ) * sw.w;
totalEmissiveRadiance += vec3( 0.06, 0.22, 0.32 ) * monolithVein;`,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `#ifdef USE_BUMPMAP
  normal = perturbNormalArb( - vViewPosition, normal, vec2( dFdx( strataBumpH ), dFdy( strataBumpH ) ) * bumpScale, faceDirection );
#endif`,
        );
    };

    return mat;
  }, []);

  const disposeWorldMeshes = useCallback(() => {
    const geoms = geomRefs.current;
    const meshes = meshRefs.current;
    for (let i = 0; i < TOTAL_CHUNKS; i++) {
      const oldGeom = geoms[i];
      if (oldGeom) {
        oldGeom.dispose();
        geoms[i] = null;
      }
      const mesh = meshes[i];
      if (mesh) {
        mesh.visible = false;
      }
    }
  }, []);

  const rebuildSingleChunk = useCallback(
    (chunkIdx: number, lut: ChapterPaletteLut) => {
      const mesh = meshRefs.current[chunkIdx];
      if (!mesh) return;

      const [cx, cy, cz] = unpackChunkKey(chunkIdx);
      const raw = buildChunkMeshData(worldRuntime.voxelWorld, cx, cy, cz, lut);
      const oldGeom = geomRefs.current[chunkIdx];

      if (raw.vertexCount === 0) {
        if (oldGeom) {
          oldGeom.dispose();
          geomRefs.current[chunkIdx] = null;
        }
        mesh.visible = false;
        return;
      }

      const geom = new THREE.BufferGeometry();
      geom.setAttribute('position', new THREE.BufferAttribute(raw.positions, 3));
      geom.setAttribute('normal', new THREE.BufferAttribute(raw.normals, 3));
      geom.setAttribute('color', new THREE.BufferAttribute(raw.colors, 3));
      geom.setAttribute('aStratumWeights', new THREE.BufferAttribute(raw.stratumWeights, 4));
      geom.setAttribute(
        'uv',
        new THREE.BufferAttribute(computeBoxUvs(raw.positions, raw.normals, raw.vertexCount), 2),
      );
      geom.computeBoundingSphere();

      mesh.geometry = geom;
      mesh.visible = true;
      geomRefs.current[chunkIdx] = geom;

      if (oldGeom) {
        oldGeom.dispose();
      }
    },
    [],
  );

  // Dispose old chunk geometries whenever Chapter or Site Seed changes
  useEffect(() => {
    disposeWorldMeshes();
    worldRuntime.voxelWorld.markAllChunksDirty();
    lastWorldVersionRef.current = worldRuntime.worldVersion;
  }, [currentChapter, currentSiteSeed, disposeWorldMeshes]);

  // Dispose all GPU buffers & terrain material cleanly on unmount
  useEffect(() => {
    return () => {
      disposeWorldMeshes();
      terrainMaterial.dispose();
    };
  }, [disposeWorldMeshes, terrainMaterial]);

  useFrame(({ camera }) => {
    const world = worldRuntime.voxelWorld;
    if (!world) return;

    // Catch direct runtime resets (e.g., worldRuntime.initSite() from Co-op or store action)
    if (lastWorldVersionRef.current !== worldRuntime.worldVersion) {
      disposeWorldMeshes();
      world.markAllChunksDirty();
      lastWorldVersionRef.current = worldRuntime.worldVersion;
    }

    const dirtyCount = world.dirtyChunks.size;
    if (dirtyCount === 0) return;

    const candidates = sortCandidatesRef.current;
    candidates.length = 0;
    for (const key of world.dirtyChunks) {
      candidates.push(key);
    }

    // Prioritize chunks closest to the player so active digging always updates on frame 0
    if (candidates.length > MAX_CHUNKS_PER_FRAME) {
      const px = camera.position.x;
      const py = camera.position.y;
      const pz = camera.position.z;
      candidates.sort(
        (a, b) => chunkCenterDistSq(a, px, py, pz) - chunkCenterDistSq(b, px, py, pz),
      );
    }

    const batchCount = Math.min(candidates.length, MAX_CHUNKS_PER_FRAME);
    for (let i = 0; i < batchCount; i++) {
      const chunkIdx = candidates[i];
      world.dirtyChunks.delete(chunkIdx);
      rebuildSingleChunk(chunkIdx, paletteLut);
    }
  });

  return (
    <group name="geovault-voxel-world">
      {CHUNK_INDICES.map((idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            meshRefs.current[idx] = el;
          }}
          material={terrainMaterial}
          visible={false}
          frustumCulled={true}
          castShadow={false}
          receiveShadow={false}
        />
      ))}
    </group>
  );
}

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
import { useSettingsStore } from '../store/settingsStore';
import { useGameStore } from '../store/useGameStore';
import { worldRuntime } from '../store/worldRuntime';
import {
  getRockRoughnessTexture,
  getStrataBumpAtlasTexture,
  getStrataDetailAtlasTexture,
} from './textures';

const MAX_CHUNKS_PER_FRAME = 4;
const UV_WORLD_SCALE = 0.65;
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
  const shadowQuality = useSettingsStore((s) => s.shadowQuality);
  const shadowsOn = shadowQuality !== 'off';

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
      roughness: 0.88,
      metalness: 0.08,
      roughnessMap,
      bumpMap: strataBumpAtlas,
      bumpScale: 0.44,
      side: THREE.FrontSide,
    });

    mat.customProgramCacheKey = () => 'geovault_strata_triplanar_basalt_v6';
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uStrataDetailAtlas = { value: strataDetailAtlas };
      shader.uniforms.uStrataBumpAtlas = { value: strataBumpAtlas };
      shader.uniforms.uStrataTileScale = { value: 0.65 };

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
attribute vec4 aStratumWeights;
varying vec4 vStratumWeights;
varying vec3 vTriWorldPos;
varying vec3 vTriWorldNormal;
varying vec3 vAnisoAxisView;`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
vStratumWeights = aStratumWeights;
vTriWorldPos = position;
vTriWorldNormal = normalize( normal );
vAnisoAxisView = normalize( normalMatrix * vec3( 0.58, 0.64, -0.50 ) );`,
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
varying vec3 vAnisoAxisView;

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

// Smooth continuous 3D micro-grain & crystalline facet interference (zero blocky floor() artifacts in dFdx/dFdy)
vec3 mp1 = vTriWorldPos * 14.5;
float microSmooth = sin( mp1.x ) * cos( mp1.y * 1.17 + 0.7 ) * sin( mp1.z * 0.93 - 0.4 );
vec3 mp2 = vTriWorldPos * 33.0 + vec3( 1.7, 3.1, 2.3 );
float microFine = sin( mp2.x + mp1.y ) * cos( mp2.y - mp1.z ) * sin( mp2.z + mp1.x );
float microGrain = microSmooth * 0.036 + microFine * 0.024;

// Faceted mineral sparkle field for obsidian/basalt crystal cleavage planes
vec3 fc = vTriWorldPos * 12.0;
float strataSparkle = pow( abs( sin( fc.x + cos( fc.y * 1.37 ) ) * cos( fc.z * 1.23 - sin( fc.x * 0.89 ) ) ), 1.4 );

float strataBumpH = clamp( strataSample.a + microGrain * ( 0.95 + sw.x * 0.65 ), 0.0, 1.0 );
float vMax = max( diffuseColor.r, max( diffuseColor.g, diffuseColor.b ) );
float vMin = min( diffuseColor.r, min( diffuseColor.g, diffuseColor.b ) );
float isNeutralDark = ( 1.0 - smoothstep( 0.115, 0.16, vMax ) ) * smoothstep( 0.65, 0.82, vMin / max( vMax, 1e-4 ) );
float isBedrock = clamp( max( isNeutralDark, 1.0 - smoothstep( 3.2, 3.85, vTriWorldPos.y ) ), 0.0, 1.0 );

vec3 nWorld = normalize( vTriWorldNormal );
float sunLit = smoothstep( 0.42, 0.72, vMax );
float slopeUp = smoothstep( 0.56, 0.78, nWorld.y );
float foothillTop = smoothstep( 0.62, 0.78, nWorld.y ) * smoothstep( 5.0, 5.5, vTriWorldPos.y ) * smoothstep( 0.048, 0.078, vMax );
float grassPatch = 0.5 + 0.5 * sin( vTriWorldPos.x * 0.38 + sin( vTriWorldPos.z * 0.29 ) ) * cos( vTriWorldPos.z * 0.41 - vTriWorldPos.x * 0.17 );
float grassMask = max( slopeUp * sunLit * ( 1.0 - sw.w * 0.85 ), isBedrock * foothillTop );
float exposedBasalt = isBedrock * ( 1.0 - foothillTop );

// Identify preservation_clay (sw = 0.65 sand / 0.35 earth, underground non-grass) for soft damp smooth sheen
float isClay = smoothstep( 0.22, 0.34, min( sw.x, sw.y ) ) * ( 1.0 - smoothstep( 0.04, 0.16, sw.z + sw.w ) ) * ( 1.0 - grassMask ) * ( 1.0 - exposedBasalt );

// Per-stratum micro-normal relief depth (sand fine, earth layered, limestone blocky, monolith faceted, clay smooth)
float strataReliefScale = sw.x * 0.82 + sw.y * 1.28 + sw.z * 1.48 + sw.w * 1.38;
strataReliefScale = mix( strataReliefScale, 0.42, isClay );
strataReliefScale = mix( strataReliefScale, 1.25, exposedBasalt );
strataReliefScale = mix( strataReliefScale, 0.56, grassMask * 0.92 );

vec3 strataLitRgb = diffuseColor.rgb * mix( vec3( 1.0 ), strataSample.rgb * 1.24 + microGrain, 0.90 );
// Soft damp clay smoothing blend
vec3 smoothClayRgb = diffuseColor.rgb * ( 0.94 + 0.16 * strataSample.a + microGrain * 0.35 );
strataLitRgb = mix( strataLitRgb, smoothClayRgb, isClay * 0.62 );

float bladeSpeckle = fract( sin( dot( floor( vTriWorldPos.xz * 18.0 ), vec2( 41.3, 289.1 ) ) ) * 19437.54 );
vec3 meadowGrassRgb = mix( vec3( 0.290, 0.522, 0.173 ), vec3( 0.392, 0.639, 0.220 ), clamp( grassPatch * 0.72 + bladeSpeckle * 0.28, 0.0, 1.0 ) );
meadowGrassRgb *= ( 0.84 + 0.28 * strataBumpH + microGrain * 0.8 );

// Unmistakable jet-black forged volcanic basalt (#0B0D11) underground & at island boundary walls
vec3 basaltRgb = vec3( 0.043, 0.051, 0.067 ) * ( 0.72 + 0.56 * strataBumpH + microGrain * 0.9 );
vec3 rockOrBasalt = mix( strataLitRgb, basaltRgb, exposedBasalt );
diffuseColor.rgb = mix( rockOrBasalt, meadowGrassRgb, grassMask * 0.92 );

float basaltCrystal = smoothstep( 0.80, 0.96, strataSparkle ) * smoothstep( 0.52, 0.90, strataBumpH );
totalEmissiveRadiance += vec3( 0.028, 0.038, 0.058 ) * basaltCrystal * exposedBasalt;
float monolithVein = smoothstep( 0.78, 0.96, strataSample.b ) * smoothstep( 0.70, 0.92, strataSample.g ) * sw.w * ( 1.0 - exposedBasalt );
totalEmissiveRadiance += vec3( 0.06, 0.22, 0.32 ) * monolithVein;`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
float strataTargetRoughness = sw.x * 0.91 + sw.y * 0.86 + sw.z * 0.79 + sw.w * ( 0.42 - 0.14 * strataSparkle );
strataTargetRoughness = mix( strataTargetRoughness, 0.46, isClay );
strataTargetRoughness = mix( strataTargetRoughness, 0.52, exposedBasalt );
strataTargetRoughness = mix( strataTargetRoughness, 0.93, grassMask * 0.92 );
roughnessFactor = clamp( strataTargetRoughness * ( 0.88 + 0.24 * ( roughnessFactor / max( roughness, 0.01 ) ) ), 0.22, 0.98 );`,
        )
        .replace(
          '#include <metalnessmap_fragment>',
          `#include <metalnessmap_fragment>
float strataTargetMetal = sw.x * 0.04 + sw.y * 0.05 + sw.z * 0.08 + sw.w * ( 0.22 + 0.16 * strataSparkle );
strataTargetMetal = mix( strataTargetMetal, 0.10, isClay );
strataTargetMetal = mix( strataTargetMetal, 0.16, exposedBasalt );
metalnessFactor = mix( strataTargetMetal, 0.02, grassMask * 0.92 );`,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `#ifdef USE_BUMPMAP
  vec2 dStrataBump = clamp( vec2( dFdx( strataBumpH ), dFdy( strataBumpH ) ), vec2( -0.32 ), vec2( 0.32 ) );
  normal = perturbNormalArb( - vViewPosition, normal, dStrataBump * bumpScale * strataReliefScale, faceDirection );
#endif`,
        )
        .replace(
          '#include <lights_fragment_end>',
          `#include <lights_fragment_end>
{
  vec3 viewDirFrag = normalize( vViewPosition );
  float directLightEnergy = clamp( dot( reflectedLight.directDiffuse, vec3( 0.333 ) ) * 1.35 + dot( reflectedLight.directSpecular, vec3( 0.333 ) ) * 3.0, 0.0, 2.2 );
  vec3 anisoAxis = normalize( vAnisoAxisView );
  vec3 anisoTangent = normalize( anisoAxis - normal * dot( anisoAxis, normal ) + vec3( 1e-4 ) );
  float anisoBand = pow( clamp( 1.0 - abs( dot( anisoTangent, viewDirFrag ) ), 0.0, 1.0 ), 5.0 );
  float monolithGlint = smoothstep( 0.56, 0.94, strataSparkle ) * ( 0.42 + 0.58 * anisoBand );
  reflectedLight.directSpecular += vec3( 0.52, 0.84, 1.0 ) * monolithGlint * directLightEnergy * sw.w * ( 1.0 - exposedBasalt ) * 0.82;
  reflectedLight.directSpecular += vec3( 0.42, 0.50, 0.66 ) * smoothstep( 0.76, 0.96, strataSparkle ) * directLightEnergy * exposedBasalt * 0.28;
  float clayFresnel = pow( clamp( 1.0 - max( dot( normal, viewDirFrag ), 0.0 ), 0.0, 1.0 ), 2.2 );
  reflectedLight.directSpecular += vec3( 0.86, 0.78, 0.58 ) * clayFresnel * directLightEnergy * isClay * 0.26;
}`,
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
          castShadow={shadowsOn}
          receiveShadow={shadowsOn}
        />
      ))}
    </group>
  );
}

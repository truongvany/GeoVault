/**
 * T12.3 — Custom GLSL Coastal Ocean & Animated Shoreline Foam (`IslandWater.tsx`).
 * Guardrails:
 * - Single draw call (`PlaneGeometry(280, 280, seg, seg)` centered at `[32, WATER_Y, 32]`).
 * - Positioned cleanly at `y = 4.85` (1.15m below `surfaceY = 6.0` foothills) and discards
 *   interior island fragments (`coastDist < -2.4`) so ocean NEVER floods surface camp or deep caves
 *   and has ZERO z-fighting.
 * - Hidden cleanly on Testing Sandbox Island (`isTestIsland === true`, where `surfaceY = 43`).
 * - Strictly ZERO `PointLight`s; cleanly `.dispose()`s geometry & ShaderMaterial on unmount.
 * - Atomic Zustand selectors only.
 */

import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useSettingsStore, type GraphicsQuality, type ViewDistanceMode } from '../store/settingsStore';
import { useGameStore } from '../store/useGameStore';
import type { ChapterId } from '../types/game';
import { CHAPTER_ATMOSPHERE, VIEW_DISTANCE_FOG_RANGE } from './SkyDome';

const ISLAND_CENTER_X = 32;
const ISLAND_CENTER_Z = 32;
// Normal Mountain Island foothills sit at y = 6.0..7.6 (`surfaceY = 6`);
// y = 4.85 keeps water cleanly below the coastal terrace while framing the island perimeter.
const WATER_Y = 4.85;
const WATER_EXTENT = 280;

const WATER_VERTEX_SHADER = /* glsl */ `
uniform float uTime;
uniform float uLowQuality;

varying vec3 vWorldPos;
varying vec3 vWaveNormal;
varying float vWaveHeight;

// Rounded-box SDF matching the 64x64 voxel island footprint [0..63]x[0..63]
float sdIslandBox( vec2 xz ) {
  vec2 p = xz - vec2( 31.5, 31.5 );
  vec2 b = vec2( 31.2, 31.2 );
  float r = 2.2;
  vec2 q = abs( p ) - b + r;
  return min( max( q.x, q.y ), 0.0 ) + length( max( q, 0.0 ) ) - r;
}

void main() {
  vec4 worldBase = modelMatrix * vec4( position, 1.0 );
  vec2 xz = worldBase.xz;

  // Attenuate vertical swell right against the coastal edge so waves never clip the foothills
  float coastSd = sdIslandBox( xz );
  float shoreCalm = smoothstep( -0.6, 5.0, coastSd );

  // Dual layered Gerstner-inspired travelling swells
  vec2 d1 = vec2( 0.82, 0.57 );
  vec2 d2 = vec2( -0.54, 0.84 );

  float p1 = dot( xz, d1 ) * 0.24 + uTime * 1.15;
  float p2 = dot( xz, d2 ) * 0.36 - uTime * 0.92;

  float a1 = 0.11 * shoreCalm;
  float a2 = 0.075 * shoreCalm;

  float h = sin( p1 ) * a1 + sin( p2 ) * a2;
  float dhdx = cos( p1 ) * d1.x * 0.24 * a1 + cos( p2 ) * d2.x * 0.36 * a2;
  float dhdz = cos( p1 ) * d1.y * 0.24 * a1 + cos( p2 ) * d2.y * 0.36 * a2;

  // Subtle horizontal Gerstner crest sharpening + third chop wave on medium/high/ultra
  vec2 horizOffset = vec2( 0.0 );
  if ( uLowQuality < 0.5 ) {
    vec2 d3 = vec2( 0.28, -0.96 );
    float p3 = dot( xz, d3 ) * 0.62 + uTime * 1.65;
    float a3 = 0.035 * shoreCalm;
    h += sin( p3 ) * a3;
    dhdx += cos( p3 ) * d3.x * 0.62 * a3;
    dhdz += cos( p3 ) * d3.y * 0.62 * a3;

    horizOffset = ( d1 * cos( p1 ) * a1 + d2 * cos( p2 ) * a2 ) * 0.55;
  }

  vec3 displaced = position;
  displaced.x += horizOffset.x;
  displaced.z += horizOffset.y;
  displaced.y += h;

  vec4 worldPos = modelMatrix * vec4( displaced, 1.0 );
  vWorldPos = worldPos.xyz;
  vWaveHeight = h;
  vWaveNormal = normalize( vec3( -dhdx, 1.0, -dhdz ) );

  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

const WATER_FRAGMENT_SHADER = /* glsl */ `
uniform float uTime;
uniform float uLowQuality;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uSkyColor;
uniform vec3 uHorizonColor;
uniform vec3 uDeepColor;
uniform vec3 uShallowColor;
uniform vec3 uFogColor;
uniform float uFogNear;
uniform float uFogFar;

varying vec3 vWorldPos;
varying vec3 vWaveNormal;
varying float vWaveHeight;

float hash21( vec2 p ) {
  p = fract( p * vec2( 127.1, 311.7 ) );
  p += dot( p, p + 34.23 );
  return fract( p.x * p.y );
}

float noise2D( vec2 p ) {
  vec2 i = floor( p );
  vec2 f = fract( p );
  vec2 u = f * f * ( 3.0 - 2.0 * f );
  float a = hash21( i );
  float b = hash21( i + vec2( 1.0, 0.0 ) );
  float c = hash21( i + vec2( 0.0, 1.0 ) );
  float d = hash21( i + vec2( 1.0, 1.0 ) );
  return mix( mix( a, b, u.x ), mix( c, d, u.x ), u.y );
}

float fbm3( vec2 p ) {
  float v = 0.0;
  float amp = 0.5;
  for ( int i = 0; i < 3; i++ ) {
    v += amp * noise2D( p );
    p = p * 2.03 + vec2( 17.1, 9.4 );
    amp *= 0.5;
  }
  return v;
}

float sdIslandBox( vec2 xz ) {
  vec2 p = xz - vec2( 31.5, 31.5 );
  vec2 b = vec2( 31.2, 31.2 );
  float r = 2.2;
  vec2 q = abs( p ) - b + r;
  return min( max( q.x, q.y ), 0.0 ) + length( max( q, 0.0 ) ) - r;
}

// Dual animated micro-ripple heightfield for fragment normal perturbation
float rippleHeight( vec2 xz, float t ) {
  vec2 uvA = xz * 0.42 + vec2( t * 0.28, t * 0.19 );
  vec2 uvB = xz * 0.68 + vec2( -t * 0.22, t * 0.31 );
  float rA = sin( uvA.x * 2.3 + sin( uvA.y * 1.7 + t * 0.7 ) ) * 0.5;
  float rB = cos( uvB.y * 2.1 - sin( uvB.x * 1.9 - t * 0.6 ) ) * 0.5;
  if ( uLowQuality > 0.5 ) {
    return ( rA + rB ) * 0.5;
  }
  float nC = noise2D( xz * 0.85 + vec2( t * 0.35, -t * 0.26 ) ) - 0.5;
  float nD = noise2D( xz * 1.65 - vec2( t * 0.42, t * 0.38 ) ) - 0.5;
  return ( rA + rB ) * 0.36 + nC * 0.42 + nD * 0.22;
}

void main() {
  vec2 xz = vWorldPos.xz;
  float boxSd = sdIslandBox( xz );

  // Organic FBM coastline perturbation so shoreline foam & mask never look like a rigid square
  float coastNoise = ( fbm3( xz * 0.085 ) - 0.5 ) * 2.4;
  float coastDist = boxSd + coastNoise;

  // Discard fragments safely inside the solid island / diggable mountain footprint (0 cave flooding!)
  if ( coastDist < -2.4 ) {
    discard;
  }

  vec3 toCam = cameraPosition - vWorldPos;
  float camDist = length( toCam );
  vec3 viewDir = toCam / max( camDist, 0.0001 );
  vec3 sunDir = normalize( uSunDir );

  // Compute crisp animated micro-ripple normal, attenuated gently with distance to prevent aliasing
  float eps = 0.22;
  float hC = rippleHeight( xz, uTime );
  float hX = rippleHeight( xz + vec2( eps, 0.0 ), uTime );
  float hZ = rippleHeight( xz + vec2( 0.0, eps ), uTime );
  float rippleFade = 1.0 - smoothstep( 26.0, 105.0, camDist );
  float rippleStrength = mix( 0.24, 0.14, uLowQuality ) * ( 0.3 + 0.7 * rippleFade );

  vec3 rippleN = normalize( vec3( ( hC - hX ) * rippleStrength / eps, 1.0, ( hC - hZ ) * rippleStrength / eps ) );
  vec3 N = normalize( vec3( vWaveNormal.x + rippleN.x, 1.0, vWaveNormal.z + rippleN.z ) );

  // Shallow-to-deep coastal color transition with subtle emerald subsurface scattering on wave crests
  float depthT = smoothstep( 0.0, 18.0, max( coastDist, 0.0 ) );
  vec3 waterBody = mix( uShallowColor, uDeepColor, depthT );
  float crestGlow = smoothstep( 0.01, 0.16, vWaveHeight + hC * 0.08 );
  float sss = pow( max( dot( viewDir, -sunDir ), 0.0 ), 3.0 ) * 0.35 + 0.15;
  waterBody += uShallowColor * crestGlow * sss * 0.42;

  // Physically plausible Schlick Fresnel reflection blending into sunlit chapter sky
  float ndotv = max( dot( N, viewDir ), 0.0 );
  float fresnel = 0.03 + 0.97 * pow( 1.0 - ndotv, 4.2 );
  vec3 skyReflect = mix( uSkyColor, uHorizonColor, 0.48 + 0.32 * ( 1.0 - ndotv ) );
  vec3 color = mix( waterBody, skyReflect, clamp( fresnel * 0.9, 0.04, 0.88 ) );

  // Crisp solar specular glints + broad warm sun-path sheen
  vec3 halfVec = normalize( sunDir + viewDir );
  float specDot = max( dot( N, halfVec ), 0.0 );
  float tightGlint = pow( specDot, 220.0 ) * 1.45;
  float broadSheen = pow( specDot, 28.0 ) * 0.24;
  color += uSunColor * ( tightGlint + broadSheen ) * ( 0.45 + 0.55 * rippleFade );

  // Animated organic white shoreline foam hugging the island perimeter
  if ( coastDist < 5.2 ) {
    float foamNoise = fbm3( xz * 0.38 + vec2( uTime * 0.16, -uTime * 0.12 ) );
    // Persistent surf rim hugging the outer stone coastline
    float shoreRim = 1.0 - smoothstep( -0.35, 1.45, coastDist + ( foamNoise - 0.5 ) * 1.05 );
    // Two gentle incoming foam ripples washing toward the island edge
    float wavePhase = sin( coastDist * 2.5 - uTime * 2.1 + foamNoise * 4.2 );
    float surfBand = smoothstep( 0.56, 0.92, wavePhase ) * ( 1.0 - smoothstep( 0.4, 4.4, coastDist ) );
    float lacyBreakup = smoothstep( 0.32, 0.72, foamNoise );
    float foamMask = clamp( shoreRim * ( 0.62 + 0.38 * lacyBreakup ) + surfBand * lacyBreakup * 0.78, 0.0, 1.0 );

    vec3 foamColor = mix( vec3( 0.92, 0.97, 0.99 ), uSunColor, 0.22 );
    color = mix( color, foamColor, foamMask * 0.86 );
  }

  // Smooth horizon fog fade matching viewDistance + outer radial perimeter fade so quad edge vanishes
  float distFog = smoothstep( uFogNear, uFogFar, camDist );
  float radialDist = length( xz - vec2( 32.0, 32.0 ) );
  float outerFade = smoothstep( 104.0, 134.0, radialDist );
  float totalFog = clamp( max( distFog, outerFade ), 0.0, 1.0 );
  color = mix( color, uFogColor, totalFog );

  gl_FragColor = vec4( color, 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

function getWaterSubdivisions(quality: GraphicsQuality): number {
  if (quality === 'low') return 16;
  if (quality === 'medium') return 32;
  return 64;
}

// Module-level scratch color (zero allocations in useFrame)
const SCRATCH_HORIZON_COLOR = new THREE.Color();

interface IslandWaterSurfaceProps {
  currentChapter: ChapterId;
  graphicsQuality: GraphicsQuality;
  viewDistance: ViewDistanceMode;
}

function IslandWaterSurface({
  currentChapter,
  graphicsQuality,
  viewDistance,
}: IslandWaterSurfaceProps): React.JSX.Element {
  const segments = getWaterSubdivisions(graphicsQuality);

  const geometry = useMemo(() => {
    const geo = new THREE.PlaneGeometry(WATER_EXTENT, WATER_EXTENT, segments, segments);
    geo.rotateX(-Math.PI / 2);
    return geo;
  }, [segments]);

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  const material = useMemo(() => {
    const initial = CHAPTER_ATMOSPHERE.dong_son;
    const [fogNear, fogFar] = VIEW_DISTANCE_FOG_RANGE.far;
    return new THREE.ShaderMaterial({
      vertexShader: WATER_VERTEX_SHADER,
      fragmentShader: WATER_FRAGMENT_SHADER,
      side: THREE.FrontSide,
      transparent: false,
      depthWrite: true,
      fog: false,
      uniforms: {
        uTime: { value: 0 },
        uLowQuality: { value: 0.0 },
        uSunDir: {
          value: new THREE.Vector3(initial.sunDir[0], initial.sunDir[1], initial.sunDir[2]).normalize(),
        },
        uSunColor: { value: new THREE.Color(initial.sunColor) },
        uSkyColor: { value: new THREE.Color(initial.midSkyColor) },
        uHorizonColor: { value: new THREE.Color(initial.horizonColor) },
        uDeepColor: { value: new THREE.Color(initial.deepWaterColor) },
        uShallowColor: { value: new THREE.Color(initial.shallowWaterColor) },
        uFogColor: { value: new THREE.Color(initial.horizonColor) },
        uFogNear: { value: fogNear },
        uFogFar: { value: fogFar },
      },
    });
  }, []);

  useEffect(() => {
    return () => {
      material.dispose();
    };
  }, [material]);

  const defaultFogRangeRef = useRef<readonly [number, number]>(VIEW_DISTANCE_FOG_RANGE.far);

  useEffect(() => {
    const palette = CHAPTER_ATMOSPHERE[currentChapter] ?? CHAPTER_ATMOSPHERE.dong_son;
    const range = VIEW_DISTANCE_FOG_RANGE[viewDistance] ?? VIEW_DISTANCE_FOG_RANGE.far;
    defaultFogRangeRef.current = range;

    material.uniforms.uSunDir.value
      .set(palette.sunDir[0], palette.sunDir[1], palette.sunDir[2])
      .normalize();
    material.uniforms.uSunColor.value.set(palette.sunColor);
    material.uniforms.uSkyColor.value.set(palette.midSkyColor);
    material.uniforms.uHorizonColor.value.set(palette.horizonColor);
    material.uniforms.uDeepColor.value.set(palette.deepWaterColor);
    material.uniforms.uShallowColor.value.set(palette.shallowWaterColor);
    material.uniforms.uFogColor.value.set(palette.horizonColor);
    SCRATCH_HORIZON_COLOR.set(palette.horizonColor);
    material.uniforms.uFogNear.value = range[0];
    material.uniforms.uFogFar.value = range[1];
    material.uniforms.uLowQuality.value = graphicsQuality === 'low' ? 1.0 : 0.0;
  }, [currentChapter, graphicsQuality, viewDistance, material]);

  useFrame(({ clock, scene }) => {
    material.uniforms.uTime.value = clock.elapsedTime;
    // Match SkyDome horizon outdoors and smoothly blend into dark cave fog underground (zero allocations)
    if (scene.fog instanceof THREE.Fog) {
      const caveBlend = Math.max(0, Math.min(1, (26 - scene.fog.near) / 18));
      material.uniforms.uFogColor.value
        .copy(SCRATCH_HORIZON_COLOR)
        .lerp(scene.fog.color, caveBlend);
      material.uniforms.uFogNear.value = scene.fog.near;
      material.uniforms.uFogFar.value = scene.fog.far;
    } else {
      const [near, far] = defaultFogRangeRef.current;
      material.uniforms.uFogColor.value.copy(SCRATCH_HORIZON_COLOR);
      material.uniforms.uFogNear.value = near;
      material.uniforms.uFogFar.value = far;
    }
  });

  return (
    <mesh
      name="geovault-island-water"
      position={[ISLAND_CENTER_X, WATER_Y, ISLAND_CENTER_Z]}
      geometry={geometry}
      material={material}
      frustumCulled={false}
      receiveShadow={false}
      castShadow={false}
    />
  );
}

export function IslandWater(): React.JSX.Element | null {
  const currentChapter = useGameStore((s) => s.currentChapter);
  const isTestIsland = useGameStore((s) => s.isTestIsland);
  const graphicsQuality = useSettingsStore((s) => s.graphicsQuality);
  const viewDistance = useSettingsStore((s) => s.viewDistance);

  // Testing Sandbox Island sits on an elevated flat plateau (y = 43) — hide ocean cleanly
  if (isTestIsland) {
    return null;
  }

  return (
    <IslandWaterSurface
      currentChapter={currentChapter}
      graphicsQuality={graphicsQuality}
      viewDistance={viewDistance}
    />
  );
}

/**
 * T12.3 — Chapter-Harmonized Daylight Sky Dome with Warm Sun Disc, View-Distance Atmospheric Haze
 * & Soft Procedural fBM Drifting Clouds.
 * Guardrails:
 * - Single draw call (`SphereGeometry(125, 24, 16)`, `BackSide`, `depthWrite: false`).
 * - Strictly ZERO `PointLight`s; cleanly `.dispose()`s geometry & ShaderMaterial on unmount.
 * - Atomic Zustand selectors only (`currentChapter`, `viewDistance`, `graphicsQuality`).
 */

import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useSettingsStore, type ViewDistanceMode } from '../store/settingsStore';
import { useGameStore } from '../store/useGameStore';
import type { ChapterId } from '../types/game';

export interface ChapterAtmospherePalette {
  zenithColor: string;
  midSkyColor: string;
  horizonColor: string;
  belowHorizonColor: string;
  sunColor: string;
  deepWaterColor: string;
  shallowWaterColor: string;
  sunDir: readonly [number, number, number];
}

/**
 * Shared Chapter Atmosphere LUT consumed by both `SkyDome.tsx` and `IslandWater.tsx`
 * so sky gradient, solar speculars, water reflections, and horizon fog melt seamlessly together.
 */
export const CHAPTER_ATMOSPHERE: Readonly<Record<ChapterId, ChapterAtmospherePalette>> = {
  dong_son: {
    zenithColor: '#1E56B5',
    midSkyColor: '#5DA6EB',
    horizonColor: '#CBE4F9',
    belowHorizonColor: '#8FBCD9',
    sunColor: '#FFF5DA',
    deepWaterColor: '#0A3E54',
    shallowWaterColor: '#1F8B86',
    sunDir: [0.42, 0.78, 0.24],
  },
  cham_pa: {
    zenithColor: '#215FA8',
    midSkyColor: '#6EB4E6',
    horizonColor: '#DBE5EC',
    belowHorizonColor: '#98BDCB',
    sunColor: '#FFE5BD',
    deepWaterColor: '#0A4864',
    shallowWaterColor: '#25998E',
    sunDir: [0.42, 0.78, 0.24],
  },
  imperial_citadel: {
    zenithColor: '#224C99',
    midSkyColor: '#6498DA',
    horizonColor: '#CFE1F4',
    belowHorizonColor: '#8CAECA',
    sunColor: '#FFFDF2',
    deepWaterColor: '#0C3952',
    shallowWaterColor: '#207E84',
    sunDir: [0.42, 0.78, 0.24],
  },
};

export const VIEW_DISTANCE_FOG_RANGE: Readonly<Record<ViewDistanceMode, readonly [number, number]>> = {
  near: [36, 88],
  medium: [48, 112],
  far: [58, 134],
};

const VIEW_DISTANCE_HAZE: Readonly<Record<ViewDistanceMode, number>> = {
  near: 0.36,
  medium: 0.2,
  far: 0.08,
};

const SKY_VERTEX_SHADER = /* glsl */ `
varying vec3 vWorldDir;
void main() {
  vWorldDir = normalize( position );
  vec4 mvPosition = modelViewMatrix * vec4( position, 1.0 );
  gl_Position = projectionMatrix * mvPosition;
}
`;

const SKY_FRAGMENT_SHADER = /* glsl */ `
uniform float uTime;
uniform vec3 uSunDir;
uniform vec3 uZenithColor;
uniform vec3 uMidSkyColor;
uniform vec3 uHorizonColor;
uniform vec3 uBelowHorizonColor;
uniform vec3 uSunColor;
uniform float uHazeStrength;
uniform float uLowQuality;

varying vec3 vWorldDir;

float hash21( vec2 p ) {
  p = fract( p * vec2( 123.34, 456.21 ) );
  p += dot( p, p + 45.32 );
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

float cloudFbm( vec2 p ) {
  float v = 0.0;
  float amp = 0.52;
  for ( int i = 0; i < 4; i++ ) {
    v += amp * noise2D( p );
    p = p * 2.04 + vec2( 13.7, 7.3 );
    amp *= 0.5;
  }
  return v;
}

void main() {
  vec3 dir = normalize( vWorldDir );
  vec3 sunDir = normalize( uSunDir );
  float h = clamp( dir.y, 0.0, 1.0 );

  // Rich zenith blue -> crisp azure -> soft luminous horizon mist
  float midBlendEnd = mix( 0.28, 0.42, uHazeStrength );
  vec3 sky = mix( uHorizonColor, uMidSkyColor, smoothstep( 0.0, midBlendEnd, h ) );
  sky = mix( sky, uZenithColor, smoothstep( 0.22, 0.84, h ) );

  // Subtle view-distance atmospheric horizon mist lift so sky + ocean + fog blend seamlessly
  float hazeBand = exp( -max( dir.y, 0.0 ) * mix( 10.0, 4.8, uHazeStrength ) );
  sky = mix( sky, uHorizonColor, hazeBand * ( 0.22 + uHazeStrength * 0.58 ) );

  // Smooth transition below horizon to avoid hard seam beneath ocean plane
  if ( dir.y < 0.0 ) {
    float belowT = smoothstep( 0.0, -0.28, dir.y );
    sky = mix( uHorizonColor, uBelowHorizonColor, belowT );
  }

  // Warm chapter-matched solar halo & crisp sun disc
  float sunDot = max( dot( dir, sunDir ), 0.0 );
  sky += uSunColor * pow( sunDot, 9.0 ) * 0.24;
  sky += mix( uSunColor, vec3( 1.0 ), 0.35 ) * smoothstep( 0.9965, 0.9992, sunDot ) * 0.95;

  // Soft drifting white fBM clouds projected onto upper sky hemisphere
  if ( dir.y > 0.02 ) {
    vec2 cloudUv = dir.xz / ( dir.y + 0.24 ) * 1.45;
    cloudUv += vec2( uTime * 0.014, uTime * 0.006 );
    float c = cloudFbm( cloudUv );
    float combined = c;
    if ( uLowQuality < 0.5 ) {
      float cDetail = cloudFbm( cloudUv * 2.1 - vec2( uTime * 0.008, 0.0 ) );
      combined = c * 0.78 + cDetail * 0.22;
    }
    float density = smoothstep( 0.48, 0.78, combined );
    float horizonFade = smoothstep( 0.02, 0.22 + uHazeStrength * 0.14, dir.y );
    vec3 cloudColor = mix(
      mix( vec3( 0.93, 0.96, 1.0 ), uHorizonColor, 0.22 ),
      mix( vec3( 1.0, 0.99, 0.96 ), uSunColor, 0.38 ),
      pow( sunDot, 3.0 ) * 0.65
    );
    float cloudOpacity = mix( 0.72, 0.54, uHazeStrength );
    sky = mix( sky, cloudColor, density * horizonFade * cloudOpacity );
  }

  gl_FragColor = vec4( sky, 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export function SkyDome(): React.JSX.Element {
  const currentChapter = useGameStore((s) => s.currentChapter);
  const viewDistance = useSettingsStore((s) => s.viewDistance);
  const graphicsQuality = useSettingsStore((s) => s.graphicsQuality);

  const meshRef = useRef<THREE.Mesh | null>(null);

  const { geometry, material } = useMemo(() => {
    const initial = CHAPTER_ATMOSPHERE.dong_son;
    const geo = new THREE.SphereGeometry(125, 24, 16);
    const mat = new THREE.ShaderMaterial({
      vertexShader: SKY_VERTEX_SHADER,
      fragmentShader: SKY_FRAGMENT_SHADER,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTime: { value: 0 },
        uSunDir: {
          value: new THREE.Vector3(initial.sunDir[0], initial.sunDir[1], initial.sunDir[2]).normalize(),
        },
        uZenithColor: { value: new THREE.Color(initial.zenithColor) },
        uMidSkyColor: { value: new THREE.Color(initial.midSkyColor) },
        uHorizonColor: { value: new THREE.Color(initial.horizonColor) },
        uBelowHorizonColor: { value: new THREE.Color(initial.belowHorizonColor) },
        uSunColor: { value: new THREE.Color(initial.sunColor) },
        uHazeStrength: { value: VIEW_DISTANCE_HAZE.far },
        uLowQuality: { value: 0.0 },
      },
    });
    return { geometry: geo, material: mat };
  }, []);

  // Synchronize chapter sky palette & view-distance atmospheric haze without recreating material
  useEffect(() => {
    const palette = CHAPTER_ATMOSPHERE[currentChapter] ?? CHAPTER_ATMOSPHERE.dong_son;
    material.uniforms.uZenithColor.value.set(palette.zenithColor);
    material.uniforms.uMidSkyColor.value.set(palette.midSkyColor);
    material.uniforms.uHorizonColor.value.set(palette.horizonColor);
    material.uniforms.uBelowHorizonColor.value.set(palette.belowHorizonColor);
    material.uniforms.uSunColor.value.set(palette.sunColor);
    material.uniforms.uSunDir.value
      .set(palette.sunDir[0], palette.sunDir[1], palette.sunDir[2])
      .normalize();
    material.uniforms.uHazeStrength.value = VIEW_DISTANCE_HAZE[viewDistance] ?? VIEW_DISTANCE_HAZE.far;
    material.uniforms.uLowQuality.value = graphicsQuality === 'low' ? 1.0 : 0.0;
  }, [currentChapter, viewDistance, graphicsQuality, material]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useFrame(({ camera, clock }) => {
    material.uniforms.uTime.value = clock.elapsedTime;
    if (meshRef.current) {
      meshRef.current.position.set(camera.position.x, 12, camera.position.z);
    }
  });

  return (
    <mesh
      ref={meshRef}
      name="geovault-sky-dome"
      geometry={geometry}
      material={material}
      frustumCulled={false}
      renderOrder={-10}
    />
  );
}

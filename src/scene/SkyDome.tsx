/**
 * Daylight Blue Sky Dome with Warm Sun Disc & Soft Procedural fBM Drifting Clouds.
 * Guardrails:
 * - Single draw call (`SphereGeometry(125, 24, 16)`, `BackSide`, `depthWrite: false`).
 * - Strictly ZERO `PointLight`s; cleanly `.dispose()`s geometry & ShaderMaterial on unmount.
 */

import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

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
  float h = clamp( dir.y, 0.0, 1.0 );

  // Rich zenith blue -> crisp azure -> soft luminous horizon mist
  vec3 sky = mix( uHorizonColor, uMidSkyColor, smoothstep( 0.0, 0.28, h ) );
  sky = mix( sky, uZenithColor, smoothstep( 0.22, 0.82, h ) );

  // Subtle warm sun halo & crisp solar disc
  float sunDot = max( dot( dir, normalize( uSunDir ) ), 0.0 );
  sky += vec3( 1.0, 0.94, 0.80 ) * pow( sunDot, 10.0 ) * 0.22;
  sky += vec3( 1.0, 0.98, 0.90 ) * smoothstep( 0.9965, 0.9992, sunDot ) * 0.95;

  // Soft drifting white fBM clouds projected onto upper sky hemisphere
  if ( dir.y > 0.02 ) {
    vec2 cloudUv = dir.xz / ( dir.y + 0.24 ) * 1.45;
    cloudUv += vec2( uTime * 0.014, uTime * 0.006 );
    float c = cloudFbm( cloudUv );
    float cDetail = cloudFbm( cloudUv * 2.1 - vec2( uTime * 0.008, 0.0 ) );
    float density = smoothstep( 0.48, 0.78, c * 0.78 + cDetail * 0.22 );
    float horizonFade = smoothstep( 0.02, 0.20, dir.y );
    vec3 cloudColor = mix( vec3( 0.93, 0.96, 1.0 ), vec3( 1.0, 0.99, 0.96 ), pow( sunDot, 3.0 ) * 0.6 );
    sky = mix( sky, cloudColor, density * horizonFade * 0.72 );
  }

  gl_FragColor = vec4( sky, 1.0 );
}
`;

export function SkyDome(): React.JSX.Element {
  const meshRef = useRef<THREE.Mesh | null>(null);

  const { geometry, material } = useMemo(() => {
    const geo = new THREE.SphereGeometry(125, 24, 16);
    const mat = new THREE.ShaderMaterial({
      vertexShader: SKY_VERTEX_SHADER,
      fragmentShader: SKY_FRAGMENT_SHADER,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTime: { value: 0 },
        uSunDir: { value: new THREE.Vector3(0.42, 0.78, 0.24).normalize() },
        uZenithColor: { value: new THREE.Color('#2563EB') },
        uMidSkyColor: { value: new THREE.Color('#60A5FA') },
        uHorizonColor: { value: new THREE.Color('#E0F2FE') },
      },
    });
    return { geometry: geo, material: mat };
  }, []);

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

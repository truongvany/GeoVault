/**
 * T12.4 — Realistic Surface-Hugging 4-Stage Rock Fracture Overlay (`25% / 50% / 75% / 95%`).
 * Uses a 1024×1024 2×2 progressive dark rock fracture CanvasTexture atlas (`#0A0705` jagged
 * fissure cores + chipped pale-stone bevel highlights + smooth radial perimeter fade, ZERO flat
 * yellow lines) oriented to `worldRuntime.digHitNormal` (`+0.03m` along normal, `polygonOffset` +
 * `depthWrite={false}`) plus 5 faceted 3D separating rock wedges matching `STRATA[stratumId].color`.
 * Guardrails: 0 `PointLight`s, 0 React `useState` in `useFrame`, full `.dispose()` on unmount.
 */

import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { STRATA } from '../data/strata';
import { useGameStore } from '../store/useGameStore';
import { worldRuntime } from '../store/worldRuntime';
import { createRockFractureAtlasTexture } from './textures';

const Z_AXIS = new THREE.Vector3(0, 0, 1);
const ORTHO_X = new THREE.Vector3(1, 0, 0);
const SCRATCH_NORMAL = new THREE.Vector3();
const SCRATCH_QUAT = new THREE.Quaternion();
const SCRATCH_COLOR = new THREE.Color();

// 2×2 atlas quadrant UV origins (inset 0.004 to eliminate bilinear edge bleed)
const STAGE_QUAD_OFFSETS: readonly [number, number][] = [
  [0.004, 0.004], // Stage 0 (~25% damage)
  [0.504, 0.004], // Stage 1 (~50% damage)
  [0.004, 0.504], // Stage 2 (~75% damage)
  [0.504, 0.504], // Stage 3 (~95% damage)
];

interface RockWedgeSpec {
  angle: number;
  baseRadius: number;
  scale: [number, number, number];
  rotZ: number;
}

const ROCK_WEDGE_SPECS: readonly RockWedgeSpec[] = [
  { angle: 0.22, baseRadius: 0.11, scale: [1.15, 0.85, 0.36], rotZ: 0.4 },
  { angle: 1.48, baseRadius: 0.12, scale: [0.95, 1.12, 0.32], rotZ: 1.2 },
  { angle: 2.68, baseRadius: 0.10, scale: [1.18, 0.92, 0.38], rotZ: 2.1 },
  { angle: 3.92, baseRadius: 0.12, scale: [1.02, 1.08, 0.34], rotZ: 3.5 },
  { angle: 5.18, baseRadius: 0.11, scale: [1.10, 0.88, 0.35], rotZ: 4.9 },
];

export function DigCrackOverlay(): React.JSX.Element {
  const rootRef = useRef<THREE.Group | null>(null);
  const decalRef = useRef<THREE.Mesh | null>(null);
  const wedgeRefs = useRef<(THREE.Mesh | null)[]>([]);
  const currentStageRef = useRef<-1 | 0 | 1 | 2 | 3>(-1);
  const lastStratumRef = useRef<string>('');

  const { fractureAtlas, decalGeometry, decalMaterial, wedgeGeometry, wedgeMaterial } =
    useMemo(() => {
      const atlasTex = createRockFractureAtlasTexture();

      const dGeo = new THREE.PlaneGeometry(1.16, 1.16);
      const dMat = new THREE.MeshStandardMaterial({
        map: atlasTex,
        transparent: true,
        opacity: 0.96,
        roughness: 0.94,
        metalness: 0.04,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -3,
        side: THREE.DoubleSide,
      });

      // Faceted angular rock wedge geometry
      const wGeo = new THREE.DodecahedronGeometry(0.145, 0);
      const wMat = new THREE.MeshStandardMaterial({
        color: '#8B7355',
        roughness: 0.92,
        metalness: 0.05,
        flatShading: true,
      });

      return {
        fractureAtlas: atlasTex,
        decalGeometry: dGeo,
        decalMaterial: dMat,
        wedgeGeometry: wGeo,
        wedgeMaterial: wMat,
      };
    }, []);

  useEffect(() => {
    return () => {
      fractureAtlas.dispose();
      decalGeometry.dispose();
      decalMaterial.dispose();
      wedgeGeometry.dispose();
      wedgeMaterial.dispose();
    };
  }, [fractureAtlas, decalGeometry, decalMaterial, wedgeGeometry, wedgeMaterial]);

  useFrame(({ clock }) => {
    const root = rootRef.current;
    const decal = decalRef.current;
    if (!root || !decal) return;

    const store = useGameStore.getState();
    const digProgress = store.digProgress;
    const hitPoint = worldRuntime.digHitPoint;
    const hitNormal = worldRuntime.digHitNormal;

    if (
      store.activeTool !== 'pickaxe' ||
      store.crosshairTarget.kind !== 'stratum' ||
      digProgress <= 0.05 ||
      !hitPoint ||
      !hitNormal
    ) {
      root.visible = false;
      return;
    }

    // 4 progressive fracture stages: 25% (0), 50% (1), 75% (2), 95% (3)
    const stage: 0 | 1 | 2 | 3 =
      digProgress < 0.35 ? 0 : digProgress < 0.62 ? 1 : digProgress < 0.85 ? 2 : 3;
    if (currentStageRef.current !== stage) {
      currentStageRef.current = stage;
      const [ox, oy] = STAGE_QUAD_OFFSETS[stage];
      fractureAtlas.offset.set(ox, oy);
    }

    // Match 3D rock wedge color dynamically to the stratum currently being mined
    const stratumId = store.crosshairTarget.stratumId;
    if (stratumId && stratumId !== lastStratumRef.current) {
      lastStratumRef.current = stratumId;
      const stratumDef = STRATA[stratumId];
      if (stratumDef) {
        SCRATCH_COLOR.set(stratumDef.color).multiplyScalar(0.86);
        wedgeMaterial.color.copy(SCRATCH_COLOR);
      }
    }

    SCRATCH_NORMAL.set(hitNormal[0], hitNormal[1], hitNormal[2]);
    if (SCRATCH_NORMAL.lengthSq() < 1e-6) {
      SCRATCH_NORMAL.copy(Z_AXIS);
    } else {
      SCRATCH_NORMAL.normalize();
    }

    if (Z_AXIS.dot(SCRATCH_NORMAL) < -0.999) {
      SCRATCH_QUAT.setFromAxisAngle(ORTHO_X, Math.PI);
    } else {
      SCRATCH_QUAT.setFromUnitVectors(Z_AXIS, SCRATCH_NORMAL);
    }

    root.visible = true;
    root.position.set(hitPoint[0], hitPoint[1], hitPoint[2]);
    root.quaternion.copy(SCRATCH_QUAT);

    // Recessed crack decal plane hugging the rock surface (+0.03m along local +Z normal)
    const decalScale = 0.76 + digProgress * 0.48;
    decal.position.set(0, 0, 0.03);
    decal.scale.set(decalScale, decalScale, 1);
    decalMaterial.opacity = Math.min(0.98, 0.76 + digProgress * 0.22);

    // 5 separating 3D angular rock wedges (appear at digProgress >= 0.30, separate 0.02m -> 0.14m)
    const showWedges = digProgress >= 0.3;
    const splitT = showWedges ? Math.min(1, (digProgress - 0.3) / 0.7) : 0;
    const t = clock.elapsedTime;
    const tremor = splitT > 0.65 ? Math.sin(t * 68) * 0.008 * splitT : 0;

    for (let i = 0; i < ROCK_WEDGE_SPECS.length; i++) {
      const wedge = wedgeRefs.current[i];
      if (!wedge) continue;
      wedge.visible = showWedges;
      if (!showWedges) continue;

      const spec = ROCK_WEDGE_SPECS[i];
      const cosA = Math.cos(spec.angle);
      const sinA = Math.sin(spec.angle);
      const sepDist = spec.baseRadius + 0.02 + splitT * 0.12;
      const liftZ = 0.008 + splitT * 0.055;
      const tilt = 0.12 + splitT * 0.42;
      const grow = 0.75 + splitT * 0.35;

      wedge.position.set(cosA * sepDist + tremor, sinA * sepDist, liftZ);
      wedge.rotation.set(-sinA * tilt, cosA * tilt, spec.rotZ + splitT * 0.18);
      wedge.scale.set(spec.scale[0] * grow, spec.scale[1] * grow, spec.scale[2] * grow);
    }
  });

  return (
    <group ref={rootRef} name="geovault-dig-crack-overlay" visible={false}>
      {/* Recessed razor-sharp angular fracture web */}
      <mesh
        ref={decalRef}
        geometry={decalGeometry}
        material={decalMaterial}
        frustumCulled={false}
        renderOrder={8}
      />

      {/* 5 Separating 3D Angular Fractured Rock Wedges */}
      {ROCK_WEDGE_SPECS.map((_, idx) => (
        <mesh
          key={`rock_wedge_${idx}`}
          ref={(el) => {
            wedgeRefs.current[idx] = el;
          }}
          geometry={wedgeGeometry}
          material={wedgeMaterial}
          visible={false}
          frustumCulled={false}
          castShadow={false}
          receiveShadow={false}
        />
      ))}
    </group>
  );
}

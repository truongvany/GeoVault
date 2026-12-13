/**
 * Progressive 3D Fracturing Rock Shards + Recessed Crack Web Overlay.
 * Aligns a crisp 512×512 pure-alpha angular fracture decal flush to `worldRuntime.digHitPoint`
 * (`+0.025m` along normal) + 5 faceted 3D rock wedge chunks matching `STRATA[stratumId].color`
 * that physically separate outward (`0.02m -> 0.14m`) and tilt as `digProgress` climbs `0.30 -> 1.0`.
 * Guardrails: 0 `PointLight`s, 0 React `useState` in `useFrame`, full `.dispose()` on unmount.
 */

import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { STRATA } from '../data/strata';
import { useGameStore } from '../store/useGameStore';
import { worldRuntime } from '../store/worldRuntime';
import { getCrackDecalTexture } from './textures';

const Z_AXIS = new THREE.Vector3(0, 0, 1);
const ORTHO_X = new THREE.Vector3(1, 0, 0);
const SCRATCH_NORMAL = new THREE.Vector3();
const SCRATCH_QUAT = new THREE.Quaternion();
const SCRATCH_COLOR = new THREE.Color();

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
  const currentStageRef = useRef<0 | 1 | 2 | 3>(0);
  const lastStratumRef = useRef<string>('');

  const { decalGeometry, decalMaterial, wedgeGeometry, wedgeMaterial, textures } = useMemo(() => {
    const tex1 = getCrackDecalTexture(1);
    const tex2 = getCrackDecalTexture(2);
    const tex3 = getCrackDecalTexture(3);

    const dGeo = new THREE.PlaneGeometry(1.12, 1.12);
    const dMat = new THREE.MeshBasicMaterial({
      map: tex1,
      transparent: true,
      alphaTest: 0.05,
      opacity: 0.94,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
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
      decalGeometry: dGeo,
      decalMaterial: dMat,
      wedgeGeometry: wGeo,
      wedgeMaterial: wMat,
      textures: [tex1, tex2, tex3] as const,
    };
  }, []);

  useEffect(() => {
    return () => {
      decalGeometry.dispose();
      decalMaterial.dispose();
      wedgeGeometry.dispose();
      wedgeMaterial.dispose();
    };
  }, [decalGeometry, decalMaterial, wedgeGeometry, wedgeMaterial]);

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

    const stage: 1 | 2 | 3 = digProgress < 0.36 ? 1 : digProgress < 0.7 ? 2 : 3;
    if (currentStageRef.current !== stage) {
      currentStageRef.current = stage;
      decalMaterial.map = textures[stage - 1];
      decalMaterial.needsUpdate = true;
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

    // Recessed crack decal plane flush to rock surface (+0.025m along local +Z normal)
    const decalScale = 0.72 + digProgress * 0.46;
    decal.position.set(0, 0, 0.025);
    decal.scale.set(decalScale, decalScale, 1);
    decalMaterial.opacity = Math.min(0.96, 0.74 + digProgress * 0.22);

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

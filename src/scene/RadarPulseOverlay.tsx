/**
 * T6.4 — 3D Expanding Radar Wave Rings & Detected Chest X-Ray Beacons.
 *
 * Guardrails:
 * - STRICTLY ZERO `THREE.PointLight`s (uses additive `MeshBasicMaterial` + Selective Bloom).
 * - Zero per-frame allocations (pre-allocated ring & marker pools).
 * - Cleanly `.dispose()` every manually created `BufferGeometry` and `Material` on unmount.
 */

import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { CHEST_TIER_DROP_TABLES } from '../data/dropTables';
import { getRadarTier } from '../data/equipment';
import { useGameStore } from '../store/useGameStore';
import { worldRuntime } from '../store/worldRuntime';

const WAVE_RING_COUNT = 3;
const WAVE_CYCLE_SEC = 2.1;
const PULSE_VISIBLE_SEC = 3.2;
const MAX_CHEST_MARKERS = 16;

const DEFAULT_CYAN = new THREE.Color('#22D3EE');
const HINT_GOLD = new THREE.Color('#FACC15');

export function RadarPulseOverlay(): React.JSX.Element {
  const activeTool = useGameStore((s) => s.activeTool);
  const radarLevel = useGameStore((s) => s.equipment.radarLevel);
  const lastRadarScan = useGameStore((s) => s.lastRadarScan);

  const rootGroupRef = useRef<THREE.Group | null>(null);
  const waveRingRefs = useRef<(THREE.Mesh | null)[]>([]);
  const boundaryRingRef = useRef<THREE.Mesh | null>(null);
  const markerGroupRefs = useRef<(THREE.Group | null)[]>([]);
  const markerRingRefs = useRef<(THREE.Mesh | null)[]>([]);
  const markerCoreRefs = useRef<(THREE.Mesh | null)[]>([]);

  const pulseRemainingRef = useRef<number>(0);
  const waveTimeRef = useRef<number>(0);

  // Trigger a visible pulse window whenever a new scan arrives
  useEffect(() => {
    if (lastRadarScan) {
      pulseRemainingRef.current = PULSE_VISIBLE_SEC;
    }
  }, [lastRadarScan]);

  // Shared geometries & per-instance materials (all disposed on unmount)
  const resources = useMemo(() => {
    // Unit horizontal ring (radius 1.0, thin glowing band) scaled dynamically to scanRadius
    const waveGeo = new THREE.RingGeometry(0.93, 1.0, 64);
    waveGeo.rotateX(-Math.PI / 2);

    const boundaryGeo = new THREE.RingGeometry(0.985, 1.0, 72);
    boundaryGeo.rotateX(-Math.PI / 2);

    const markerRingGeo = new THREE.RingGeometry(0.42, 0.54, 32);
    markerRingGeo.rotateX(-Math.PI / 2);

    const markerCoreGeo = new THREE.OctahedronGeometry(0.24, 0);

    const waveMats: THREE.MeshBasicMaterial[] = Array.from(
      { length: WAVE_RING_COUNT },
      () =>
        new THREE.MeshBasicMaterial({
          color: new THREE.Color('#22D3EE'),
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
        }),
    );

    const boundaryMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#38BDF8'),
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });

    const markerRingMats: THREE.MeshBasicMaterial[] = Array.from(
      { length: MAX_CHEST_MARKERS },
      () =>
        new THREE.MeshBasicMaterial({
          color: new THREE.Color('#22D3EE'),
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthTest: false,
          depthWrite: false,
          toneMapped: false,
        }),
    );

    const markerCoreMats: THREE.MeshBasicMaterial[] = Array.from(
      { length: MAX_CHEST_MARKERS },
      () =>
        new THREE.MeshBasicMaterial({
          color: new THREE.Color('#22D3EE'),
          transparent: true,
          opacity: 0,
          wireframe: true,
          blending: THREE.AdditiveBlending,
          depthTest: false,
          depthWrite: false,
          toneMapped: false,
        }),
    );

    return {
      waveGeo,
      boundaryGeo,
      markerRingGeo,
      markerCoreGeo,
      waveMats,
      boundaryMat,
      markerRingMats,
      markerCoreMats,
    };
  }, []);

  useEffect(() => {
    return () => {
      resources.waveGeo.dispose();
      resources.boundaryGeo.dispose();
      resources.markerRingGeo.dispose();
      resources.markerCoreGeo.dispose();
      for (const m of resources.waveMats) m.dispose();
      resources.boundaryMat.dispose();
      for (const m of resources.markerRingMats) m.dispose();
      for (const m of resources.markerCoreMats) m.dispose();
    };
  }, [resources]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const isRadarEquipped = activeTool === 'radar';

    if (!isRadarEquipped && pulseRemainingRef.current > 0) {
      pulseRemainingRef.current = Math.max(0, pulseRemainingRef.current - dt);
    }

    const activeAlpha = isRadarEquipped
      ? 1.0
      : Math.min(1, pulseRemainingRef.current / 0.8);

    if (activeAlpha <= 0.001) {
      if (rootGroupRef.current) rootGroupRef.current.visible = false;
      return;
    }

    if (rootGroupRef.current) rootGroupRef.current.visible = true;
    waveTimeRef.current += dt;

    const phys = worldRuntime.playerPhysics;
    const px = phys.position[0];
    const py = phys.position[1] + 0.14;
    const pz = phys.position[2];

    const scanRadius =
      lastRadarScan?.scanRadiusM ?? getRadarTier(radarLevel).scanRadiusM;

    // 1. Update staggered 3D expanding ground wave rings around player's feet
    for (let i = 0; i < WAVE_RING_COUNT; i++) {
      const mesh = waveRingRefs.current[i];
      const mat = resources.waveMats[i];
      if (!mesh || !mat) continue;

      const phase = ((waveTimeRef.current / WAVE_CYCLE_SEC) + i / WAVE_RING_COUNT) % 1;
      const radius = 0.55 + phase * Math.max(0.5, scanRadius - 0.55);
      mesh.position.set(px, py, pz);
      mesh.scale.set(radius, 1, radius);

      // Smooth fade-in then fade-out toward scanRadius edge
      const fadeIn = Math.min(1, phase / 0.12);
      const fadeOut = (1 - phase) * (1 - phase);
      mat.opacity = 0.62 * fadeIn * fadeOut * activeAlpha;
    }

    // 2. Subtle outer coverage boundary ring matching scanRadius
    if (boundaryRingRef.current) {
      boundaryRingRef.current.position.set(px, py, pz);
      boundaryRingRef.current.scale.set(scanRadius, 1, scanRadius);
      resources.boundaryMat.opacity =
        (0.16 + 0.06 * Math.sin(waveTimeRef.current * 3.0)) * activeAlpha;
    }

    // 3. Subtle glowing X-ray rings & markers at detected BuriedChest positions
    const pings = lastRadarScan?.pings ?? [];
    const chests = worldRuntime.buriedChests;
    let markerIdx = 0;

    for (let i = 0; i < pings.length && markerIdx < MAX_CHEST_MARKERS; i++) {
      const ping = pings[i];
      let chestPos = ping.worldPosition;
      if (!chestPos) {
        const chest = chests.find((c) => c.id === ping.chestId && !c.extracted);
        if (!chest) continue;
        chestPos = chest.position;
      }

      const group = markerGroupRefs.current[markerIdx];
      const ringMesh = markerRingRefs.current[markerIdx];
      const coreMesh = markerCoreRefs.current[markerIdx];
      const ringMat = resources.markerRingMats[markerIdx];
      const coreMat = resources.markerCoreMats[markerIdx];

      if (group && ringMesh && coreMesh && ringMat && coreMat) {
        group.visible = true;
        group.position.set(chestPos[0], chestPos[1], chestPos[2]);

        const pulse = 0.5 + 0.5 * Math.sin(waveTimeRef.current * 5.2 + markerIdx * 0.9);
        const ringScale = 0.85 + pulse * 0.65;
        ringMesh.scale.set(ringScale, 1, ringScale);

        coreMesh.rotation.y = waveTimeRef.current * 1.6 + markerIdx;
        coreMesh.rotation.x = Math.sin(waveTimeRef.current * 1.1 + markerIdx) * 0.35;

        if (ping.isHinted) {
          ringMat.color.copy(HINT_GOLD);
          coreMat.color.copy(HINT_GOLD);
        } else if (ping.tier) {
          const hex = CHEST_TIER_DROP_TABLES[ping.tier].radarColor;
          ringMat.color.set(hex);
          coreMat.color.set(hex);
        } else {
          ringMat.color.copy(DEFAULT_CYAN);
          coreMat.color.copy(DEFAULT_CYAN);
        }

        // Stronger visibility as player approaches or at Lv.5 X-ray
        const proximityBoost = 0.45 + ping.normalizedProximity * 0.55;
        ringMat.opacity = (0.38 + pulse * 0.32) * proximityBoost * activeAlpha;
        coreMat.opacity = (0.28 + pulse * 0.28) * proximityBoost * activeAlpha;
      }

      markerIdx++;
    }

    // Hide unused pooled chest markers
    for (let i = markerIdx; i < MAX_CHEST_MARKERS; i++) {
      const group = markerGroupRefs.current[i];
      if (group) group.visible = false;
    }
  });

  return (
    <group ref={rootGroupRef} name="geovault-radar-pulse-overlay" visible={false}>
      {/* Expanding 3D ground wave rings */}
      {resources.waveMats.map((mat, idx) => (
        <mesh
          key={`wave_${idx}`}
          ref={(el) => {
            waveRingRefs.current[idx] = el;
          }}
          geometry={resources.waveGeo}
          material={mat}
          frustumCulled={false}
          renderOrder={5}
        />
      ))}

      {/* Scan radius coverage boundary ring */}
      <mesh
        ref={boundaryRingRef}
        geometry={resources.boundaryGeo}
        material={resources.boundaryMat}
        frustumCulled={false}
        renderOrder={4}
      />

      {/* Pooled X-ray markers for detected BuriedChests */}
      {Array.from({ length: MAX_CHEST_MARKERS }).map((_, idx) => (
        <group
          key={`chest_marker_${idx}`}
          ref={(el) => {
            markerGroupRefs.current[idx] = el;
          }}
          visible={false}
        >
          <mesh
            ref={(el) => {
              markerRingRefs.current[idx] = el;
            }}
            geometry={resources.markerRingGeo}
            material={resources.markerRingMats[idx]}
            frustumCulled={false}
            renderOrder={12}
          />
          <mesh
            ref={(el) => {
              markerCoreRefs.current[idx] = el;
            }}
            geometry={resources.markerCoreGeo}
            material={resources.markerCoreMats[idx]}
            frustumCulled={false}
            renderOrder={12}
          />
        </group>
      ))}
    </group>
  );
}

/**
 * M13 — Pure Hot-Cold 3D Expanding Radar Sonar Wave Rings (ZERO X-Ray Chest Beacons).
 *
 * Guardrails:
 * - STRICTLY ZERO `THREE.PointLight`s (uses additive `MeshBasicMaterial` + Selective Bloom).
 * - ZERO 3D X-ray wallhack diamonds or chest coordinate markers — players deduce location
 *   by walking and listening to Hot-Cold signal strength & pip tempo!
 * - Zero per-frame allocations; cleanly `.dispose()`s every Geometry & Material on unmount.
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

const COLD_CYAN = new THREE.Color('#22D3EE');
const WARM_AMBER = new THREE.Color('#F59E0B');
const HOT_GOLD = new THREE.Color('#FDE047');
const SCRATCH_COLOR = new THREE.Color();

export function RadarPulseOverlay(): React.JSX.Element {
  const activeTool = useGameStore((s) => s.activeTool);
  const radarLevel = useGameStore((s) => s.equipment.radarLevel);
  const lastRadarScan = useGameStore((s) => s.lastRadarScan);

  const rootGroupRef = useRef<THREE.Group | null>(null);
  const waveRingRefs = useRef<(THREE.Mesh | null)[]>([]);
  const boundaryRingRef = useRef<THREE.Mesh | null>(null);

  const pulseRemainingRef = useRef<number>(0);
  const waveTimeRef = useRef<number>(0);

  // Trigger a visible sonar pulse window whenever a new scan arrives
  useEffect(() => {
    if (lastRadarScan) {
      pulseRemainingRef.current = PULSE_VISIBLE_SEC;
    }
  }, [lastRadarScan]);

  // Shared geometries & per-instance materials (all disposed on unmount)
  const resources = useMemo(() => {
    const waveGeo = new THREE.RingGeometry(0.93, 1.0, 64);
    waveGeo.rotateX(-Math.PI / 2);

    const boundaryGeo = new THREE.RingGeometry(0.985, 1.0, 72);
    boundaryGeo.rotateX(-Math.PI / 2);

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

    return {
      waveGeo,
      boundaryGeo,
      waveMats,
      boundaryMat,
    };
  }, []);

  useEffect(() => {
    return () => {
      resources.waveGeo.dispose();
      resources.boundaryGeo.dispose();
      for (const m of resources.waveMats) m.dispose();
      resources.boundaryMat.dispose();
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

    const nearest = lastRadarScan?.nearestPing ?? null;
    const prox = nearest?.normalizedProximity ?? 0;

    // Speed up wave expansion slightly as signal heats up (pure Hot-Cold tactile feel)
    const speedBoost = 1.0 + prox * 0.9;
    waveTimeRef.current += dt * speedBoost;

    // Color wave rings by Lv.4+ nearest tier, or Hot-Cold thermal gradient (Cyan -> Amber -> Gold)
    if (nearest?.tier) {
      SCRATCH_COLOR.set(CHEST_TIER_DROP_TABLES[nearest.tier].radarColor);
    } else if (prox >= 0.65) {
      SCRATCH_COLOR.copy(WARM_AMBER).lerp(HOT_GOLD, (prox - 0.65) / 0.35);
    } else if (prox >= 0.3) {
      SCRATCH_COLOR.copy(COLD_CYAN).lerp(WARM_AMBER, (prox - 0.3) / 0.35);
    } else {
      SCRATCH_COLOR.copy(COLD_CYAN);
    }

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
      mat.color.copy(SCRATCH_COLOR);

      const fadeIn = Math.min(1, phase / 0.12);
      const fadeOut = (1 - phase) * (1 - phase);
      mat.opacity = (0.48 + prox * 0.2) * fadeIn * fadeOut * activeAlpha;
    }

    // 2. Subtle outer coverage boundary ring matching scanRadius
    if (boundaryRingRef.current) {
      boundaryRingRef.current.position.set(px, py, pz);
      boundaryRingRef.current.scale.set(scanRadius, 1, scanRadius);
      resources.boundaryMat.color.copy(SCRATCH_COLOR);
      resources.boundaryMat.opacity =
        (0.14 + 0.05 * Math.sin(waveTimeRef.current * 3.0)) * activeAlpha;
    }
  });

  return (
    <group ref={rootGroupRef} name="geovault-radar-pulse-overlay" visible={false}>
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

      <mesh
        ref={boundaryRingRef}
        geometry={resources.boundaryGeo}
        material={resources.boundaryMat}
        frustumCulled={false}
        renderOrder={4}
      />
    </group>
  );
}

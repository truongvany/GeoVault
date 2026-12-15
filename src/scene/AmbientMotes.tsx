/**
 * T12.5 — Atmospheric Floating Motes (Sunlit Pollen Outdoors & Underground Mineral Dust).
 * Guardrails:
 * - Single `InstancedMesh` (`MAX_MOTES = 140`, active `.count` scaled by `particleDensity`:
 *   `low = 48`, `medium = 96`, `high = 140`, `frustumCulled={false}`).
 * - Zero per-frame object allocations (module-level scratch Matrix4 / Vector3 / Quaternion / Color).
 * - Strictly ZERO `PointLight`s; cleanly `.dispose()`s geometry & material on unmount.
 * - Atomic Zustand selector only (`particleDensity`).
 */

import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { ISO_LEVEL, WORLD_D, WORLD_H, WORLD_W, voxelIndex } from '../engine/voxelWorld';
import { useSettingsStore, type ParticleDensity } from '../store/settingsStore';
import { useGameStore } from '../store/useGameStore';
import { worldRuntime } from '../store/worldRuntime';

const MAX_MOTES = 140;
const VOLUME_RADIUS = 18.0;
const VOLUME_RADIUS_SQ = VOLUME_RADIUS * VOLUME_RADIUS;
const MIN_SPAWN_RADIUS = 1.6;

const ACTIVE_MOTE_COUNT: Readonly<Record<ParticleDensity, number>> = {
  low: 48,
  medium: 96,
  high: 140,
};

interface MoteSlot {
  px: number;
  py: number;
  pz: number;
  age: number;
  maxAge: number;
  baseScale: number;
  driftSpeed: number;
  swayFreq: number;
  swayAmp: number;
  phase: number;
  hueMix: number; // 0..1 selects jade vs amber underground or warm gold variation outdoors
  initialized: boolean;
}

// Module-level scratch objects (strictly zero allocations inside useFrame)
const SCRATCH_MATRIX = new THREE.Matrix4();
const SCRATCH_POS = new THREE.Vector3();
const SCRATCH_QUAT = new THREE.Quaternion();
const SCRATCH_SCALE = new THREE.Vector3();
const SCRATCH_COLOR = new THREE.Color();
const SCRATCH_CAM_FWD = new THREE.Vector3();
const SCRATCH_TO_MOTE = new THREE.Vector3();
const SCRATCH_EULER = new THREE.Euler();

const OUTDOOR_GOLD_A = new THREE.Color('#FDE68A');
const OUTDOOR_GOLD_B = new THREE.Color('#F59E0B');
const CAVE_JADE = new THREE.Color('#5EEAD4');
const CAVE_AMBER = new THREE.Color('#F59E0B');
const BEAM_HIGHLIGHT = new THREE.Color('#FFF7DC');

const HIDDEN_MATRIX = new THREE.Matrix4().makeScale(0, 0, 0);

function createMotePool(): MoteSlot[] {
  const slots: MoteSlot[] = new Array(MAX_MOTES);
  for (let i = 0; i < MAX_MOTES; i++) {
    // Deterministic seeded variation via golden-ratio hashing so initial field is well-distributed
    const f1 = ((i * 0.61803398875) % 1 + 1) % 1;
    const f2 = ((i * 0.38196601125 + 0.17) % 1 + 1) % 1;
    const f3 = ((i * 0.75487766625 + 0.43) % 1 + 1) % 1;
    const maxAge = 6.5 + f1 * 6.5;
    slots[i] = {
      px: 0,
      py: 0,
      pz: 0,
      age: f2 * maxAge,
      maxAge,
      baseScale: 0.65 + f3 * 0.85,
      driftSpeed: 0.11 + f1 * 0.16,
      swayFreq: 0.55 + f2 * 0.9,
      swayAmp: 0.14 + f3 * 0.22,
      phase: f3 * Math.PI * 2,
      hueMix: f1,
      initialized: false,
    };
  }
  return slots;
}

function respawnMoteAroundCamera(slot: MoteSlot, camX: number, camY: number, camZ: number): void {
  // Uniform-ish spherical sampling within [MIN_SPAWN_RADIUS, VOLUME_RADIUS - 0.5]
  const u = Math.random();
  const v = Math.random();
  const theta = u * Math.PI * 2;
  const cosPhi = 2 * v - 1;
  const sinPhi = Math.sqrt(Math.max(0, 1 - cosPhi * cosPhi));
  const r = MIN_SPAWN_RADIUS + Math.cbrt(Math.random()) * (VOLUME_RADIUS - MIN_SPAWN_RADIUS - 0.6);

  slot.px = camX + r * sinPhi * Math.cos(theta);
  slot.py = camY + r * cosPhi * 0.68; // Slightly flatter vertical slab around player eye level
  slot.pz = camZ + r * sinPhi * Math.sin(theta);
  slot.age = 0;
  slot.maxAge = 6.5 + Math.random() * 6.5;
  slot.initialized = true;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

export function AmbientMotes(): React.JSX.Element {
  const particleDensity = useSettingsStore((s) => s.particleDensity);
  const meshRef = useRef<THREE.InstancedMesh | null>(null);
  const poolRef = useRef<MoteSlot[]>(createMotePool());
  const activeCountRef = useRef<number>(ACTIVE_MOTE_COUNT[particleDensity]);

  const { geometry, material } = useMemo(() => {
    const geo = new THREE.OctahedronGeometry(0.038, 0);
    const mat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    return { geometry: geo, material: mat };
  }, []);

  // Scale active rendered instance count without rebuilding GPU buffers
  useEffect(() => {
    const nextCount = ACTIVE_MOTE_COUNT[particleDensity] ?? ACTIVE_MOTE_COUNT.high;
    activeCountRef.current = nextCount;
    if (meshRef.current) {
      meshRef.current.count = nextCount;
    }
  }, [particleDensity]);

  // Initialize matrices & dispose GPU resources cleanly on unmount
  useEffect(() => {
    const mesh = meshRef.current;
    if (mesh) {
      mesh.count = activeCountRef.current;
      for (let i = 0; i < MAX_MOTES; i++) {
        mesh.setMatrixAt(i, HIDDEN_MATRIX);
        mesh.setColorAt(i, OUTDOOR_GOLD_A);
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) {
        mesh.instanceColor.needsUpdate = true;
      }
    }

    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useFrame(({ camera, clock }, rawDelta) => {
    const mesh = meshRef.current;
    if (!mesh) return;

    const dt = Math.min(rawDelta, 0.05);
    const t = clock.elapsedTime;
    const count = activeCountRef.current;
    const pool = poolRef.current;

    const camX = camera.position.x;
    const camY = camera.position.y;
    const camZ = camera.position.z;
    camera.getWorldDirection(SCRATCH_CAM_FWD);

    const world = worldRuntime.voxelWorld;
    const surfaceY = worldRuntime.surfaceY;
    const equip = useGameStore.getState().equipment;
    const flashlightActive = equip.flashlightOn && equip.flashlightBattery > 0;

    for (let i = 0; i < count; i++) {
      const s = pool[i];

      const dx0 = s.px - camX;
      const dy0 = s.py - camY;
      const dz0 = s.pz - camZ;
      const distSq0 = dx0 * dx0 + dy0 * dy0 + dz0 * dz0;

      if (!s.initialized || s.age >= s.maxAge || distSq0 > VOLUME_RADIUS_SQ) {
        const preAge = s.initialized ? 0 : s.age;
        respawnMoteAroundCamera(s, camX, camY, camZ);
        if (preAge > 0 && preAge < s.maxAge) {
          s.age = preAge;
        }
      }

      s.age += dt;

      // Sample voxel environment at mote position (outdoors vs underground cave vs solid rock)
      const ix = Math.floor(s.px);
      const iy = Math.floor(s.py);
      const iz = Math.floor(s.pz);
      const inWorld =
        ix >= 0 && ix < WORLD_W && iy >= 0 && iy < WORLD_H && iz >= 0 && iz < WORLD_D;

      let insideSolid = false;
      let voxelLight = 15;
      if (inWorld) {
        const vIdx = voxelIndex(ix, iy, iz);
        insideSolid = world.density[vIdx] >= ISO_LEVEL;
        voxelLight = world.light[vIdx] ?? 15;
      }

      // Outdoors if high skylight or well above foothills/surface
      const isOutdoors = !inWorld || voxelLight >= 10 || s.py > surfaceY + 1.5;

      // Gentle motion: sunlit pollen floats lazily upward; cave mineral dust drifts calmly
      const swayX = Math.sin(t * s.swayFreq + s.phase) * s.swayAmp;
      const swayZ = Math.cos(t * s.swayFreq * 0.87 + s.phase * 1.3) * s.swayAmp;

      if (isOutdoors) {
        s.px += (swayX + 0.08) * dt;
        s.py += s.driftSpeed * dt;
        s.pz += swayZ * dt;
      } else {
        s.px += swayX * 0.55 * dt;
        s.py += Math.sin(t * 0.5 + s.phase) * 0.06 * dt;
        s.pz += swayZ * 0.55 * dt;
      }

      if (insideSolid) {
        mesh.setMatrixAt(i, HIDDEN_MATRIX);
        continue;
      }

      const dx = s.px - camX;
      const dy = s.py - camY;
      const dz = s.pz - camZ;
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);

      const lifeFrac = clamp01(s.age / s.maxAge);
      const lifeFade = Math.sin(lifeFrac * Math.PI);
      const distFade = smoothstep(VOLUME_RADIUS, 11.5, dist) * smoothstep(0.65, 1.85, dist);
      const visibility = lifeFade * distFade;

      if (visibility <= 0.01) {
        mesh.setMatrixAt(i, HIDDEN_MATRIX);
        continue;
      }

      // Color & Flashlight volumetric depth illumination
      let shimmer = 0.78 + 0.22 * Math.sin(t * 2.4 + s.phase * 2.1);
      if (isOutdoors) {
        SCRATCH_COLOR.copy(OUTDOOR_GOLD_A).lerp(OUTDOOR_GOLD_B, s.hueMix * 0.55);
        SCRATCH_COLOR.multiplyScalar(0.62 * visibility * shimmer);
      } else {
        SCRATCH_COLOR.copy(CAVE_JADE).lerp(CAVE_AMBER, s.hueMix);
        let beamBoost = 0.0;
        if (flashlightActive && dist > 0.2 && dist < 16.5) {
          SCRATCH_TO_MOTE.set(dx / dist, dy / dist, dz / dist);
          const align = SCRATCH_TO_MOTE.dot(SCRATCH_CAM_FWD);
          const coneFactor = smoothstep(0.76, 0.96, align);
          const rangeFactor = 1.0 - smoothstep(2.0, 16.5, dist);
          beamBoost = coneFactor * rangeFactor;
        }
        if (beamBoost > 0.01) {
          SCRATCH_COLOR.lerp(BEAM_HIGHLIGHT, beamBoost * 0.55);
          shimmer += beamBoost * 0.85;
        }
        const caveBase = 0.24 + (voxelLight / 15) * 0.22 + beamBoost * 0.95;
        SCRATCH_COLOR.multiplyScalar(caveBase * visibility * shimmer);
      }

      const sc = s.baseScale * (0.55 + 0.45 * visibility);
      SCRATCH_POS.set(s.px, s.py, s.pz);
      SCRATCH_EULER.set(t * 0.4 + s.phase, t * 0.6 + s.phase, 0);
      SCRATCH_QUAT.setFromEuler(SCRATCH_EULER);
      SCRATCH_SCALE.set(sc, sc, sc);
      SCRATCH_MATRIX.compose(SCRATCH_POS, SCRATCH_QUAT, SCRATCH_SCALE);

      mesh.setMatrixAt(i, SCRATCH_MATRIX);
      mesh.setColorAt(i, SCRATCH_COLOR);
    }

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) {
      mesh.instanceColor.needsUpdate = true;
    }
  });

  return (
    <instancedMesh
      ref={meshRef}
      name="geovault-ambient-motes"
      args={[geometry, material, MAX_MOTES]}
      frustumCulled={false}
      castShadow={false}
      receiveShadow={false}
    />
  );
}

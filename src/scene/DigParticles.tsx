/**
 * T3.3 — Pooled InstancedMesh Particle System (Stratum Debris, Hard-Rock Sparks & Magnetized Coins).
 * Drains worldRuntime.drainFxQueue() inside useFrame — 3 draw calls total, ZERO React re-renders, ZERO per-frame GC.
 */

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useSettingsStore, type ParticleDensity } from '../store/settingsStore';
import { worldRuntime, type DigFxEvent } from '../store/worldRuntime';

const MAX_DEBRIS = 240;
const MAX_SPARKS = 120;
const MAX_COINS = 40;

const PARTICLE_DENSITY_SCALE: Readonly<Record<ParticleDensity, number>> = {
  low: 0.4,
  medium: 0.72,
  high: 1.0,
};

interface DebrisSlot {
  active: boolean;
  life: number;
  maxLife: number;
  px: number;
  py: number;
  pz: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  scale: number;
  gravity: number;
}

interface SparkSlot {
  active: boolean;
  life: number;
  maxLife: number;
  px: number;
  py: number;
  pz: number;
  vx: number;
  vy: number;
  vz: number;
  scale: number;
}

interface CoinSlot {
  active: boolean;
  age: number;
  popDuration: number;
  flyDuration: number;
  sx: number;
  sy: number;
  sz: number;
  px: number;
  py: number;
  pz: number;
  vx: number;
  vy: number;
  vz: number;
  spin: number;
}

interface ShockwaveState {
  active: boolean;
  age: number;
  maxAge: number;
  maxRadius: number;
  px: number;
  py: number;
  pz: number;
}

// Module-level reusable math scratch objects (zero allocations in useFrame)
const DUMMY = new THREE.Object3D();
const TEMP_COLOR = new THREE.Color();
const TEMP_LOOK = new THREE.Vector3();
const HIDDEN_MATRIX = new THREE.Matrix4().makeScale(0, 0, 0);

function createDebrisPool(): DebrisSlot[] {
  const arr: DebrisSlot[] = new Array(MAX_DEBRIS);
  for (let i = 0; i < MAX_DEBRIS; i++) {
    arr[i] = {
      active: false,
      life: 0,
      maxLife: 0.55,
      px: 0,
      py: 0,
      pz: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      rx: 0,
      ry: 0,
      rz: 0,
      vrx: 0,
      vry: 0,
      scale: 1,
      gravity: -9.8,
    };
  }
  return arr;
}

function createSparkPool(): SparkSlot[] {
  const arr: SparkSlot[] = new Array(MAX_SPARKS);
  for (let i = 0; i < MAX_SPARKS; i++) {
    arr[i] = {
      active: false,
      life: 0,
      maxLife: 0.28,
      px: 0,
      py: 0,
      pz: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      scale: 1,
    };
  }
  return arr;
}

function createCoinPool(): CoinSlot[] {
  const arr: CoinSlot[] = new Array(MAX_COINS);
  for (let i = 0; i < MAX_COINS; i++) {
    arr[i] = {
      active: false,
      age: 0,
      popDuration: 0.18,
      flyDuration: 0.45,
      sx: 0,
      sy: 0,
      sz: 0,
      px: 0,
      py: 0,
      pz: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      spin: 0,
    };
  }
  return arr;
}

export function DigParticles() {
  const particleDensity = useSettingsStore((s) => s.particleDensity);
  const densityScaleRef = useRef<number>(PARTICLE_DENSITY_SCALE[particleDensity]);
  densityScaleRef.current = PARTICLE_DENSITY_SCALE[particleDensity] ?? 1.0;

  const debrisMeshRef = useRef<THREE.InstancedMesh | null>(null);
  const sparkMeshRef = useRef<THREE.InstancedMesh | null>(null);
  const coinMeshRef = useRef<THREE.InstancedMesh | null>(null);
  const shockMeshRef = useRef<THREE.Mesh | null>(null);

  const debrisPoolRef = useRef<DebrisSlot[]>(createDebrisPool());
  const sparkPoolRef = useRef<SparkSlot[]>(createSparkPool());
  const coinPoolRef = useRef<CoinSlot[]>(createCoinPool());
  const cursorsRef = useRef({ debris: 0, spark: 0, coin: 0 });
  const shockRef = useRef<ShockwaveState>({
    active: false,
    age: 0,
    maxAge: 0.32,
    maxRadius: 3.0,
    px: 0,
    py: 0,
    pz: 0,
  });

  const resources = useMemo(() => {
    const debrisGeo = new THREE.DodecahedronGeometry(0.055, 0);
    const debrisMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.85,
      metalness: 0.1,
    });

    const sparkGeo = new THREE.BoxGeometry(0.016, 0.016, 0.14);
    const sparkMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      toneMapped: false,
    });

    const coinGeo = new THREE.CylinderGeometry(0.085, 0.085, 0.022, 10);
    const coinMat = new THREE.MeshStandardMaterial({
      color: '#FACC15',
      metalness: 0.9,
      roughness: 0.2,
      emissive: '#F59E0B',
      emissiveIntensity: 1.2,
      toneMapped: false,
    });

    const shockGeo = new THREE.SphereGeometry(1, 16, 12);
    const shockMat = new THREE.MeshBasicMaterial({
      color: '#FDBA74',
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
      wireframe: true,
      toneMapped: false,
    });

    return {
      debrisGeo,
      debrisMat,
      sparkGeo,
      sparkMat,
      coinGeo,
      coinMat,
      shockGeo,
      shockMat,
    };
  }, []);

  // Initialize all instance matrices hidden & dispose cleanly on unmount
  useEffect(() => {
    const hideAll = (mesh: THREE.InstancedMesh | null, count: number) => {
      if (!mesh) return;
      for (let i = 0; i < count; i++) {
        mesh.setMatrixAt(i, HIDDEN_MATRIX);
      }
      mesh.instanceMatrix.needsUpdate = true;
    };

    hideAll(debrisMeshRef.current, MAX_DEBRIS);
    hideAll(sparkMeshRef.current, MAX_SPARKS);
    hideAll(coinMeshRef.current, MAX_COINS);

    return () => {
      resources.debrisGeo.dispose();
      resources.debrisMat.dispose();
      resources.sparkGeo.dispose();
      resources.sparkMat.dispose();
      resources.coinGeo.dispose();
      resources.coinMat.dispose();
      resources.shockGeo.dispose();
      resources.shockMat.dispose();
    };
  }, [resources]);

  useFrame(({ camera }, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const debrisMesh = debrisMeshRef.current;
    const sparkMesh = sparkMeshRef.current;
    const coinMesh = coinMeshRef.current;

    const debrisPool = debrisPoolRef.current;
    const sparkPool = sparkPoolRef.current;
    const coinPool = coinPoolRef.current;
    const cursors = cursorsRef.current;

    let debrisColorDirty = false;
    let sparkColorDirty = false;
    let coinColorDirty = false;

    const spawnDebris = (
      ev: DigFxEvent,
      count: number,
      speedMin: number,
      speedMax: number,
      gravity: number,
      scaleBase: number,
    ) => {
      const nx = ev.normal ? ev.normal[0] : 0;
      const ny = ev.normal ? ev.normal[1] : 1;
      const nz = ev.normal ? ev.normal[2] : 0;
      TEMP_COLOR.set(ev.colorHex || '#A8A29E');

      for (let k = 0; k < count; k++) {
        const idx = cursors.debris;
        cursors.debris = (cursors.debris + 1) % MAX_DEBRIS;
        const s = debrisPool[idx];
        const spd = speedMin + Math.random() * (speedMax - speedMin);
        s.active = true;
        s.maxLife = 0.42 + Math.random() * 0.25;
        s.life = s.maxLife;
        s.px = ev.position[0] + (Math.random() - 0.5) * 0.22;
        s.py = ev.position[1] + (Math.random() - 0.5) * 0.22;
        s.pz = ev.position[2] + (Math.random() - 0.5) * 0.22;
        s.vx = (nx * 0.7 + (Math.random() - 0.5) * 1.4) * spd;
        s.vy = (ny * 0.7 + 0.35 + Math.random() * 0.9) * spd;
        s.vz = (nz * 0.7 + (Math.random() - 0.5) * 1.4) * spd;
        s.rx = Math.random() * Math.PI * 2;
        s.ry = Math.random() * Math.PI * 2;
        s.rz = Math.random() * Math.PI * 2;
        s.vrx = (Math.random() - 0.5) * 14;
        s.vry = (Math.random() - 0.5) * 14;
        s.scale = scaleBase * (0.65 + Math.random() * 0.8);
        s.gravity = gravity;

        if (debrisMesh) {
          debrisMesh.setColorAt(idx, TEMP_COLOR);
          debrisColorDirty = true;
        }
      }
    };

    const spawnSparks = (ev: DigFxEvent, count: number, speedMin: number, speedMax: number) => {
      const nx = ev.normal ? ev.normal[0] : 0;
      const ny = ev.normal ? ev.normal[1] : 0.5;
      const nz = ev.normal ? ev.normal[2] : 0;
      TEMP_COLOR.set(ev.colorHex || '#FDBA74').multiplyScalar(2.4);

      for (let k = 0; k < count; k++) {
        const idx = cursors.spark;
        cursors.spark = (cursors.spark + 1) % MAX_SPARKS;
        const s = sparkPool[idx];
        const spd = speedMin + Math.random() * (speedMax - speedMin);
        s.active = true;
        s.maxLife = 0.2 + Math.random() * 0.14;
        s.life = s.maxLife;
        s.px = ev.position[0];
        s.py = ev.position[1];
        s.pz = ev.position[2];
        s.vx = (nx * 0.85 + (Math.random() - 0.5) * 1.5) * spd;
        s.vy = (ny * 0.85 + 0.3 + (Math.random() - 0.5) * 1.2) * spd;
        s.vz = (nz * 0.85 + (Math.random() - 0.5) * 1.5) * spd;
        s.scale = 0.8 + Math.random() * 0.6;

        if (sparkMesh) {
          sparkMesh.setColorAt(idx, TEMP_COLOR);
          sparkColorDirty = true;
        }
      }
    };

    const spawnCoins = (ev: DigFxEvent, count: number) => {
      const isShard = ev.kind === 'shard';
      TEMP_COLOR.set(isShard ? '#38BDF8' : '#FACC15');

      for (let k = 0; k < count; k++) {
        const idx = cursors.coin;
        cursors.coin = (cursors.coin + 1) % MAX_COINS;
        const c = coinPool[idx];
        c.active = true;
        c.age = 0;
        c.popDuration = 0.18 + Math.random() * 0.06;
        c.flyDuration = 0.42 + Math.random() * 0.1;
        c.sx = ev.position[0];
        c.sy = ev.position[1];
        c.sz = ev.position[2];
        c.px = ev.position[0];
        c.py = ev.position[1];
        c.pz = ev.position[2];
        c.vx = (Math.random() - 0.5) * 2.2;
        c.vy = 2.0 + Math.random() * 1.2;
        c.vz = (Math.random() - 0.5) * 2.2;
        c.spin = Math.random() * Math.PI * 2;

        if (coinMesh) {
          coinMesh.setColorAt(idx, TEMP_COLOR);
          coinColorDirty = true;
        }
      }
    };

    // 1. Drain queued FX events (rock/dust/spark counts scaled live by particleDensity)
    const densityScale = densityScaleRef.current;
    const scaleParticleCount = (rawCount: number, minCount = 1): number =>
      Math.max(minCount, Math.round(rawCount * densityScale));

    const events = worldRuntime.drainFxQueue();
    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      const count = Math.max(1, Math.min(48, ev.count));

      switch (ev.kind) {
        case 'debris':
          spawnDebris(ev, scaleParticleCount(count), 1.5, 4.2, -9.8, 1.0);
          break;
        case 'clay_dust':
          spawnDebris(ev, scaleParticleCount(count), 0.4, 1.4, -1.8, 0.65);
          break;
        case 'spark':
          spawnSparks(ev, scaleParticleCount(count), 4.0, 9.0);
          break;
        case 'coin':
        case 'shard':
          spawnCoins(ev, Math.min(6, count));
          break;
        case 'explosion':
          spawnDebris(
            ev,
            scaleParticleCount(Math.min(36, Math.max(18, count)), 6),
            3.2,
            8.5,
            -11.5,
            1.45,
          );
          spawnSparks(
            ev,
            scaleParticleCount(Math.min(32, Math.max(16, count)), 6),
            5.0,
            11.0,
          );
          shockRef.current.active = true;
          shockRef.current.age = 0;
          shockRef.current.maxAge = 0.34;
          shockRef.current.maxRadius = 3.2;
          shockRef.current.px = ev.position[0];
          shockRef.current.py = ev.position[1];
          shockRef.current.pz = ev.position[2];
          break;
      }
    }

    // 2. Step debris pool
    if (debrisMesh) {
      let anyUpdated = false;
      for (let i = 0; i < MAX_DEBRIS; i++) {
        const s = debrisPool[i];
        if (!s.active) continue;
        anyUpdated = true;
        s.life -= dt;
        if (s.life <= 0) {
          s.active = false;
          debrisMesh.setMatrixAt(i, HIDDEN_MATRIX);
          continue;
        }

        s.vy += s.gravity * dt;
        s.px += s.vx * dt;
        s.py += s.vy * dt;
        s.pz += s.vz * dt;
        s.rx += s.vrx * dt;
        s.ry += s.vry * dt;

        const t = s.life / s.maxLife;
        const sc = s.scale * t;
        DUMMY.position.set(s.px, s.py, s.pz);
        DUMMY.rotation.set(s.rx, s.ry, s.rz);
        DUMMY.scale.set(sc, sc, sc);
        DUMMY.updateMatrix();
        debrisMesh.setMatrixAt(i, DUMMY.matrix);
      }

      if (anyUpdated) {
        debrisMesh.instanceMatrix.needsUpdate = true;
      }
      if (debrisColorDirty && debrisMesh.instanceColor) {
        debrisMesh.instanceColor.needsUpdate = true;
      }
    }

    // 3. Step spark pool
    if (sparkMesh) {
      let anyUpdated = false;
      const drag = Math.exp(-5.5 * dt);
      for (let i = 0; i < MAX_SPARKS; i++) {
        const s = sparkPool[i];
        if (!s.active) continue;
        anyUpdated = true;
        s.life -= dt;
        if (s.life <= 0) {
          s.active = false;
          sparkMesh.setMatrixAt(i, HIDDEN_MATRIX);
          continue;
        }

        s.vx *= drag;
        s.vy = s.vy * drag - 6.0 * dt;
        s.vz *= drag;
        s.px += s.vx * dt;
        s.py += s.vy * dt;
        s.pz += s.vz * dt;

        const t = s.life / s.maxLife;
        DUMMY.position.set(s.px, s.py, s.pz);
        TEMP_LOOK.set(s.px + s.vx, s.py + s.vy, s.pz + s.vz);
        DUMMY.lookAt(TEMP_LOOK);
        DUMMY.scale.set(s.scale * t, s.scale * t, s.scale * (0.6 + t * 0.9));
        DUMMY.updateMatrix();
        sparkMesh.setMatrixAt(i, DUMMY.matrix);
      }

      if (anyUpdated) {
        sparkMesh.instanceMatrix.needsUpdate = true;
      }
      if (sparkColorDirty && sparkMesh.instanceColor) {
        sparkMesh.instanceColor.needsUpdate = true;
      }
    }

    // 4. Step magnetized coin / shard pool
    if (coinMesh) {
      let anyUpdated = false;
      const targetX = camera.position.x;
      const targetY = camera.position.y - 0.35;
      const targetZ = camera.position.z;

      for (let i = 0; i < MAX_COINS; i++) {
        const c = coinPool[i];
        if (!c.active) continue;
        anyUpdated = true;
        c.age += dt;
        c.spin += dt * 14;

        if (c.age <= c.popDuration) {
          c.vy -= 9.0 * dt;
          c.px += c.vx * dt;
          c.py += c.vy * dt;
          c.pz += c.vz * dt;
          c.sx = c.px;
          c.sy = c.py;
          c.sz = c.pz;
          DUMMY.position.set(c.px, c.py, c.pz);
          DUMMY.rotation.set(Math.PI * 0.5, c.spin, 0);
          DUMMY.scale.set(1, 1, 1);
          DUMMY.updateMatrix();
          coinMesh.setMatrixAt(i, DUMMY.matrix);
        } else {
          const flyT = (c.age - c.popDuration) / c.flyDuration;
          if (flyT >= 1) {
            c.active = false;
            coinMesh.setMatrixAt(i, HIDDEN_MATRIX);
            continue;
          }
          const ease = flyT * flyT;
          const arcY = Math.sin(flyT * Math.PI) * 0.25;
          const cx = c.sx + (targetX - c.sx) * ease;
          const cy = c.sy + (targetY - c.sy) * ease + arcY;
          const cz = c.sz + (targetZ - c.sz) * ease;
          const sc = 1 - flyT * 0.55;

          DUMMY.position.set(cx, cy, cz);
          DUMMY.rotation.set(Math.PI * 0.5, c.spin, flyT * 2);
          DUMMY.scale.set(sc, sc, sc);
          DUMMY.updateMatrix();
          coinMesh.setMatrixAt(i, DUMMY.matrix);
        }
      }

      if (anyUpdated) {
        coinMesh.instanceMatrix.needsUpdate = true;
      }
      if (coinColorDirty && coinMesh.instanceColor) {
        coinMesh.instanceColor.needsUpdate = true;
      }
    }

    // 5. Step explosion shockwave ring
    const shock = shockRef.current;
    const shockMesh = shockMeshRef.current;
    if (shockMesh) {
      if (shock.active) {
        shock.age += dt;
        if (shock.age >= shock.maxAge) {
          shock.active = false;
          shockMesh.visible = false;
        } else {
          const t = shock.age / shock.maxAge;
          const radius = 0.35 + shock.maxRadius * (1 - (1 - t) * (1 - t));
          shockMesh.visible = true;
          shockMesh.position.set(shock.px, shock.py, shock.pz);
          shockMesh.scale.set(radius, radius, radius);
          resources.shockMat.opacity = (1 - t) * 0.55;
        }
      } else if (shockMesh.visible) {
        shockMesh.visible = false;
      }
    }
  });

  return (
    <group name="dig-particles">
      <instancedMesh
        ref={debrisMeshRef}
        args={[resources.debrisGeo, resources.debrisMat, MAX_DEBRIS]}
        frustumCulled={false}
      />
      <instancedMesh
        ref={sparkMeshRef}
        args={[resources.sparkGeo, resources.sparkMat, MAX_SPARKS]}
        frustumCulled={false}
      />
      <instancedMesh
        ref={coinMeshRef}
        args={[resources.coinGeo, resources.coinMat, MAX_COINS]}
        frustumCulled={false}
      />
      <mesh
        ref={shockMeshRef}
        geometry={resources.shockGeo}
        material={resources.shockMat}
        visible={false}
        frustumCulled={false}
      />
    </group>
  );
}

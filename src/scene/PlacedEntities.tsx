/**
 * T3.3 — Placed & Buried 3D World Entities:
 * - 3-tier BuriedChests (GlbWithFallback) + shrinking preservation_clay shell + emissive golden Buffer glow + Radar Lv.5 X-Ray outline
 * - PlacedIlluminators (glowing lantern cages — STRICTLY ZERO PointLights; cave illumination flows via voxelLighting.ts BFS)
 * - PlacedLadders (3.0m vertical rope ladders flush against rock wall normals + highlight when targeted)
 * - SprayMarks (neon glowing decals aligned to hitNormal offset +0.04m via getSprayDecalTexture)
 * - ActiveBombs (standard/seismic casings + accelerating 2Hz->18Hz countdown LED)
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useGameStore } from '../store/useGameStore';
import { worldRuntime } from '../store/worldRuntime';
import type {
  ActiveBomb,
  BuriedChest,
  ChestTier,
  PlacedIlluminator,
  PlacedLadder,
  SprayMark,
} from '../types/game';
import { GlbWithFallback } from './GlbWithFallback';
import {
  getClayShellBumpTexture,
  getClayShellTexture,
  getSprayDecalTexture,
  getWoodPlankTexture,
} from './textures';

const Z_AXIS = new THREE.Vector3(0, 0, 1);
const Y_AXIS = new THREE.Vector3(0, 1, 0);

const CHEST_GLB_KEY: Record<ChestTier, string> = {
  common_chest: 'common',
  rare_chest: 'rare',
  royal_chest: 'royal',
};

function normalToQuaternion(normal: readonly [number, number, number], fromAxis: THREE.Vector3): THREE.Quaternion {
  const n = new THREE.Vector3(normal[0], normal[1], normal[2]);
  if (n.lengthSq() < 1e-6) {
    n.copy(fromAxis);
  } else {
    n.normalize();
  }
  const q = new THREE.Quaternion();
  if (fromAxis.dot(n) < -0.999) {
    // 180-degree flip around an orthogonal axis
    const ortho = Math.abs(fromAxis.x) < 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    q.setFromAxisAngle(ortho, Math.PI);
  } else {
    q.setFromUnitVectors(fromAxis, n);
  }
  return q;
}

function ProceduralChestMesh({ tier }: { tier: ChestTier }): React.JSX.Element {
  const ironwoodTex = useMemo(() => getWoodPlankTexture('#4A2A18'), []);

  if (tier === 'royal_chest') {
    // Bảo Rương Hoàng Kim Chạm Rồng: Multi-tiered antique gold-bronze, sculpted feet, 14-ray sun clasp
    return (
      <group>
        {/* 4 Sculpted Royal Feet */}
        {([
          [-0.31, -0.30, -0.20],
          [0.31, -0.30, -0.20],
          [-0.31, -0.30, 0.20],
          [0.31, -0.30, 0.20],
        ] as const).map(([fx, fy, fz], idx) => (
          <mesh key={`rf_${idx}`} position={[fx, fy, fz]}>
            <cylinderGeometry args={[0.055, 0.075, 0.09, 8]} />
            <meshStandardMaterial color="#926019" metalness={0.88} roughness={0.28} />
          </mesh>
        ))}
        {/* Stepped Plinth Base */}
        <mesh position={[0, -0.24, 0]}>
          <boxGeometry args={[0.82, 0.07, 0.58]} />
          <meshStandardMaterial color="#A16B20" metalness={0.86} roughness={0.26} />
        </mesh>
        {/* Main Antique Gold-Bronze Body */}
        <mesh position={[0, -0.02, 0]}>
          <boxGeometry args={[0.76, 0.40, 0.52]} />
          <meshStandardMaterial color="#B87E28" metalness={0.86} roughness={0.25} />
        </mesh>
        {/* Ornate Relief Side Panels */}
        <mesh position={[0, -0.02, 0.268]}>
          <boxGeometry args={[0.56, 0.24, 0.02]} />
          <meshStandardMaterial color="#7C4D12" metalness={0.82} roughness={0.34} />
        </mesh>
        {/* Crowned Arched Lid */}
        <mesh position={[0, 0.19, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.255, 0.255, 0.76, 14, 1, false, 0, Math.PI]} />
          <meshStandardMaterial color="#C89236" metalness={0.88} roughness={0.22} />
        </mesh>
        {/* 3 Sculpted Gold Relief Trim Bands */}
        {([-0.28, 0, 0.28] as const).map((bx, idx) => (
          <mesh key={`rb_${idx}`} position={[bx, 0.06, 0]}>
            <boxGeometry args={[0.065, 0.58, 0.56]} />
            <meshStandardMaterial
              color="#FDE68A"
              metalness={0.92}
              roughness={0.18}
              emissive="#F59E0B"
              emissiveIntensity={0.45}
            />
          </mesh>
        ))}
        {/* Top Crest Ridge */}
        <mesh position={[0, 0.45, 0]}>
          <boxGeometry args={[0.68, 0.04, 0.07]} />
          <meshStandardMaterial
            color="#FDE68A"
            metalness={0.92}
            roughness={0.18}
            emissive="#FBBF24"
            emissiveIntensity={0.8}
          />
        </mesh>
        {/* Glowing 14-Ray Sun Medallion Clasp (Selective Bloom) */}
        <group position={[0, 0.06, 0.29]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.11, 0.11, 0.04, 14]} />
            <meshStandardMaterial
              color="#FEF08A"
              metalness={0.85}
              roughness={0.15}
              emissive="#FBBF24"
              emissiveIntensity={1.75}
              toneMapped={false}
            />
          </mesh>
          <mesh position={[0, 0, 0.025]}>
            <octahedronGeometry args={[0.048, 0]} />
            <meshStandardMaterial
              color="#A7F3D0"
              emissive="#2DD4BF"
              emissiveIntensity={1.6}
              toneMapped={false}
            />
          </mesh>
        </group>
      </group>
    );
  }

  if (tier === 'rare_chest') {
    // Rương Sơn Mài Khảm Bạc & Ngọc: Vermilion lacquer, sculpted silver bands, glowing jade cabochon
    return (
      <group>
        {/* Lacquer Base Trim */}
        <mesh position={[0, -0.25, 0]}>
          <boxGeometry args={[0.78, 0.06, 0.54]} />
          <meshStandardMaterial color="#450A0A" metalness={0.3} roughness={0.28} />
        </mesh>
        {/* Deep Imperial Vermilion Lacquer Body */}
        <mesh position={[0, -0.04, 0]}>
          <boxGeometry args={[0.74, 0.40, 0.50]} />
          <meshStandardMaterial color="#881313" metalness={0.22} roughness={0.20} />
        </mesh>
        {/* Domed Lacquer Lid */}
        <mesh position={[0, 0.17, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.245, 0.245, 0.74, 12, 1, false, 0, Math.PI]} />
          <meshStandardMaterial color="#991B1B" metalness={0.24} roughness={0.18} />
        </mesh>
        {/* Sculpted Silver Inlay Bands */}
        {([-0.25, 0.25] as const).map((bx, idx) => (
          <mesh key={`sb_${idx}`} position={[bx, 0.05, 0]}>
            <boxGeometry args={[0.065, 0.56, 0.54]} />
            <meshStandardMaterial color="#E2E8F0" metalness={0.9} roughness={0.2} />
          </mesh>
        ))}
        {/* Silver Corner Caps */}
        {([-0.36, 0.36] as const).map((cx) =>
          ([-0.24, 0.24] as const).map((cz) => (
            <mesh key={`sc_${cx}_${cz}`} position={[cx, -0.20, cz]}>
              <boxGeometry args={[0.06, 0.10, 0.06]} />
              <meshStandardMaterial color="#CBD5E1" metalness={0.88} roughness={0.22} />
            </mesh>
          )),
        )}
        {/* Silver Lock Plate + Glowing Đông Sơn Jade Cabochon */}
        <mesh position={[0, 0.05, 0.265]}>
          <boxGeometry args={[0.16, 0.18, 0.035]} />
          <meshStandardMaterial color="#E2E8F0" metalness={0.88} roughness={0.22} />
        </mesh>
        <mesh position={[0, 0.05, 0.29]}>
          <sphereGeometry args={[0.052, 12, 12]} />
          <meshStandardMaterial
            color="#5EEAD4"
            metalness={0.35}
            roughness={0.14}
            emissive="#14B8A6"
            emissiveIntensity={1.6}
            toneMapped={false}
          />
        </mesh>
      </group>
    );
  }

  // common_chest: Rương Gỗ Lim Bọc Đồng (Dark ironwood planks, 3 riveted bronze straps, brass clasp)
  return (
    <group>
      {/* Main Ironwood Plank Body */}
      <mesh position={[0, -0.05, 0]}>
        <boxGeometry args={[0.74, 0.42, 0.50]} />
        <meshStandardMaterial map={ironwoodTex} color="#6E4427" roughness={0.78} metalness={0.12} />
      </mesh>
      {/* Curved Arched Lid */}
      <mesh position={[0, 0.16, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.245, 0.245, 0.74, 12, 1, false, 0, Math.PI]} />
        <meshStandardMaterial map={ironwoodTex} color="#5D371E" roughness={0.76} metalness={0.12} />
      </mesh>
      {/* 3 Riveted Antique Bronze Straps */}
      {([-0.26, 0, 0.26] as const).map((bx, idx) => (
        <mesh key={`cb_${idx}`} position={[bx, 0.05, 0]}>
          <boxGeometry args={[0.06, 0.55, 0.535]} />
          <meshStandardMaterial color="#9E7432" metalness={0.78} roughness={0.36} />
        </mesh>
      ))}
      {/* Forged Corner Brackets */}
      {([-0.36, 0.36] as const).map((cx) =>
        ([-0.24, 0.24] as const).map((cz) => (
          <mesh key={`cc_${cx}_${cz}`} position={[cx, -0.22, cz]}>
            <boxGeometry args={[0.06, 0.09, 0.06]} />
            <meshStandardMaterial color="#7C5620" metalness={0.75} roughness={0.4} />
          </mesh>
        )),
      )}
      {/* Forged Brass Clasp */}
      <mesh position={[0, 0.04, 0.275]}>
        <boxGeometry args={[0.13, 0.15, 0.04]} />
        <meshStandardMaterial color="#D4A359" metalness={0.82} roughness={0.28} />
      </mesh>
      <mesh position={[0, 0.02, 0.30]}>
        <boxGeometry args={[0.035, 0.055, 0.02]} />
        <meshStandardMaterial color="#291E12" metalness={0.5} roughness={0.5} />
      </mesh>
    </group>
  );
}

/**
 * Creates a smooth organic sculpted clay boulder geometry (`detail = 3` icosahedron
 * displaced with gentle deterministic low-frequency organic lumps) so preservation_clay
 * hugs each BuriedChest like natural damp archaeological clay.
 */
function createOrganicClayBoulderGeometry(): THREE.BufferGeometry {
  const geom = new THREE.IcosahedronGeometry(1.0, 3);
  const pos = geom.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n1 = Math.sin(x * 3.1 + y * 2.4) * Math.cos(z * 2.9 - x * 1.7);
    const n2 = Math.sin(y * 5.2 - z * 4.3 + x * 2.1) * 0.5;
    const disp = 0.94 + n1 * 0.11 + n2 * 0.045;
    pos.setXYZ(i, x * disp, y * disp * 0.88, z * disp);
  }
  pos.needsUpdate = true;
  geom.computeVertexNormals();
  return geom;
}

interface BuriedChestNodeProps {
  chest: BuriedChest;
  showXray: boolean;
}

function BuriedChestNode({ chest, showXray: _showXray }: BuriedChestNodeProps): React.JSX.Element {
  const clayMeshRef = useRef<THREE.Mesh | null>(null);
  const clayMatRef = useRef<THREE.MeshStandardMaterial | null>(null);

  const clayColorMap = useMemo(() => getClayShellTexture(), []);
  const clayBumpMap = useMemo(() => getClayShellBumpTexture(), []);
  const clayGeometry = useMemo(() => createOrganicClayBoulderGeometry(), []);

  useEffect(() => {
    return () => {
      clayGeometry.dispose();
    };
  }, [clayGeometry]);

  useFrame(({ clock }) => {
    const clayMesh = clayMeshRef.current;
    const clayMat = clayMatRef.current;

    const clayRatio = Math.max(0, Math.min(1, chest.clayRemaining / 100));
    // Smoothly shrink & peel the organic clay boulder as clayRemaining drops 100 -> 0
    const clayScale = 0.25 + 0.88 * clayRatio;

    if (clayMesh) {
      clayMesh.visible = clayRatio > 0.01;
      clayMesh.scale.set(clayScale, clayScale * 0.94, clayScale);
    }

    if (clayMat) {
      if (chest.bufferTriggered && clayRatio > 0.01) {
        const pulse = 0.5 + 0.5 * Math.sin(clock.elapsedTime * 6.5);
        clayMat.emissiveIntensity = 0.05 + pulse * 0.24;
      } else {
        clayMat.emissiveIntensity = 0.02;
      }
    }
  });

  return (
    <group position={chest.position}>
      {/* Inner 3-tier Ornate Vietnamese Treasure Chest (GLB bottom-center aligned to boulder center) */}
      <GlbWithFallback
        category="chests"
        assetKey={CHEST_GLB_KEY[chest.tier]}
        position={[0, -0.32, 0]}
        fallback={
          <group position={[0, 0.32, 0]}>
            <ProceduralChestMesh tier={chest.tier} />
          </group>
        }
      />

      {/* Organic Sculpted Preservation Clay Boulder (ZERO protruding wireframe cages!) */}
      <mesh ref={clayMeshRef} geometry={clayGeometry}>
        <meshStandardMaterial
          ref={clayMatRef}
          map={clayColorMap}
          bumpMap={clayBumpMap}
          bumpScale={0.08}
          color="#9A7B56"
          emissive="#D97706"
          emissiveIntensity={0.02}
          roughness={0.92}
          metalness={0.04}
        />
      </mesh>
    </group>
  );
}

/**
 * Permanent Cave Illuminator Lantern — STRICTLY ZERO PointLights!
 * Visual glow via Selective Bloom (emissiveIntensity > 1, toneMapped=false).
 */
function IlluminatorNode({ item }: { item: PlacedIlluminator }): React.JSX.Element {
  const quat = useMemo(() => normalToQuaternion(item.normal, Y_AXIS), [item.normal]);

  return (
    <group position={item.position} quaternion={quat}>
      {/* Iron mounting stake */}
      <mesh position={[0, -0.05, 0]}>
        <cylinderGeometry args={[0.025, 0.035, 0.24, 6]} />
        <meshStandardMaterial color="#334155" metalness={0.75} roughness={0.45} />
      </mesh>
      {/* Lantern base & top cap */}
      <mesh position={[0, 0.08, 0]}>
        <cylinderGeometry args={[0.09, 0.1, 0.04, 8]} />
        <meshStandardMaterial color="#475569" metalness={0.7} roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.28, 0]}>
        <coneGeometry args={[0.11, 0.08, 8]} />
        <meshStandardMaterial color="#475569" metalness={0.7} roughness={0.4} />
      </mesh>
      {/* Warm glowing bulb core (Selective Bloom) */}
      <mesh position={[0, 0.18, 0]}>
        <octahedronGeometry args={[0.085, 0]} />
        <meshStandardMaterial
          color="#FEF08A"
          emissive="#F59E0B"
          emissiveIntensity={2.2}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}

function LadderNode({
  ladder,
  highlighted,
}: {
  ladder: PlacedLadder;
  highlighted: boolean;
}): React.JSX.Element {
  const yaw = useMemo(
    () => Math.atan2(ladder.normal[0], ladder.normal[2]),
    [ladder.normal],
  );
  const rungCount = Math.max(5, Math.round(ladder.heightM * 3));
  const rungYs = useMemo(() => {
    const arr: number[] = [];
    const step = ladder.heightM / (rungCount + 1);
    for (let i = 1; i <= rungCount; i++) {
      arr.push(i * step);
    }
    return arr;
  }, [ladder.heightM, rungCount]);

  const ropeColor = highlighted ? '#FACC15' : '#A16207';
  const rungColor = highlighted ? '#FEF08A' : '#92400E';

  return (
    <group position={ladder.position} rotation={[0, yaw, 0]}>
      {/* Left & right vertical ropes */}
      <mesh position={[-0.24, ladder.heightM * 0.5, 0]}>
        <cylinderGeometry args={[0.024, 0.024, ladder.heightM, 6]} />
        <meshStandardMaterial
          color={ropeColor}
          roughness={0.9}
          emissive={highlighted ? '#F59E0B' : '#000000'}
          emissiveIntensity={highlighted ? 0.8 : 0}
        />
      </mesh>
      <mesh position={[0.24, ladder.heightM * 0.5, 0]}>
        <cylinderGeometry args={[0.024, 0.024, ladder.heightM, 6]} />
        <meshStandardMaterial
          color={ropeColor}
          roughness={0.9}
          emissive={highlighted ? '#F59E0B' : '#000000'}
          emissiveIntensity={highlighted ? 0.8 : 0}
        />
      </mesh>
      {/* Wooden rungs */}
      {rungYs.map((ry, idx) => (
        <mesh key={idx} position={[0, ry, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.022, 0.022, 0.52, 6]} />
          <meshStandardMaterial
            color={rungColor}
            roughness={0.85}
            emissive={highlighted ? '#F59E0B' : '#000000'}
            emissiveIntensity={highlighted ? 0.6 : 0}
          />
        </mesh>
      ))}
    </group>
  );
}

function SprayMarkNode({ mark }: { mark: SprayMark }): React.JSX.Element {
  const quat = useMemo(() => normalToQuaternion(mark.normal, Z_AXIS), [mark.normal]);
  const pos = useMemo<[number, number, number]>(
    () => [
      mark.position[0] + mark.normal[0] * 0.04,
      mark.position[1] + mark.normal[1] * 0.04,
      mark.position[2] + mark.normal[2] * 0.04,
    ],
    [mark.position, mark.normal],
  );
  const texture = useMemo(
    () => getSprayDecalTexture(mark.symbol, mark.color),
    [mark.symbol, mark.color],
  );

  return (
    <mesh position={pos} quaternion={quat}>
      <planeGeometry args={[0.68, 0.68]} />
      <meshStandardMaterial
        map={texture}
        emissiveMap={texture}
        emissive={mark.color}
        emissiveIntensity={1.45}
        transparent
        depthWrite={false}
        polygonOffset
        polygonOffsetFactor={-2}
        toneMapped={false}
      />
    </mesh>
  );
}

function ActiveBombNode({ bomb }: { bomb: ActiveBomb }): React.JSX.Element {
  const ledMatRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const groupRef = useRef<THREE.Group | null>(null);
  const glbWrapRef = useRef<THREE.Group | null>(null);
  const glbRefs = useRef<{
    rootChildrenCount: number;
    casings: THREE.MeshStandardMaterial[];
    rings: THREE.MeshStandardMaterial[];
    leds: THREE.MeshStandardMaterial[];
  }>({ rootChildrenCount: -1, casings: [], rings: [], leds: [] });
  const quat = useMemo(() => normalToQuaternion(bomb.normal, Y_AXIS), [bomb.normal]);

  const isSeismic = bomb.variant === 'bomb_seismic';
  const bodyColor = isSeismic ? '#0284C7' : '#DC2626';
  const ledColor = isSeismic ? '#38BDF8' : '#EF4444';

  useFrame(({ clock }) => {
    const progress = Math.max(0, Math.min(1, 1 - bomb.fuseRemainingSec / 2.5));
    const blinkHz = 2 + progress * 16; // 2Hz -> 18Hz acceleration
    const on = Math.sin(clock.elapsedTime * blinkHz * Math.PI * 2) > 0;

    if (ledMatRef.current) {
      ledMatRef.current.color.set(on ? ledColor : '#1E293B');
    }

    // Apply live variant colors & countdown LED blink to loaded `bomb.glb` cloned materials
    const wrap = glbWrapRef.current;
    if (wrap) {
      let meshCount = 0;
      wrap.traverse((obj) => {
        if (obj instanceof THREE.Mesh) meshCount++;
      });
      if (meshCount !== glbRefs.current.rootChildrenCount) {
        const casings: THREE.MeshStandardMaterial[] = [];
        const rings: THREE.MeshStandardMaterial[] = [];
        const leds: THREE.MeshStandardMaterial[] = [];
        wrap.traverse((obj) => {
          if (!(obj instanceof THREE.Mesh)) return;
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const mat of mats) {
            if (!(mat instanceof THREE.MeshStandardMaterial)) continue;
            if (obj.name.startsWith('BombCasing')) {
              mat.color.set(bodyColor);
              casings.push(mat);
            } else if (obj.name.startsWith('BombRing')) {
              mat.color.set(ledColor);
              mat.emissive.set(ledColor);
              mat.emissiveIntensity = 1.45;
              mat.toneMapped = false;
              rings.push(mat);
            } else if (obj.name.startsWith('BombLed')) {
              mat.toneMapped = false;
              leds.push(mat);
            }
          }
        });
        glbRefs.current = { rootChildrenCount: meshCount, casings, rings, leds };
      }
      for (const mat of glbRefs.current.leds) {
        mat.color.set(on ? ledColor : '#1E293B');
        mat.emissive.set(on ? ledColor : '#0F172A');
        mat.emissiveIntensity = on ? 2.1 : 0.1;
      }
    }

    if (groupRef.current) {
      const pulse = 1 + (on ? 0.06 * progress : 0);
      groupRef.current.scale.set(pulse, pulse, pulse);
    }
  });

  const fallbackBomb = (
    <group>
      <mesh position={[0, 0.1, 0]}>
        <cylinderGeometry args={[0.11, 0.12, 0.24, 10]} />
        <meshStandardMaterial color={bodyColor} metalness={0.55} roughness={0.35} />
      </mesh>
      {/* Metallic bands */}
      <mesh position={[0, 0.1, 0]}>
        <torusGeometry args={[0.12, 0.018, 6, 12]} />
        <meshStandardMaterial color="#CBD5E1" metalness={0.85} roughness={0.25} />
      </mesh>
      {/* Blinking countdown LED */}
      <mesh position={[0, 0.24, 0]}>
        <sphereGeometry args={[0.048, 8, 8]} />
        <meshBasicMaterial ref={ledMatRef} color={ledColor} toneMapped={false} />
      </mesh>
    </group>
  );

  return (
    <group ref={groupRef} position={bomb.position} quaternion={quat}>
      <group ref={glbWrapRef}>
        <GlbWithFallback category="tools" assetKey="bomb" fallback={fallbackBomb} />
      </group>
    </group>
  );
}

export function PlacedEntities(): React.JSX.Element {
  const [entitySync, setEntitySync] = useState(
    () => `${worldRuntime.worldVersion}:${worldRuntime.worldEntitiesVersion}`,
  );
  const lastSyncRef = useRef(entitySync);

  // Atomic Zustand selectors (zero full-store subscription)
  const radarLevel = useGameStore((s) => s.equipment.radarLevel);
  const lastRadarScan = useGameStore((s) => s.lastRadarScan);
  const crosshairTarget = useGameStore((s) => s.crosshairTarget);

  const [xrayActive, setXrayActive] = useState(false);

  // Track when Radar Lv.5 scan occurred so X-ray silhouettes remain visible for 6.0s
  useEffect(() => {
    if (radarLevel < 5 || !lastRadarScan || lastRadarScan.pings.length === 0) {
      setXrayActive(false);
      return;
    }
    setXrayActive(true);
    const timer = setTimeout(() => setXrayActive(false), 6000);
    return () => clearTimeout(timer);
  }, [radarLevel, lastRadarScan]);

  // Low-frequency entity list version observer inside useFrame
  useFrame(() => {
    const nextKey = `${worldRuntime.worldVersion}:${worldRuntime.worldEntitiesVersion}`;
    if (nextKey !== lastSyncRef.current) {
      lastSyncRef.current = nextKey;
      setEntitySync(nextKey);
    }
  });

  const xrayChestIds = useMemo(() => {
    if (!xrayActive || radarLevel < 5 || !lastRadarScan) return null;
    const set = new Set<string>();
    for (const ping of lastRadarScan.pings) {
      if (ping.worldPosition) {
        set.add(ping.chestId);
      }
    }
    return set;
  }, [xrayActive, radarLevel, lastRadarScan]);

  const highlightedLadderId =
    crosshairTarget.kind === 'interactable' && crosshairTarget.interactableKind === 'placed_ladder'
      ? crosshairTarget.interactableId
      : undefined;

  // Read live arrays from worldRuntime keyed by entitySync
  void entitySync;
  const activeChests = worldRuntime.buriedChests.filter((c) => !c.extracted);
  const illuminators = worldRuntime.placedIlluminators;
  const ladders = worldRuntime.placedLadders;
  const sprays = worldRuntime.sprayMarks;
  const bombs = worldRuntime.activeBombs.filter((b) => !b.detonated);

  return (
    <group name="placed-entities">
      {activeChests.map((chest) => (
        <BuriedChestNode
          key={chest.id}
          chest={chest}
          showXray={Boolean(xrayChestIds?.has(chest.id))}
        />
      ))}
      {illuminators.map((item) => (
        <IlluminatorNode key={item.id} item={item} />
      ))}
      {ladders.map((ladder) => (
        <LadderNode
          key={ladder.id}
          ladder={ladder}
          highlighted={ladder.id === highlightedLadderId}
        />
      ))}
      {sprays.map((mark) => (
        <SprayMarkNode key={mark.id} mark={mark} />
      ))}
      {bombs.map((bomb) => (
        <ActiveBombNode key={bomb.id} bomb={bomb} />
      ))}
    </group>
  );
}

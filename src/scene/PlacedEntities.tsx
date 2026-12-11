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
import { CHEST_TIER_DROP_TABLES } from '../data/dropTables';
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
import { getSprayDecalTexture } from './textures';

const Z_AXIS = new THREE.Vector3(0, 0, 1);
const Y_AXIS = new THREE.Vector3(0, 1, 0);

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
  const palette = useMemo(() => {
    if (tier === 'royal_chest') {
      return {
        body: '#D97706',
        band: '#FACC15',
        clasp: '#10B981',
        emissive: '#F59E0B',
        emissiveIntensity: 1.45,
        metalness: 0.85,
        roughness: 0.22,
      };
    }
    if (tier === 'rare_chest') {
      return {
        body: '#92400E',
        band: '#38BDF8',
        clasp: '#7DD3FC',
        emissive: '#0EA5E9',
        emissiveIntensity: 0.75,
        metalness: 0.65,
        roughness: 0.35,
      };
    }
    return {
      body: '#78350F',
      band: '#475569',
      clasp: '#CBD5E1',
      emissive: '#000000',
      emissiveIntensity: 0,
      metalness: 0.35,
      roughness: 0.72,
    };
  }, [tier]);

  return (
    <group>
      {/* Main chest body */}
      <mesh position={[0, -0.06, 0]}>
        <boxGeometry args={[0.74, 0.44, 0.5]} />
        <meshStandardMaterial
          color={palette.body}
          metalness={palette.metalness}
          roughness={palette.roughness}
        />
      </mesh>
      {/* Domed lid */}
      <mesh position={[0, 0.17, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.245, 0.245, 0.74, 10, 1, false, 0, Math.PI]} />
        <meshStandardMaterial
          color={palette.body}
          metalness={palette.metalness}
          roughness={palette.roughness}
        />
      </mesh>
      {/* Structural bands */}
      <mesh position={[-0.24, 0.04, 0]}>
        <boxGeometry args={[0.07, 0.56, 0.54]} />
        <meshStandardMaterial
          color={palette.band}
          metalness={0.8}
          roughness={0.28}
          emissive={palette.emissive}
          emissiveIntensity={palette.emissiveIntensity * 0.6}
          toneMapped={palette.emissiveIntensity <= 1}
        />
      </mesh>
      <mesh position={[0.24, 0.04, 0]}>
        <boxGeometry args={[0.07, 0.56, 0.54]} />
        <meshStandardMaterial
          color={palette.band}
          metalness={0.8}
          roughness={0.28}
          emissive={palette.emissive}
          emissiveIntensity={palette.emissiveIntensity * 0.6}
          toneMapped={palette.emissiveIntensity <= 1}
        />
      </mesh>
      {/* Front clasp */}
      <mesh position={[0, 0.04, 0.27]}>
        <boxGeometry args={[0.14, 0.16, 0.05]} />
        <meshStandardMaterial
          color={palette.clasp}
          metalness={0.7}
          roughness={0.2}
          emissive={palette.emissive}
          emissiveIntensity={palette.emissiveIntensity}
          toneMapped={palette.emissiveIntensity <= 1}
        />
      </mesh>
    </group>
  );
}

interface BuriedChestNodeProps {
  chest: BuriedChest;
  showXray: boolean;
}

function BuriedChestNode({ chest, showXray }: BuriedChestNodeProps): React.JSX.Element {
  const clayMeshRef = useRef<THREE.Mesh | null>(null);
  const bufferRimRef = useRef<THREE.Mesh | null>(null);
  const bufferMatRef = useRef<THREE.MeshBasicMaterial | null>(null);

  const tierColor = CHEST_TIER_DROP_TABLES[chest.tier].radarColor;

  useFrame(({ clock }) => {
    const clayMesh = clayMeshRef.current;
    const bufferRim = bufferRimRef.current;
    const bufferMat = bufferMatRef.current;

    const clayRatio = Math.max(0, Math.min(1, chest.clayRemaining / 100));
    const clayScale = 0.45 + 0.75 * clayRatio;

    if (clayMesh) {
      clayMesh.visible = clayRatio > 0.01;
      clayMesh.scale.set(clayScale, clayScale * 0.92, clayScale);
    }

    if (bufferRim && bufferMat) {
      const showBuffer = chest.bufferTriggered && clayRatio > 0.01;
      bufferRim.visible = showBuffer;
      if (showBuffer) {
        const pulse = 0.5 + 0.5 * Math.sin(clock.elapsedTime * 7.5);
        const rimScale = clayScale * (1.05 + pulse * 0.04);
        bufferRim.scale.set(rimScale, rimScale * 0.95, rimScale);
        bufferMat.opacity = 0.55 + pulse * 0.35;
      }
    }
  });

  return (
    <group position={chest.position}>
      {/* Inner 3-tier Relic Chest */}
      <GlbWithFallback
        category="chests"
        assetKey={chest.tier}
        fallback={<ProceduralChestMesh tier={chest.tier} />}
      />

      {/* Shrinking Preservation Clay Shell */}
      <mesh ref={clayMeshRef}>
        <icosahedronGeometry args={[1.0, 1]} />
        <meshStandardMaterial
          color="#64748B"
          emissive="#FACC15"
          emissiveIntensity={0.18}
          roughness={0.92}
          metalness={0.05}
        />
      </mesh>

      {/* Emissive Golden Buffer Safety Warning Rim */}
      <mesh ref={bufferRimRef} visible={chest.bufferTriggered && chest.clayRemaining > 0}>
        <icosahedronGeometry args={[1.0, 1]} />
        <meshBasicMaterial
          ref={bufferMatRef}
          color="#FACC15"
          wireframe
          transparent
          opacity={0.8}
          toneMapped={false}
        />
      </mesh>

      {/* Radar Lv.5 X-Ray Wireframe Silhouette visible through solid rock */}
      {showXray && (
        <mesh renderOrder={999}>
          <boxGeometry args={[0.92, 0.76, 0.72]} />
          <meshBasicMaterial
            color={tierColor}
            wireframe
            transparent
            opacity={0.75}
            depthTest={false}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      )}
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
    if (groupRef.current) {
      const pulse = 1 + (on ? 0.06 * progress : 0);
      groupRef.current.scale.set(pulse, pulse, pulse);
    }
  });

  return (
    <group ref={groupRef} position={bomb.position} quaternion={quat}>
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

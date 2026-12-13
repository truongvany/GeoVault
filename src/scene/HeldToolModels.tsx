/**
 * T3.2 — Procedural First-Person Held Tool Viewmodels wrapped in `GlbWithFallback`.
 * Guardrails:
 * - Zero React re-renders during 60 Hz swing/walk/LED animations (all motion runs via `animRef` in `useFrame`).
 * - Pickaxe visually upgrades across Lv.1–Lv.5; Lv.5 Diamond head emits Selective Bloom (`toneMapped={false}`).
 * - Handheld Cave Illuminator uses emissive core ONLY (zero `PointLight`).
 */

import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  FLASHLIGHT_LOW_BATTERY_THRESHOLD,
  getPickaxeTier,
  SPRAY_COLORS,
} from '../data/equipment';
import { useGameStore } from '../store/useGameStore';
import type { ActiveToolId, BombVariant, EquipmentLevel } from '../types/game';
import { GlbWithFallback } from './GlbWithFallback';
import { getMetalBrushedTexture, getWoodPlankTexture } from './textures';

export interface HeldToolAnimState {
  swingProgress: number; // 0 = idle, (0..1] active swing arc
  isBrushing: boolean;
  walkPhase: number;
  walkAmount: number; // 0..1 smoothed movement factor
  equipProgress: number; // 0..1 drop-in transition
  radarProximity: number; // 0..1 nearest chest proximity
  radarPulseAge: number; // seconds since last radar scan
}

export interface HeldToolModelsProps {
  activeTool: ActiveToolId;
  pickaxeLevel: EquipmentLevel;
  bombVariant: BombVariant;
  sprayColorIndex: number;
  animRef: React.MutableRefObject<HeldToolAnimState>;
}

const BASE_POS: readonly [number, number, number] = [0.33, -0.27, -0.52];
const FLASHLIGHT_BASE_POS: readonly [number, number, number] = [-0.31, -0.26, -0.44];
const FLASHLIGHT_TRIM_COLORS: readonly string[] = [
  '#9E7432', // Lv.1 Bronze
  '#D4A359', // Lv.2 Brass
  '#CBD5E1', // Lv.3 Steel
  '#38BDF8', // Lv.4 Titanium Sky
  '#FACC15', // Lv.5 Imperial Gold
];

interface PickaxeVisualConfig {
  shaftColor: string;
  gripColor: string;
  headColor: string;
  collarColor: string;
  metalness: number;
  roughness: number;
  emissive: string;
  emissiveIntensity: number;
  headScale: number;
  hasGuard: boolean;
  hasCrystalTip: boolean;
}

function getPickaxeVisualConfig(level: EquipmentLevel): PickaxeVisualConfig {
  const accent = getPickaxeTier(level).accentColor;
  switch (level) {
    case 1:
      return {
        shaftColor: '#6B4423',
        gripColor: '#3B2314',
        headColor: accent,
        collarColor: '#475569',
        metalness: 0.55,
        roughness: 0.62,
        emissive: '#000000',
        emissiveIntensity: 0,
        headScale: 0.94,
        hasGuard: false,
        hasCrystalTip: false,
      };
    case 2:
      return {
        shaftColor: '#7C4D25',
        gripColor: '#451A03',
        headColor: accent,
        collarColor: '#92400E',
        metalness: 0.78,
        roughness: 0.36,
        emissive: '#000000',
        emissiveIntensity: 0,
        headScale: 1.0,
        hasGuard: false,
        hasCrystalTip: false,
      };
    case 3:
      return {
        shaftColor: '#57534E',
        gripColor: '#1C1917',
        headColor: accent,
        collarColor: '#D97706',
        metalness: 0.88,
        roughness: 0.25,
        emissive: '#000000',
        emissiveIntensity: 0,
        headScale: 1.06,
        hasGuard: true,
        hasCrystalTip: false,
      };
    case 4:
      return {
        shaftColor: '#1E293B',
        gripColor: '#0F172A',
        headColor: accent,
        collarColor: '#0284C7',
        metalness: 0.9,
        roughness: 0.2,
        emissive: '#0EA5E9',
        emissiveIntensity: 0.75,
        headScale: 1.12,
        hasGuard: true,
        hasCrystalTip: false,
      };
    case 5:
      return {
        shaftColor: '#1E1B4B',
        gripColor: '#B45309',
        headColor: '#67E8F9',
        collarColor: '#FACC15',
        metalness: 0.85,
        roughness: 0.14,
        emissive: accent,
        emissiveIntensity: 1.45,
        headScale: 1.18,
        hasGuard: true,
        hasCrystalTip: true,
      };
  }
}

function ProceduralPickaxe({ level }: { level: EquipmentLevel }): React.JSX.Element {
  const cfg = useMemo(() => getPickaxeVisualConfig(level), [level]);
  const woodMap = useMemo(() => getWoodPlankTexture(cfg.shaftColor), [cfg.shaftColor]);
  const metalMap = useMemo(() => getMetalBrushedTexture(cfg.headColor), [cfg.headColor]);

  return (
    <group>
      {/* Main handle shaft */}
      <mesh position={[0, -0.05, 0]}>
        <cylinderGeometry args={[0.02, 0.024, 0.58, 8]} />
        <meshStandardMaterial map={woodMap} color={cfg.shaftColor} roughness={0.78} metalness={0.08} />
      </mesh>

      {/* Wrapped grip */}
      <mesh position={[0, -0.22, 0]}>
        <cylinderGeometry args={[0.025, 0.026, 0.18, 8]} />
        <meshStandardMaterial color={cfg.gripColor} roughness={0.9} metalness={0.05} />
      </mesh>

      {/* Collar & socket */}
      <mesh position={[0, 0.21, 0]}>
        <boxGeometry args={[0.068, 0.085, 0.072]} />
        <meshStandardMaterial color={cfg.collarColor} metalness={0.75} roughness={0.35} />
      </mesh>

      {/* Pickaxe dual blade head aligned along -Z / +Z */}
      <group position={[0, 0.22, 0]} scale={cfg.headScale}>
        {/* Forward pointed pick */}
        <mesh position={[0, -0.015, -0.14]} rotation={[-Math.PI / 2 - 0.14, 0, 0]}>
          <coneGeometry args={[0.036, 0.24, 4]} />
          <meshStandardMaterial
            map={metalMap}
            color={cfg.headColor}
            metalness={cfg.metalness}
            roughness={cfg.roughness}
            emissive={cfg.emissive}
            emissiveIntensity={cfg.emissiveIntensity}
            toneMapped={cfg.emissiveIntensity <= 1.0}
          />
        </mesh>

        {/* Rear chisel blade */}
        <mesh position={[0, -0.01, 0.11]} rotation={[0.14, 0, 0]}>
          <boxGeometry args={[0.044, 0.042, 0.16]} />
          <meshStandardMaterial
            map={metalMap}
            color={cfg.headColor}
            metalness={cfg.metalness}
            roughness={cfg.roughness}
            emissive={cfg.emissive}
            emissiveIntensity={cfg.emissiveIntensity * 0.75}
            toneMapped={cfg.emissiveIntensity <= 1.0}
          />
        </mesh>

        {/* Reinforced side cheek guards (Lv.3+) */}
        {cfg.hasGuard && (
          <mesh position={[0, -0.06, 0]}>
            <boxGeometry args={[0.076, 0.055, 0.055]} />
            <meshStandardMaterial color={cfg.collarColor} metalness={0.85} roughness={0.28} />
          </mesh>
        )}

        {/* Lv.5 Diamond-Amethyst crystalline core (Selective Bloom) */}
        {cfg.hasCrystalTip && (
          <mesh position={[0, 0.03, -0.04]} rotation={[0.35, 0.4, 0]}>
            <octahedronGeometry args={[0.042, 0]} />
            <meshStandardMaterial
              color="#E0F2FE"
              emissive="#A855F7"
              emissiveIntensity={1.65}
              metalness={0.3}
              roughness={0.1}
              toneMapped={false}
            />
          </mesh>
        )}
      </group>
    </group>
  );
}

const BRISTLE_STRANDS: readonly { x: number; z: number; rotZ: number; rotX: number; color: string; len: number }[] = [
  { x: -0.022, z: -0.004, rotZ: 0.16, rotX: -0.06, color: '#D6B67C', len: 0.082 },
  { x: -0.011, z: -0.005, rotZ: 0.08, rotX: -0.07, color: '#EAD3A4', len: 0.088 },
  { x: 0.0, z: -0.005, rotZ: 0.0, rotX: -0.06, color: '#F2DFB6', len: 0.092 },
  { x: 0.011, z: -0.005, rotZ: -0.08, rotX: -0.07, color: '#EAD3A4', len: 0.088 },
  { x: 0.022, z: -0.004, rotZ: -0.16, rotX: -0.06, color: '#D6B67C', len: 0.082 },
  { x: -0.016, z: 0.005, rotZ: 0.12, rotX: 0.07, color: '#C49E5B', len: 0.085 },
  { x: -0.005, z: 0.005, rotZ: 0.04, rotX: 0.06, color: '#DEC18A', len: 0.090 },
  { x: 0.006, z: 0.005, rotZ: -0.04, rotX: 0.06, color: '#DEC18A', len: 0.090 },
  { x: 0.017, z: 0.005, rotZ: -0.12, rotX: 0.07, color: '#C49E5B', len: 0.085 },
];

function ProceduralTrowelBrush(): React.JSX.Element {
  const walnutMap = useMemo(() => getWoodPlankTexture('#4A2B15'), []);
  const cedarMap = useMemo(() => getWoodPlankTexture('#6E3F1D'), []);
  const steelMap = useMemo(() => getMetalBrushedTexture('#E2E8F0'), []);

  const { bladeGeometry, handleGeometry } = useMemo(() => {
    // Thin flat pointed leaf-shaped archaeological trowel blade
    const leaf = new THREE.Shape();
    leaf.moveTo(0, 0);
    leaf.bezierCurveTo(0.038, 0.012, 0.046, 0.055, 0.024, 0.112);
    leaf.lineTo(0, 0.155);
    leaf.lineTo(-0.024, 0.112);
    leaf.bezierCurveTo(-0.046, 0.055, -0.038, 0.012, 0, 0);

    const bladeGeo = new THREE.ExtrudeGeometry(leaf, {
      depth: 0.004,
      bevelEnabled: false,
      curveSegments: 12,
    });
    bladeGeo.center();
    // Lay leaf flat in XZ plane pointing forward (-Z)
    bladeGeo.rotateX(-Math.PI / 2);

    // Turned ergonomic wooden handle profile (LatheGeometry)
    const pts = [
      new THREE.Vector2(0.001, -0.085),
      new THREE.Vector2(0.012, -0.082),
      new THREE.Vector2(0.017, -0.055),
      new THREE.Vector2(0.016, -0.015),
      new THREE.Vector2(0.013, 0.035),
      new THREE.Vector2(0.014, 0.075),
      new THREE.Vector2(0.001, 0.078),
    ];
    const handleGeo = new THREE.LatheGeometry(pts, 12);

    return { bladeGeometry: bladeGeo, handleGeometry: handleGeo };
  }, []);

  useEffect(() => {
    return () => {
      bladeGeometry.dispose();
      handleGeometry.dispose();
    };
  }, [bladeGeometry, handleGeometry]);

  return (
    <group>
      {/* Archaeological Pointed Leaf Steel Trowel (left/forward) */}
      <group position={[-0.075, 0.015, -0.04]} rotation={[0.12, 0.18, 0.1]}>
        {/* Turned dark walnut handle */}
        <mesh geometry={handleGeometry} position={[0, -0.075, 0]}>
          <meshStandardMaterial map={walnutMap} color="#5C361B" roughness={0.68} metalness={0.06} />
        </mesh>
        {/* Brass ferrule collar */}
        <mesh position={[0, 0.008, 0]}>
          <cylinderGeometry args={[0.0145, 0.015, 0.024, 12]} />
          <meshStandardMaterial color="#D4A359" metalness={0.86} roughness={0.24} />
        </mesh>
        {/* Bent brass cranked S-neck */}
        <mesh position={[0, 0.034, -0.012]} rotation={[-0.42, 0, 0]}>
          <cylinderGeometry args={[0.0055, 0.0065, 0.044, 8]} />
          <meshStandardMaterial color="#C89B4B" metalness={0.85} roughness={0.26} />
        </mesh>
        <mesh position={[0, 0.052, -0.038]} rotation={[Math.PI / 2 - 0.15, 0, 0]}>
          <cylinderGeometry args={[0.005, 0.0055, 0.042, 8]} />
          <meshStandardMaterial color="#C89B4B" metalness={0.85} roughness={0.26} />
        </mesh>
        {/* Thin flat polished steel leaf blade */}
        <mesh geometry={bladeGeometry} position={[0, 0.052, -0.105]} rotation={[0.08, 0, 0]}>
          <meshStandardMaterial
            map={steelMap}
            color="#E2E8F0"
            metalness={0.88}
            roughness={0.22}
          />
        </mesh>
      </group>

      {/* Soft Conservation Brush (right side) */}
      <group position={[0.068, -0.015, 0.015]} rotation={[0.2, -0.16, -0.12]}>
        {/* Turned wooden handle */}
        <mesh geometry={handleGeometry} position={[0, -0.085, 0]} scale={[0.92, 1.05, 0.92]}>
          <meshStandardMaterial map={cedarMap} color="#8C5327" roughness={0.66} metalness={0.05} />
        </mesh>
        {/* Sculpted brass ferrule collar */}
        <mesh position={[0, 0.012, 0]}>
          <cylinderGeometry args={[0.024, 0.014, 0.036, 12]} />
          <meshStandardMaterial color="#D4A359" metalness={0.86} roughness={0.24} />
        </mesh>
        {/* Multi-layered natural straw-colored soft bristle tuft */}
        <group position={[0, 0.068, 0]}>
          {BRISTLE_STRANDS.map((b, idx) => (
            <mesh
              key={`bristle_${idx}`}
              position={[b.x, 0, b.z]}
              rotation={[b.rotX, 0, b.rotZ]}
            >
              <cylinderGeometry args={[0.0068, 0.0042, b.len, 6]} />
              <meshStandardMaterial color={b.color} roughness={0.94} metalness={0.02} />
            </mesh>
          ))}
        </group>
      </group>
    </group>
  );
}

function ProceduralRadar({
  ledMatRef,
}: {
  ledMatRef: React.MutableRefObject<THREE.MeshStandardMaterial | null>;
}): React.JSX.Element {
  return (
    <group>
      {/* Main GPR handheld chassis */}
      <mesh position={[0, 0, 0]}>
        <boxGeometry args={[0.13, 0.18, 0.055]} />
        <meshStandardMaterial color="#1E293B" metalness={0.45} roughness={0.5} />
      </mesh>

      {/* Screen bezel */}
      <mesh position={[0, 0.03, 0.03]}>
        <boxGeometry args={[0.1, 0.075, 0.008]} />
        <meshStandardMaterial color="#0F172A" roughness={0.2} metalness={0.2} />
      </mesh>

      {/* Dynamic proximity LED bar */}
      <mesh position={[0, 0.03, 0.036]}>
        <boxGeometry args={[0.082, 0.028, 0.006]} />
        <meshStandardMaterial
          ref={ledMatRef}
          color="#22D3EE"
          emissive="#22D3EE"
          emissiveIntensity={0.6}
          toneMapped={false}
        />
      </mesh>

      {/* Dual copper GPR antenna rings */}
      <mesh position={[0, 0.13, -0.05]} rotation={[0.45, 0, 0]}>
        <torusGeometry args={[0.058, 0.009, 8, 20]} />
        <meshStandardMaterial color="#D97706" metalness={0.88} roughness={0.25} />
      </mesh>
      <mesh position={[0, 0.13, -0.05]} rotation={[0.45, 0, 0]}>
        <torusGeometry args={[0.032, 0.007, 8, 16]} />
        <meshStandardMaterial color="#F59E0B" metalness={0.9} roughness={0.2} />
      </mesh>
    </group>
  );
}

function ProceduralSprayCan({ colorHex }: { colorHex: string }): React.JSX.Element {
  return (
    <group rotation={[0.18, -0.15, 0.06]}>
      {/* Can body */}
      <mesh position={[0, -0.02, 0]}>
        <cylinderGeometry args={[0.038, 0.038, 0.2, 12]} />
        <meshStandardMaterial color="#E2E8F0" metalness={0.65} roughness={0.32} />
      </mesh>
      {/* Active neon color band */}
      <mesh position={[0, 0.01, 0]}>
        <cylinderGeometry args={[0.04, 0.04, 0.08, 12]} />
        <meshStandardMaterial
          color={colorHex}
          emissive={colorHex}
          emissiveIntensity={1.15}
          toneMapped={false}
        />
      </mesh>
      {/* Shoulder dome + nozzle */}
      <mesh position={[0, 0.095, 0]}>
        <cylinderGeometry args={[0.016, 0.038, 0.035, 12]} />
        <meshStandardMaterial color="#94A3B8" metalness={0.75} roughness={0.28} />
      </mesh>
      <mesh position={[0, 0.122, 0]}>
        <cylinderGeometry args={[0.012, 0.012, 0.024, 10]} />
        <meshStandardMaterial color="#F8FAFC" roughness={0.4} />
      </mesh>
    </group>
  );
}

function ProceduralBomb({ variant }: { variant: BombVariant }): React.JSX.Element {
  const isSeismic = variant === 'bomb_seismic';
  const bodyColor = isSeismic ? '#0369A1' : '#B91C1C';
  const glowColor = isSeismic ? '#38BDF8' : '#FB7185';

  return (
    <group>
      <mesh>
        <cylinderGeometry args={[0.055, 0.058, 0.16, 12]} />
        <meshStandardMaterial color={bodyColor} metalness={0.55} roughness={0.4} />
      </mesh>
      {/* Metal end caps */}
      <mesh position={[0, 0.085, 0]}>
        <cylinderGeometry args={[0.058, 0.058, 0.02, 12]} />
        <meshStandardMaterial color="#334155" metalness={0.8} roughness={0.35} />
      </mesh>
      <mesh position={[0, -0.085, 0]}>
        <cylinderGeometry args={[0.058, 0.058, 0.02, 12]} />
        <meshStandardMaterial color="#334155" metalness={0.8} roughness={0.35} />
      </mesh>
      {/* Glowing charge ring / LED */}
      <mesh position={[0, 0.02, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.058, 0.009, 8, 18]} />
        <meshStandardMaterial
          color={glowColor}
          emissive={glowColor}
          emissiveIntensity={1.55}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}

function ProceduralIlluminator(): React.JSX.Element {
  return (
    <group rotation={[0.12, -0.15, 0.05]}>
      {/* Stake base */}
      <mesh position={[0, -0.1, 0]}>
        <coneGeometry args={[0.018, 0.12, 6]} />
        <meshStandardMaterial color="#475569" metalness={0.7} roughness={0.4} />
      </mesh>
      {/* Lantern cap & base */}
      <mesh position={[0, -0.02, 0]}>
        <cylinderGeometry args={[0.048, 0.042, 0.03, 8]} />
        <meshStandardMaterial color="#78350F" metalness={0.65} roughness={0.45} />
      </mesh>
      <mesh position={[0, 0.12, 0]}>
        <coneGeometry args={[0.056, 0.045, 8]} />
        <meshStandardMaterial color="#78350F" metalness={0.65} roughness={0.45} />
      </mesh>
      {/* Glowing emissive lantern core (NO PointLight!) */}
      <mesh position={[0, 0.05, 0]}>
        <cylinderGeometry args={[0.036, 0.036, 0.11, 8]} />
        <meshStandardMaterial
          color="#FEF08A"
          emissive="#FBBF24"
          emissiveIntensity={1.9}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}

function ProceduralLadderBundle(): React.JSX.Element {
  return (
    <group rotation={[0.25, -0.35, 0.18]}>
      {/* Side ropes */}
      <mesh position={[-0.07, 0, 0]}>
        <cylinderGeometry args={[0.01, 0.01, 0.28, 6]} />
        <meshStandardMaterial color="#D6B28D" roughness={0.95} />
      </mesh>
      <mesh position={[0.07, 0, 0]}>
        <cylinderGeometry args={[0.01, 0.01, 0.28, 6]} />
        <meshStandardMaterial color="#D6B28D" roughness={0.95} />
      </mesh>
      {/* 3 wooden rungs */}
      {[-0.08, 0, 0.08].map((ry) => (
        <mesh key={ry} position={[0, ry, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.013, 0.013, 0.17, 6]} />
          <meshStandardMaterial color="#92400E" roughness={0.85} />
        </mesh>
      ))}
    </group>
  );
}

function ProceduralFlashlight({
  lensMatRef,
  level,
}: {
  lensMatRef: React.MutableRefObject<THREE.MeshStandardMaterial | null>;
  level: EquipmentLevel;
}): React.JSX.Element {
  const trimColor = FLASHLIGHT_TRIM_COLORS[level - 1] ?? '#D4A359';
  return (
    <group>
      {/* Metallic barrel pointing forward (-Z) */}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.026, 0.025, 0.20, 12]} />
        <meshStandardMaterial color="#1E293B" metalness={0.68} roughness={0.35} />
      </mesh>
      {/* Flared tactical reflector head */}
      <mesh position={[0, 0, -0.098]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.040, 0.028, 0.048, 14]} />
        <meshStandardMaterial color="#0F172A" metalness={0.76} roughness={0.30} />
      </mesh>
      {/* Accent brass/tier trim ring */}
      <mesh position={[0, 0, -0.112]}>
        <torusGeometry args={[0.041, 0.0045, 6, 16]} />
        <meshStandardMaterial color={trimColor} metalness={0.9} roughness={0.22} />
      </mesh>
      {/* Glowing warm front lens (emissive only — ZERO PointLight/SpotLight!) */}
      <mesh position={[0, 0, -0.123]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.032, 0.032, 0.006, 14]} />
        <meshStandardMaterial
          ref={lensMatRef}
          color="#FFF7E6"
          emissive="#FDE68A"
          emissiveIntensity={1.6}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}

interface RightToolGlbCache {
  signature: string;
  meshCount: number;
  radarLedMats: THREE.MeshStandardMaterial[];
}

interface FlashlightGlbCache {
  signature: string;
  meshCount: number;
  lensMats: THREE.MeshStandardMaterial[];
}

function countChildMeshes(root: THREE.Object3D): number {
  let count = 0;
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) count++;
  });
  return count;
}

const TOOL_POSE_ROTATION: Record<ActiveToolId, [number, number, number]> = {
  pickaxe: [0.16, -0.22, 0.08],
  trowel_brush: [0.22, -0.22, 0.12],
  radar: [0.15, -0.18, 0.05],
  bomb: [0.2, -0.2, 0.08],
  spray_paint: [0, 0, 0],
  illuminator: [0, 0, 0],
  ladder: [0, 0, 0],
};

export function HeldToolModels({
  activeTool,
  pickaxeLevel,
  bombVariant,
  sprayColorIndex,
  animRef,
}: HeldToolModelsProps): React.JSX.Element {
  const pivotRef = useRef<THREE.Group | null>(null);
  const rightToolGroupRef = useRef<THREE.Group | null>(null);
  const radarLedMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const rightCacheRef = useRef<RightToolGlbCache>({
    signature: '',
    meshCount: -1,
    radarLedMats: [],
  });

  // Off-hand Flashlight (atomic Zustand selectors; ZERO PointLight/SpotLight)
  const flashlightOn = useGameStore((s) => s.equipment.flashlightOn);
  const flashlightLevel = useGameStore((s) => s.equipment.flashlightLevel);
  const flashlightBattery = useGameStore((s) => s.equipment.flashlightBattery);
  const flashlightPivotRef = useRef<THREE.Group | null>(null);
  const flashlightGroupRef = useRef<THREE.Group | null>(null);
  const flashlightLensMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const flashlightRaiseRef = useRef<number>(flashlightOn ? 1 : 0);
  const flashlightCacheRef = useRef<FlashlightGlbCache>({
    signature: '',
    meshCount: -1,
    lensMats: [],
  });

  const activeSprayHex = SPRAY_COLORS[sprayColorIndex % SPRAY_COLORS.length] ?? '#22D3EE';

  useFrame((state, rawDelta) => {
    const pivot = pivotRef.current;
    if (!pivot) return;

    const dt = Math.min(rawDelta, 0.05);
    const anim = animRef.current;

    // Smoothly advance equip drop-in transition
    if (anim.equipProgress < 1) {
      anim.equipProgress = Math.min(1, anim.equipProgress + dt * 5.5);
    }
    const equipDrop = (1 - anim.equipProgress) * (1 - anim.equipProgress) * 0.24;

    // Walk bobbing
    const bobX = Math.sin(anim.walkPhase) * 0.016 * anim.walkAmount;
    const bobY = Math.abs(Math.cos(anim.walkPhase)) * 0.018 * anim.walkAmount;

    // Pickaxe swing arc (wind-up -> fast strike -> recoil recovery)
    let swingRotX = 0;
    let swingRotY = 0;
    let swingOffsetZ = 0;
    let swingOffsetY = 0;

    if (anim.swingProgress > 0) {
      const p = anim.swingProgress;
      if (p < 0.25) {
        // Wind-up
        const t = p / 0.25;
        swingRotX = 0.35 * t;
        swingOffsetY = 0.04 * t;
        swingOffsetZ = 0.03 * t;
      } else if (p < 0.55) {
        // Fast downward strike
        const t = (p - 0.25) / 0.3;
        const ease = t * t;
        swingRotX = 0.35 - 1.45 * ease;
        swingRotY = 0.18 * ease;
        swingOffsetZ = 0.03 - 0.14 * ease;
        swingOffsetY = 0.04 - 0.1 * ease;
      } else {
        // Follow-through return to idle
        const t = (p - 0.55) / 0.45;
        const ease = 1 - (1 - t) * (1 - t);
        swingRotX = -1.1 * (1 - ease);
        swingRotY = 0.18 * (1 - ease);
        swingOffsetZ = -0.11 * (1 - ease);
        swingOffsetY = -0.06 * (1 - ease);
      }
    }

    // Trowel & Brush gentle sweeping motion
    let brushX = 0;
    let brushRotZ = 0;
    if (anim.isBrushing && activeTool === 'trowel_brush') {
      const t = state.clock.elapsedTime * 11.5;
      brushX = Math.sin(t) * 0.045;
      brushRotZ = Math.cos(t) * 0.18;
    }

    pivot.position.set(
      BASE_POS[0] + bobX + brushX,
      BASE_POS[1] - bobY - equipDrop + swingOffsetY,
      BASE_POS[2] + swingOffsetZ,
    );
    pivot.rotation.set(swingRotX, swingRotY, brushRotZ);

    // Sync runtime tier/variant tinting on loaded right-hand GLB meshes (re-runs only when tool/tier/GLB changes)
    const rightGroup = rightToolGroupRef.current;
    if (rightGroup) {
      const meshCount = countChildMeshes(rightGroup);
      const sig = `${activeTool}:${pickaxeLevel}:${bombVariant}`;
      if (sig !== rightCacheRef.current.signature || meshCount !== rightCacheRef.current.meshCount) {
        const radarLedMats: THREE.MeshStandardMaterial[] = [];
        const pickCfg = activeTool === 'pickaxe' ? getPickaxeVisualConfig(pickaxeLevel) : null;
        const isSeismic = bombVariant === 'bomb_seismic';

        rightGroup.traverse((obj) => {
          if (!(obj instanceof THREE.Mesh)) return;
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const mat of mats) {
            if (!(mat instanceof THREE.MeshStandardMaterial)) continue;

            if (activeTool === 'pickaxe' && pickCfg) {
              if (obj.name.startsWith('PickaxeBlade')) {
                mat.color.set(pickCfg.headColor);
                mat.metalness = pickCfg.metalness;
                mat.roughness = pickCfg.roughness;
                mat.emissive.set(pickCfg.emissive);
                mat.emissiveIntensity = pickCfg.emissiveIntensity;
                mat.toneMapped = pickCfg.emissiveIntensity <= 1.0;
                obj.scale.setScalar(pickCfg.headScale);
                obj.position.y = 0.21 * (1 - pickCfg.headScale);
              } else if (obj.name.startsWith('PickaxeCollar')) {
                mat.color.set(pickCfg.collarColor);
                mat.metalness = 0.84;
                mat.roughness = 0.28;
              } else if (obj.name.startsWith('PickaxeGuard')) {
                obj.visible = pickCfg.hasGuard;
                mat.color.set(pickCfg.collarColor);
                mat.metalness = 0.86;
                mat.roughness = 0.26;
              } else if (obj.name.startsWith('PickaxeHandle')) {
                mat.color.set(pickCfg.shaftColor);
              } else if (obj.name.startsWith('PickaxeGrip')) {
                mat.color.set(pickCfg.gripColor);
              } else if (obj.name.startsWith('PickaxeCore')) {
                if (pickCfg.hasCrystalTip) {
                  mat.color.set('#E0F2FE');
                  mat.emissive.set('#A855F7');
                  mat.emissiveIntensity = 1.65;
                  mat.toneMapped = false;
                } else if (pickaxeLevel === 4) {
                  mat.color.set('#BAE6FD');
                  mat.emissive.set('#0EA5E9');
                  mat.emissiveIntensity = 0.95;
                  mat.toneMapped = true;
                } else {
                  mat.color.set(pickCfg.collarColor);
                  mat.emissive.set('#000000');
                  mat.emissiveIntensity = 0;
                  mat.toneMapped = true;
                }
              }
            } else if (activeTool === 'radar') {
              if (obj.name.startsWith('RadarLed') || obj.name.startsWith('RadarEmitter')) {
                mat.toneMapped = false;
                radarLedMats.push(mat);
              }
            } else if (activeTool === 'bomb') {
              const bodyColor = isSeismic ? '#0369A1' : '#B91C1C';
              const glowColor = isSeismic ? '#38BDF8' : '#FB7185';
              if (obj.name.startsWith('BombCasing')) {
                mat.color.set(bodyColor);
              } else if (obj.name.startsWith('BombRing') || obj.name.startsWith('BombLed')) {
                mat.color.set(glowColor);
                mat.emissive.set(glowColor);
                mat.emissiveIntensity = 1.55;
                mat.toneMapped = false;
              }
            }
          }
        });
        rightCacheRef.current = { signature: sig, meshCount, radarLedMats };
      }
    }

    // Update Radar LED intensity & color dynamically (both procedural fallback & loaded GLB)
    if (activeTool === 'radar') {
      const pulseDecay = Math.max(0, 1 - anim.radarPulseAge / 2.2);
      const prox = anim.radarProximity;
      const blink = 0.65 + 0.35 * Math.sin(state.clock.elapsedTime * (4 + prox * 16));
      const ledHex = prox > 0.7 ? '#FACC15' : prox > 0.25 ? '#38BDF8' : '#34D399';
      const intensity = 0.45 + (pulseDecay * 1.4 + prox * 0.9) * blink;

      const ledMat = radarLedMatRef.current;
      if (ledMat) {
        ledMat.color.set(ledHex);
        ledMat.emissive.set(ledHex);
        ledMat.emissiveIntensity = intensity;
      }
      for (const glbLed of rightCacheRef.current.radarLedMats) {
        glbLed.color.set(ledHex);
        glbLed.emissive.set(ledHex);
        glbLed.emissiveIntensity = intensity;
      }
    }

    // Off-hand Flashlight raise/lower animation + level accent tint + battery-aware emissive lens
    const flPivot = flashlightPivotRef.current;
    if (flPivot) {
      const targetRaise = flashlightOn ? 1 : 0;
      flashlightRaiseRef.current += (targetRaise - flashlightRaiseRef.current) * Math.min(1, dt * 10);
      const raise = flashlightRaiseRef.current;
      const dropY = (1 - raise) * 0.22;
      flPivot.visible = raise > 0.02;
      flPivot.position.set(
        FLASHLIGHT_BASE_POS[0] - bobX * 0.75,
        FLASHLIGHT_BASE_POS[1] - bobY * 0.85 - dropY,
        FLASHLIGHT_BASE_POS[2] + (1 - raise) * 0.08,
      );
      flPivot.rotation.set(0.04 - (1 - raise) * 0.45, 0.16, -0.06);
    }

    const flGroup = flashlightGroupRef.current;
    if (flGroup) {
      const flMeshCount = countChildMeshes(flGroup);
      const flSig = `fl:${flashlightLevel}`;
      if (flSig !== flashlightCacheRef.current.signature || flMeshCount !== flashlightCacheRef.current.meshCount) {
        const lensMats: THREE.MeshStandardMaterial[] = [];
        const trimHex = FLASHLIGHT_TRIM_COLORS[flashlightLevel - 1] ?? '#D4A359';
        flGroup.traverse((obj) => {
          if (!(obj instanceof THREE.Mesh)) return;
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const mat of mats) {
            if (!(mat instanceof THREE.MeshStandardMaterial)) continue;
            if (obj.name.startsWith('FlashlightTrim') || obj.name.startsWith('FlashlightSwitch')) {
              mat.color.set(trimHex);
            } else if (obj.name.startsWith('FlashlightLens')) {
              mat.toneMapped = false;
              lensMats.push(mat);
            }
          }
        });
        flashlightCacheRef.current = { signature: flSig, meshCount: flMeshCount, lensMats };
      }
    }

    let lensIntensity = 0;
    if (flashlightOn) {
      if (flashlightBattery <= 0) {
        lensIntensity = 0.25;
      } else {
        const baseGlow = 1.2 + (flashlightLevel - 1) * 0.3;
        const lowFlicker =
          flashlightBattery < FLASHLIGHT_LOW_BATTERY_THRESHOLD
            ? 0.55 + 0.45 * Math.sin(state.clock.elapsedTime * 23)
            : 1.0;
        lensIntensity = baseGlow * lowFlicker;
      }
    }
    const flFallbackLens = flashlightLensMatRef.current;
    if (flFallbackLens) {
      flFallbackLens.emissiveIntensity = lensIntensity;
    }
    for (const glbLens of flashlightCacheRef.current.lensMats) {
      glbLens.emissiveIntensity = lensIntensity;
    }
  });

  const assetKey = activeTool;
  const poseRot = TOOL_POSE_ROTATION[activeTool];

  let fallbackMesh: React.JSX.Element;
  switch (activeTool) {
    case 'pickaxe':
      fallbackMesh = <ProceduralPickaxe level={pickaxeLevel} />;
      break;
    case 'trowel_brush':
      fallbackMesh = <ProceduralTrowelBrush />;
      break;
    case 'radar':
      fallbackMesh = <ProceduralRadar ledMatRef={radarLedMatRef} />;
      break;
    case 'spray_paint':
      fallbackMesh = <ProceduralSprayCan colorHex={activeSprayHex} />;
      break;
    case 'bomb':
      fallbackMesh = (
        <group position={[0, 0.09 / 0.78, 0]} scale={1 / 0.78}>
          <ProceduralBomb variant={bombVariant} />
        </group>
      );
      break;
    case 'illuminator':
      fallbackMesh = <ProceduralIlluminator />;
      break;
    case 'ladder':
      fallbackMesh = <ProceduralLadderBundle />;
      break;
  }

  return (
    <>
      {/* Right-hand Active Tool */}
      <group ref={pivotRef} position={[BASE_POS[0], BASE_POS[1], BASE_POS[2]]}>
        <group ref={rightToolGroupRef} rotation={poseRot}>
          <GlbWithFallback
            category="tools"
            assetKey={assetKey}
            position={activeTool === 'bomb' ? [0, -0.09, 0] : undefined}
            scale={activeTool === 'bomb' ? 0.78 : undefined}
            fallback={fallbackMesh}
          />
        </group>
      </group>

      {/* Left-hand Archaeological Flashlight (ZERO PointLight/SpotLight; emissive lens only) */}
      <group
        ref={flashlightPivotRef}
        position={[FLASHLIGHT_BASE_POS[0], FLASHLIGHT_BASE_POS[1], FLASHLIGHT_BASE_POS[2]]}
      >
        <group ref={flashlightGroupRef}>
          <GlbWithFallback
            category="tools"
            assetKey="flashlight"
            fallback={<ProceduralFlashlight lensMatRef={flashlightLensMatRef} level={flashlightLevel} />}
          />
        </group>
      </group>
    </>
  );
}

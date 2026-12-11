/**
 * T3.2 — Procedural First-Person Held Tool Viewmodels wrapped in `GlbWithFallback`.
 * Guardrails:
 * - Zero React re-renders during 60 Hz swing/walk/LED animations (all motion runs via `animRef` in `useFrame`).
 * - Pickaxe visually upgrades across Lv.1–Lv.5; Lv.5 Diamond head emits Selective Bloom (`toneMapped={false}`).
 * - Handheld Cave Illuminator uses emissive core ONLY (zero `PointLight`).
 */

import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getPickaxeTier, SPRAY_COLORS } from '../data/equipment';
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
    <group rotation={[0.16, -0.22, 0.08]}>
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

function ProceduralTrowelBrush(): React.JSX.Element {
  return (
    <group rotation={[0.25, -0.25, 0.15]}>
      {/* Archaeological pointed steel trowel (slightly left/forward) */}
      <group position={[-0.07, 0.02, -0.04]} rotation={[0.1, 0.18, 0.12]}>
        <mesh position={[0, -0.08, 0]}>
          <cylinderGeometry args={[0.014, 0.016, 0.15, 8]} />
          <meshStandardMaterial color="#854D0E" roughness={0.75} />
        </mesh>
        <mesh position={[0, 0.02, -0.02]} rotation={[0.25, 0, 0]}>
          <boxGeometry args={[0.01, 0.06, 0.01]} />
          <meshStandardMaterial color="#94A3B8" metalness={0.8} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.09, -0.06]} rotation={[-Math.PI / 2 + 0.25, 0, 0]}>
          <coneGeometry args={[0.048, 0.15, 3]} />
          <meshStandardMaterial color="#E2E8F0" metalness={0.85} roughness={0.24} />
        </mesh>
      </group>

      {/* Soft conservation brush (right side) */}
      <group position={[0.06, -0.01, 0.02]} rotation={[0.2, -0.15, -0.12]}>
        <mesh position={[0, -0.09, 0]}>
          <cylinderGeometry args={[0.012, 0.015, 0.18, 8]} />
          <meshStandardMaterial color="#B45309" roughness={0.72} />
        </mesh>
        {/* Brass ferrule */}
        <mesh position={[0, 0.02, 0]}>
          <boxGeometry args={[0.052, 0.035, 0.022]} />
          <meshStandardMaterial color="#F59E0B" metalness={0.85} roughness={0.28} />
        </mesh>
        {/* Bristles */}
        <mesh position={[0, 0.07, 0]}>
          <boxGeometry args={[0.056, 0.075, 0.02]} />
          <meshStandardMaterial color="#FDE68A" roughness={0.95} />
        </mesh>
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
    <group rotation={[0.15, -0.18, 0.05]}>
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
    <group rotation={[0.2, -0.2, 0.08]}>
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

export function HeldToolModels({
  activeTool,
  pickaxeLevel,
  bombVariant,
  sprayColorIndex,
  animRef,
}: HeldToolModelsProps): React.JSX.Element {
  const pivotRef = useRef<THREE.Group | null>(null);
  const radarLedMatRef = useRef<THREE.MeshStandardMaterial | null>(null);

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

    // Update Radar LED intensity & color dynamically
    const ledMat = radarLedMatRef.current;
    if (ledMat && activeTool === 'radar') {
      const pulseDecay = Math.max(0, 1 - anim.radarPulseAge / 2.2);
      const prox = anim.radarProximity;
      const blink = 0.65 + 0.35 * Math.sin(state.clock.elapsedTime * (4 + prox * 16));
      if (prox > 0.7) {
        ledMat.color.set('#FACC15');
        ledMat.emissive.set('#FACC15');
      } else if (prox > 0.25) {
        ledMat.color.set('#38BDF8');
        ledMat.emissive.set('#38BDF8');
      } else {
        ledMat.color.set('#34D399');
        ledMat.emissive.set('#34D399');
      }
      ledMat.emissiveIntensity = 0.45 + (pulseDecay * 1.4 + prox * 0.9) * blink;
    }
  });

  const assetKey =
    activeTool === 'pickaxe'
      ? `pickaxe_lv${pickaxeLevel}`
      : activeTool === 'bomb'
        ? bombVariant
        : activeTool;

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
      fallbackMesh = <ProceduralBomb variant={bombVariant} />;
      break;
    case 'illuminator':
      fallbackMesh = <ProceduralIlluminator />;
      break;
    case 'ladder':
      fallbackMesh = <ProceduralLadderBundle />;
      break;
  }

  return (
    <group ref={pivotRef} position={[BASE_POS[0], BASE_POS[1], BASE_POS[2]]}>
      <GlbWithFallback category="tools" assetKey={assetKey} fallback={fallbackMesh} />
    </group>
  );
}

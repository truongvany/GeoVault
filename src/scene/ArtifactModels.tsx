/**
 * T4.1 — 24 Procedural 3D Vietnamese Historical Artifact Models + Hybrid GLB Fallback.
 * Normalized to fit within `[-0.28..0.28]` X/Z and `[0..0.56]` Y with origin at bottom center `(0,0,0)`
 * matching BlenderMCP export conventions (`SKILL.md §1.3`).
 */

import React, { useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Environment, Lightformer, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import type { ArtifactRarity, QualityGrade } from '../types/game';
import { GlbWithFallback } from './GlbWithFallback';
import {
  getCeladonLotusTexture,
  getChampaReliefTexture,
  getChuDauPorcelainTexture,
  getDongSonBandTexture,
  getDongSonDrumBodyBumpTexture,
  getDongSonDrumBodyTexture,
  getDongSonDrumBumpTexture,
  getDongSonDrumTopTexture,
  getGoSanhGlazeTexture,
  getImperialScrollTexture,
  getNgocLuDrumTexture,
  getThaiBinhCoinTexture,
} from './artifactTextures';

// ---------------------------------------------------------------------------
// 1. Chapter 1: Đông Sơn (8 Procedural Artifacts)
// ---------------------------------------------------------------------------

function DongSonBronzeDrum() {
  const topTex = useMemo(() => getDongSonDrumTopTexture(), []);
  const topBumpTex = useMemo(() => getDongSonDrumBumpTexture(), []);
  const bodyTex = useMemo(() => getDongSonDrumBodyTexture(), []);
  const bodyBumpTex = useMemo(() => getDongSonDrumBodyBumpTexture(), []);

  // Authentic Heger I 3-part profile: flared foot (chân) -> cylindrical waist (lưng)
  // -> bulbous curved shoulder (tang) -> gently overhanging tympanum rim (mặt trống).
  const lathePts = useMemo(
    () => [
      new THREE.Vector2(0.0, 0.06),
      new THREE.Vector2(0.185, 0.06),
      new THREE.Vector2(0.195, 0.0),
      new THREE.Vector2(0.214, 0.0),
      new THREE.Vector2(0.205, 0.032),
      new THREE.Vector2(0.186, 0.078),
      new THREE.Vector2(0.166, 0.122),
      new THREE.Vector2(0.156, 0.155),
      new THREE.Vector2(0.153, 0.21),
      new THREE.Vector2(0.158, 0.262),
      new THREE.Vector2(0.178, 0.296),
      new THREE.Vector2(0.212, 0.335),
      new THREE.Vector2(0.236, 0.376),
      new THREE.Vector2(0.242, 0.404),
      new THREE.Vector2(0.236, 0.418),
      new THREE.Vector2(0.258, 0.424),
      new THREE.Vector2(0.261, 0.436),
      new THREE.Vector2(0.255, 0.44),
      new THREE.Vector2(0.0, 0.44),
    ],
    [],
  );

  return (
    <group>
      {/* Main Heger I cast-bronze drum body (solid recessed underside + DoubleSide for full 360°/bottom inspection) */}
      <mesh>
        <latheGeometry args={[lathePts, 48]} />
        <meshStandardMaterial
          map={bodyTex}
          bumpMap={bodyBumpTex}
          bumpScale={0.022}
          color="#C89B4B"
          metalness={0.86}
          roughness={0.34}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Crisp 1024×1024 Ngọc Lũ Tympanum disc with 14-ray sun, ceremonial frieze & 18 Lạc Birds */}
      <mesh position={[0, 0.4415, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.254, 48]} />
        <meshStandardMaterial
          map={topTex}
          bumpMap={topBumpTex}
          bumpScale={0.032}
          metalness={0.86}
          roughness={0.34}
        />
      </mesh>

      {/* Decorative raised bronze relief ribs along rim, shoulder-waist & waist-foot */}
      {[
        { y: 0.431, r: 0.26, tube: 0.0055 },
        { y: 0.285, r: 0.174, tube: 0.005 },
        { y: 0.145, r: 0.16, tube: 0.005 },
        { y: 0.012, r: 0.212, tube: 0.005 },
      ].map((rib, idx) => (
        <mesh key={idx} position={[0, rib.y, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[rib.r, rib.tube, 10, 48]} />
          <meshStandardMaterial color="#B58A40" metalness={0.88} roughness={0.3} />
        </mesh>
      ))}

      {/* 4 Symmetrical braided double handles (quai kép) mounted across shoulder & upper waist */}
      {[0, Math.PI / 2, Math.PI, (Math.PI * 3) / 2].map((angle, idx) => (
        <group key={idx} rotation={[0, angle, 0]}>
          {[-0.018, 0.018].map((zOff, strandIdx) => (
            <group key={strandIdx} position={[0.194, 0.305, zOff]} rotation={[0, 0, -0.22]}>
              {/* Braided twin rope loop */}
              <mesh rotation={[0, 0, -Math.PI / 2]}>
                <torusGeometry args={[0.044, 0.0085, 10, 20, Math.PI]} />
                <meshStandardMaterial color="#9E7432" metalness={0.86} roughness={0.34} />
              </mesh>
              <mesh position={[0.004, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
                <torusGeometry args={[0.044, 0.0045, 8, 20, Math.PI]} />
                <meshStandardMaterial color="#355B4E" metalness={0.76} roughness={0.42} />
              </mesh>
            </group>
          ))}
          {/* Upper & lower cast-bronze handle anchor lugs */}
          <mesh position={[0.212, 0.348, 0]}>
            <boxGeometry args={[0.022, 0.014, 0.056]} />
            <meshStandardMaterial color="#8B6529" metalness={0.86} roughness={0.36} />
          </mesh>
          <mesh position={[0.168, 0.262, 0]}>
            <boxGeometry args={[0.022, 0.014, 0.056]} />
            <meshStandardMaterial color="#8B6529" metalness={0.86} roughness={0.36} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function DongSonDagger() {
  return (
    <group>
      {/* Low wooden display cradle */}
      <mesh position={[0, 0.03, 0]}>
        <boxGeometry args={[0.38, 0.06, 0.12]} />
        <meshStandardMaterial color="#451A03" roughness={0.85} />
      </mesh>
      {/* Tilted ceremonial bronze dagger */}
      <group position={[0, 0.26, 0]} rotation={[0, 0, -0.35]}>
        {/* Leaf blade */}
        <mesh position={[0, 0.12, 0]} scale={[1, 1, 0.24]}>
          <coneGeometry args={[0.055, 0.28, 4]} />
          <meshStandardMaterial color="#B5934D" metalness={0.84} roughness={0.26} />
        </mesh>
        {/* Crossguard */}
        <mesh position={[0, -0.02, 0]}>
          <boxGeometry args={[0.13, 0.028, 0.036]} />
          <meshStandardMaterial color="#4A6B5C" metalness={0.78} roughness={0.38} />
        </mesh>
        {/* Standing noble figurine hilt */}
        <mesh position={[0, -0.1, 0]}>
          <cylinderGeometry args={[0.024, 0.032, 0.14, 10]} />
          <meshStandardMaterial color="#8C6F3B" metalness={0.82} roughness={0.32} />
        </mesh>
        {/* Headdress & head */}
        <mesh position={[0, -0.19, 0]}>
          <sphereGeometry args={[0.03, 12, 10]} />
          <meshStandardMaterial color="#9F7E44" metalness={0.82} roughness={0.3} />
        </mesh>
        <mesh position={[0, -0.225, 0]} rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[0.042, 0.045, 4]} />
          <meshStandardMaterial color="#6D562E" metalness={0.8} roughness={0.35} />
        </mesh>
      </group>
    </group>
  );
}

function DongSonBronzeJar() {
  const bandTex = useMemo(() => getDongSonBandTexture(), []);
  const pts = useMemo(
    () => [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.14, 0.0),
      new THREE.Vector2(0.175, 0.16),
      new THREE.Vector2(0.19, 0.34),
      new THREE.Vector2(0.18, 0.38),
      new THREE.Vector2(0.195, 0.4),
      new THREE.Vector2(0.12, 0.47),
      new THREE.Vector2(0.0, 0.49),
    ],
    [],
  );

  return (
    <group>
      <mesh>
        <latheGeometry args={[pts, 20]} />
        <meshStandardMaterial map={bandTex} color="#8E723C" metalness={0.78} roughness={0.35} />
      </mesh>
      {/* Top finial figurine */}
      <mesh position={[0, 0.515, 0]}>
        <cylinderGeometry args={[0.022, 0.035, 0.05, 8]} />
        <meshStandardMaterial color="#4A6B5C" metalness={0.75} roughness={0.4} />
      </mesh>
      {/* Twin side handles */}
      {[-0.19, 0.19].map((x, i) => (
        <mesh key={i} position={[x, 0.29, 0]} rotation={[0, 0, i === 0 ? Math.PI / 2 : -Math.PI / 2]}>
          <torusGeometry args={[0.036, 0.01, 8, 14, Math.PI]} />
          <meshStandardMaterial color="#7C6335" metalness={0.8} roughness={0.35} />
        </mesh>
      ))}
    </group>
  );
}

function DongSonPlowshare() {
  const shape = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(0, -0.2);
    s.quadraticCurveTo(0.22, -0.05, 0.18, 0.14);
    s.lineTo(0.07, 0.18);
    s.lineTo(0, 0.12);
    s.lineTo(-0.07, 0.18);
    s.lineTo(-0.18, 0.14);
    s.quadraticCurveTo(-0.22, -0.05, 0, -0.2);
    return s;
  }, []);

  return (
    <group>
      <mesh position={[0, 0.025, 0]}>
        <boxGeometry args={[0.26, 0.05, 0.14]} />
        <meshStandardMaterial color="#3F2212" roughness={0.85} />
      </mesh>
      <group position={[0, 0.27, 0]} rotation={[-0.22, 0, 0]}>
        <mesh position={[0, 0, -0.015]}>
          <extrudeGeometry args={[shape, { depth: 0.03, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008 }]} />
          <meshStandardMaterial color="#7C6843" metalness={0.76} roughness={0.4} />
        </mesh>
        {/* Socket & Y-ridge */}
        <mesh position={[0, 0.15, 0.015]}>
          <cylinderGeometry args={[0.042, 0.034, 0.12, 10]} />
          <meshStandardMaterial color="#4A6B5C" metalness={0.72} roughness={0.44} />
        </mesh>
      </group>
    </group>
  );
}

function DongSonBattleAxe() {
  const shape = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-0.06, 0.18);
    s.lineTo(0.07, 0.18);
    s.lineTo(0.08, 0.02);
    s.quadraticCurveTo(0.22, -0.08, 0.19, -0.2);
    s.quadraticCurveTo(0.02, -0.22, -0.14, -0.12);
    s.quadraticCurveTo(-0.08, 0.0, -0.06, 0.18);
    return s;
  }, []);

  return (
    <group>
      <mesh position={[0, 0.025, 0]}>
        <boxGeometry args={[0.24, 0.05, 0.12]} />
        <meshStandardMaterial color="#3F2212" roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.27, -0.016]}>
        <extrudeGeometry args={[shape, { depth: 0.032, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008 }]} />
        <meshStandardMaterial color="#8F7340" metalness={0.82} roughness={0.32} />
      </mesh>
      {/* Haft socket collar */}
      <mesh position={[0.01, 0.45, 0]}>
        <cylinderGeometry args={[0.055, 0.048, 0.06, 12]} />
        <meshStandardMaterial color="#4A6B5C" metalness={0.75} roughness={0.42} />
      </mesh>
    </group>
  );
}

function DongSonBronzeMirror() {
  const rearTex = useMemo(() => getNgocLuDrumTexture(), []);
  return (
    <group>
      {/* Brass easel */}
      <mesh position={[0, 0.03, 0]}>
        <boxGeometry args={[0.26, 0.05, 0.16]} />
        <meshStandardMaterial color="#451A03" roughness={0.82} />
      </mesh>
      <group position={[0, 0.28, 0]} rotation={[-0.18, 0, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.21, 0.21, 0.024, 28]} />
          <meshStandardMaterial color="#D6C49C" metalness={0.92} roughness={0.14} />
        </mesh>
        {/* Ornate rear disc */}
        <mesh position={[0, 0, -0.013]} rotation={[0, Math.PI, 0]}>
          <circleGeometry args={[0.205, 24]} />
          <meshStandardMaterial map={rearTex} metalness={0.8} roughness={0.3} />
        </mesh>
        {/* Central cord boss */}
        <mesh position={[0, 0, -0.024]}>
          <sphereGeometry args={[0.026, 10, 10]} />
          <meshStandardMaterial color="#A88948" metalness={0.85} roughness={0.28} />
        </mesh>
      </group>
    </group>
  );
}

function DongSonEarring() {
  return (
    <group>
      <mesh position={[0, 0.025, 0]}>
        <cylinderGeometry args={[0.14, 0.16, 0.05, 16]} />
        <meshStandardMaterial color="#292524" roughness={0.8} />
      </mesh>
      {/* Translucent nephrite jade split ring */}
      <group position={[0, 0.27, 0]}>
        <mesh rotation={[0, 0, 0.4]}>
          <torusGeometry args={[0.15, 0.034, 12, 24, Math.PI * 1.72]} />
          <meshStandardMaterial color="#34D399" roughness={0.22} metalness={0.08} />
        </mesh>
        {/* Twin mirrored horned animal heads */}
        {[-0.14, 0.14].map((x, idx) => (
          <group key={idx} position={[x, -0.06, 0]} rotation={[0, 0, idx === 0 ? -0.4 : 0.4]}>
            <mesh>
              <boxGeometry args={[0.09, 0.07, 0.055]} />
              <meshStandardMaterial color="#10B981" roughness={0.2} metalness={0.1} />
            </mesh>
            <mesh position={[0, 0.055, 0]}>
              <coneGeometry args={[0.02, 0.06, 6]} />
              <meshStandardMaterial color="#6EE7B7" roughness={0.22} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
}

function DongSonArrowheads() {
  return (
    <group>
      <mesh position={[0, 0.03, 0]}>
        <boxGeometry args={[0.36, 0.06, 0.14]} />
        <meshStandardMaterial color="#3F2212" roughness={0.85} />
      </mesh>
      {[-0.36, 0, 0.36].map((rot, i) => (
        <group key={i} position={[(i - 1) * 0.1, 0.24, 0]} rotation={[0, 0, -rot]}>
          <mesh position={[0, 0.1, 0]}>
            <coneGeometry args={[0.038, 0.19, 3]} />
            <meshStandardMaterial color="#A38343" metalness={0.84} roughness={0.28} />
          </mesh>
          <mesh position={[0, -0.06, 0]}>
            <cylinderGeometry args={[0.011, 0.011, 0.16, 8]} />
            <meshStandardMaterial color="#526B5D" metalness={0.72} roughness={0.42} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

// ---------------------------------------------------------------------------
// 2. Chapter 2: Chăm Pa (8 Procedural Artifacts)
// ---------------------------------------------------------------------------

function ChampaApsara() {
  return (
    <group>
      {/* Sandstone lotus plinth */}
      <mesh position={[0, 0.04, 0]}>
        <cylinderGeometry args={[0.17, 0.2, 0.08, 12]} />
        <meshStandardMaterial color="#C8A27A" roughness={0.82} />
      </mesh>
      {/* Sinuous dancer lower draped sampot */}
      <mesh position={[0.015, 0.17, 0]} rotation={[0, 0, 0.08]}>
        <cylinderGeometry args={[0.055, 0.11, 0.2, 10]} />
        <meshStandardMaterial color="#D6B28D" roughness={0.76} />
      </mesh>
      {/* Torso */}
      <mesh position={[-0.015, 0.31, 0]} rotation={[0, 0, -0.1]}>
        <cylinderGeometry args={[0.062, 0.044, 0.13, 10]} />
        <meshStandardMaterial color="#DCBA96" roughness={0.72} />
      </mesh>
      {/* Poised raised arms */}
      <mesh position={[-0.1, 0.36, 0]} rotation={[0, 0, 0.75]}>
        <cylinderGeometry args={[0.018, 0.022, 0.15, 8]} />
        <meshStandardMaterial color="#DCBA96" roughness={0.74} />
      </mesh>
      <mesh position={[0.095, 0.33, 0.02]} rotation={[0, 0, -0.95]}>
        <cylinderGeometry args={[0.018, 0.022, 0.14, 8]} />
        <meshStandardMaterial color="#DCBA96" roughness={0.74} />
      </mesh>
      {/* Head + tiered gilded Mukuta crown */}
      <mesh position={[-0.015, 0.415, 0]}>
        <sphereGeometry args={[0.045, 12, 12]} />
        <meshStandardMaterial color="#E2C3A1" roughness={0.7} />
      </mesh>
      <mesh position={[-0.015, 0.49, 0]}>
        <coneGeometry args={[0.045, 0.12, 8]} />
        <meshStandardMaterial color="#F59E0B" metalness={0.85} roughness={0.28} />
      </mesh>
    </group>
  );
}

function ChampaGoldenCrown() {
  const pts = useMemo(
    () => [
      new THREE.Vector2(0.0, 0.02),
      new THREE.Vector2(0.165, 0.02),
      new THREE.Vector2(0.18, 0.0),
      new THREE.Vector2(0.19, 0.07),
      new THREE.Vector2(0.15, 0.16),
      new THREE.Vector2(0.12, 0.25),
      new THREE.Vector2(0.08, 0.34),
      new THREE.Vector2(0.03, 0.45),
      new THREE.Vector2(0.0, 0.48),
    ],
    [],
  );

  return (
    <group>
      <mesh>
        <latheGeometry args={[pts, 20]} />
        <meshStandardMaterial color="#FACC15" metalness={0.94} roughness={0.2} side={THREE.DoubleSide} />
      </mesh>
      {/* 8 gold leaf petals around base */}
      {Array.from({ length: 8 }).map((_, i) => {
        const a = (i * Math.PI * 2) / 8;
        return (
          <mesh
            key={i}
            position={[Math.cos(a) * 0.185, 0.11, Math.sin(a) * 0.185]}
            rotation={[0, -a, 0.18]}
          >
            <coneGeometry args={[0.04, 0.12, 4]} />
            <meshStandardMaterial color="#FDE047" metalness={0.92} roughness={0.18} />
          </mesh>
        );
      })}
      {/* Glowing crimson ruby apex */}
      <mesh position={[0, 0.505, 0]}>
        <octahedronGeometry args={[0.036, 0]} />
        <meshStandardMaterial
          color="#E11D48"
          emissive="#F43F5E"
          emissiveIntensity={0.8}
          roughness={0.15}
        />
      </mesh>
    </group>
  );
}

function ChampaTraKieuAltar() {
  const reliefTex = useMemo(() => getChampaReliefTexture(), []);
  return (
    <group>
      <mesh position={[0, 0.05, 0]}>
        <boxGeometry args={[0.42, 0.1, 0.42]} />
        <meshStandardMaterial color="#B58D64" roughness={0.84} />
      </mesh>
      <mesh position={[0, 0.21, 0]}>
        <boxGeometry args={[0.34, 0.22, 0.34]} />
        <meshStandardMaterial map={reliefTex} roughness={0.78} />
      </mesh>
      <mesh position={[0, 0.35, 0]}>
        <boxGeometry args={[0.4, 0.07, 0.4]} />
        <meshStandardMaterial color="#C8A27A" roughness={0.82} />
      </mesh>
      <mesh position={[0, 0.42, 0]}>
        <cylinderGeometry args={[0.13, 0.17, 0.07, 16]} />
        <meshStandardMaterial color="#D6B28D" roughness={0.76} />
      </mesh>
    </group>
  );
}

function ChampaGarudaRelief() {
  const reliefTex = useMemo(() => getChampaReliefTexture(), []);
  return (
    <group>
      {/* Arched terracotta stele */}
      <mesh position={[0, 0.24, -0.04]}>
        <boxGeometry args={[0.34, 0.46, 0.07]} />
        <meshStandardMaterial map={reliefTex} color="#B46945" roughness={0.82} />
      </mesh>
      {/* Spread wings */}
      {[-0.14, 0.14].map((x, i) => (
        <mesh key={i} position={[x, 0.29, 0.01]} rotation={[0, 0, i === 0 ? 0.35 : -0.35]}>
          <boxGeometry args={[0.18, 0.11, 0.04]} />
          <meshStandardMaterial color="#D98A5C" roughness={0.74} />
        </mesh>
      ))}
      {/* Body & hooked beak */}
      <mesh position={[0, 0.23, 0.03]}>
        <cylinderGeometry args={[0.065, 0.08, 0.22, 8]} />
        <meshStandardMaterial color="#C6774C" roughness={0.76} />
      </mesh>
      <mesh position={[0, 0.37, 0.04]}>
        <sphereGeometry args={[0.055, 10, 10]} />
        <meshStandardMaterial color="#D98A5C" roughness={0.72} />
      </mesh>
      <mesh position={[0, 0.36, 0.1]} rotation={[Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.025, 0.07, 4]} />
        <meshStandardMaterial color="#F59E0B" metalness={0.7} roughness={0.35} />
      </mesh>
    </group>
  );
}

function ChampaLingaYoni() {
  return (
    <group>
      {/* Basalt square Yoni base */}
      <mesh position={[0, 0.07, 0]}>
        <boxGeometry args={[0.34, 0.14, 0.34]} />
        <meshStandardMaterial color="#44403C" roughness={0.78} />
      </mesh>
      {/* Projecting spout */}
      <mesh position={[0, 0.1, 0.21]}>
        <boxGeometry args={[0.1, 0.06, 0.14]} />
        <meshStandardMaterial color="#57534E" roughness={0.76} />
      </mesh>
      {/* Tripartite Linga (square -> octagonal -> domed cylinder) */}
      <mesh position={[0, 0.19, 0]}>
        <boxGeometry args={[0.13, 0.1, 0.13]} />
        <meshStandardMaterial color="#57534E" roughness={0.74} />
      </mesh>
      <mesh position={[0, 0.29, 0]}>
        <cylinderGeometry args={[0.068, 0.072, 0.12, 8]} />
        <meshStandardMaterial color="#67625D" roughness={0.68} />
      </mesh>
      <mesh position={[0, 0.4, 0]}>
        <cylinderGeometry args={[0.062, 0.066, 0.12, 16]} />
        <meshStandardMaterial color="#78716C" roughness={0.55} />
      </mesh>
      <mesh position={[0, 0.46, 0]}>
        <sphereGeometry args={[0.062, 16, 10]} />
        <meshStandardMaterial color="#78716C" roughness={0.5} />
      </mesh>
    </group>
  );
}

function ChampaKosaMask() {
  return (
    <group>
      <mesh position={[0, 0.025, 0]}>
        <cylinderGeometry args={[0.12, 0.14, 0.05, 16]} />
        <meshStandardMaterial color="#292524" roughness={0.82} />
      </mesh>
      {/* Hammered gold facial cylinder casing */}
      <mesh position={[0, 0.22, 0]}>
        <cylinderGeometry args={[0.1, 0.105, 0.32, 18, 1, false, -Math.PI * 0.65, Math.PI * 1.3]} />
        <meshStandardMaterial
          color="#F59E0B"
          metalness={0.92}
          roughness={0.22}
          side={THREE.DoubleSide}
        />
      </mesh>
      {/* Forehead third eye & crown */}
      <mesh position={[0, 0.29, 0.105]}>
        <octahedronGeometry args={[0.02, 0]} />
        <meshStandardMaterial color="#38BDF8" emissive="#0EA5E9" emissiveIntensity={0.6} />
      </mesh>
      <mesh position={[0, 0.44, 0]}>
        <coneGeometry args={[0.09, 0.16, 12]} />
        <meshStandardMaterial color="#FACC15" metalness={0.93} roughness={0.2} />
      </mesh>
    </group>
  );
}

function ChampaGoSanhVase() {
  const tex = useMemo(() => getGoSanhGlazeTexture(), []);
  const pts = useMemo(
    () => [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.11, 0.0),
      new THREE.Vector2(0.18, 0.16),
      new THREE.Vector2(0.2, 0.29),
      new THREE.Vector2(0.12, 0.39),
      new THREE.Vector2(0.075, 0.44),
      new THREE.Vector2(0.1, 0.49),
    ],
    [],
  );

  return (
    <group>
      <mesh>
        <latheGeometry args={[pts, 20]} />
        <meshStandardMaterial map={tex} roughness={0.34} metalness={0.1} side={THREE.DoubleSide} />
      </mesh>
      {[-0.14, 0.14].map((x, i) => (
        <mesh key={i} position={[x, 0.36, 0]} rotation={[0, 0, i === 0 ? 0.5 : -0.5]}>
          <torusGeometry args={[0.028, 0.009, 8, 12, Math.PI]} />
          <meshStandardMaterial color="#78350F" roughness={0.4} />
        </mesh>
      ))}
    </group>
  );
}

function ChampaGoldCoin() {
  return (
    <group>
      {/* Deep burgundy display cushion */}
      <mesh position={[0, 0.045, 0]}>
        <boxGeometry args={[0.34, 0.09, 0.24]} />
        <meshStandardMaterial color="#7F1D1D" roughness={0.85} />
      </mesh>
      {/* Trio of hammered gold trade coins */}
      {[
        [-0.09, 0.13, 0.02, 0.35],
        [0.0, 0.15, -0.02, 0.2],
        [0.09, 0.13, 0.03, -0.3],
      ].map(([x, y, z, rz], i) => (
        <mesh key={i} position={[x, y, z]} rotation={[Math.PI / 2 - 0.35, 0, rz]}>
          <cylinderGeometry args={[0.068, 0.068, 0.014, 20]} />
          <meshStandardMaterial color="#FACC15" metalness={0.94} roughness={0.18} />
        </mesh>
      ))}
    </group>
  );
}

// ---------------------------------------------------------------------------
// 3. Chapter 3: Hoàng Thành Cố Đô (8 Procedural Artifacts)
// ---------------------------------------------------------------------------

function ImperialGoldSeal() {
  const dragonCurve = useMemo(
    () =>
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.09, 0.16, 0.04),
        new THREE.Vector3(-0.05, 0.32, 0.08),
        new THREE.Vector3(0.0, 0.39, 0.0),
        new THREE.Vector3(0.07, 0.33, -0.06),
        new THREE.Vector3(0.09, 0.16, -0.02),
      ]),
    [],
  );

  return (
    <group>
      {/* Two-tiered solid gold square seal base */}
      <mesh position={[0, 0.045, 0]}>
        <boxGeometry args={[0.32, 0.09, 0.32]} />
        <meshStandardMaterial color="#FACC15" metalness={0.95} roughness={0.16} />
      </mesh>
      <mesh position={[0, 0.125, 0]}>
        <boxGeometry args={[0.26, 0.07, 0.26]} />
        <meshStandardMaterial color="#EAB308" metalness={0.95} roughness={0.18} />
      </mesh>
      {/* Coiled 5-claw dragon handle */}
      <mesh>
        <tubeGeometry args={[dragonCurve, 24, 0.034, 10, false]} />
        <meshStandardMaterial color="#FDE047" metalness={0.95} roughness={0.15} />
      </mesh>
      {/* Dragon head & pearl */}
      <mesh position={[0, 0.42, 0.04]}>
        <boxGeometry args={[0.075, 0.065, 0.095]} />
        <meshStandardMaterial color="#FACC15" metalness={0.95} roughness={0.16} />
      </mesh>
      <mesh position={[0, 0.46, 0.1]}>
        <sphereGeometry args={[0.022, 10, 10]} />
        <meshStandardMaterial color="#EF4444" emissive="#DC2626" emissiveIntensity={0.65} />
      </mesh>
    </group>
  );
}

function ImperialRoyalScroll() {
  const scrollTex = useMemo(() => getImperialScrollTexture(), []);
  return (
    <group>
      {/* Wooden lectern */}
      <mesh position={[0, 0.04, 0]}>
        <boxGeometry args={[0.42, 0.06, 0.22]} />
        <meshStandardMaterial color="#451A03" roughness={0.8} />
      </mesh>
      <group position={[0, 0.25, 0]} rotation={[-0.38, 0, 0]}>
        {/* Silk panel */}
        <mesh>
          <boxGeometry args={[0.4, 0.28, 0.014]} />
          <meshStandardMaterial map={scrollTex} roughness={0.48} />
        </mesh>
        {/* Twin lacquered rollers + jade end-caps */}
        {[-0.21, 0.21].map((x, i) => (
          <group key={i} position={[x, 0, 0.01]}>
            <mesh>
              <cylinderGeometry args={[0.024, 0.024, 0.34, 12]} />
              <meshStandardMaterial color="#7F1D1D" roughness={0.4} />
            </mesh>
            {[-0.18, 0.18].map((y, j) => (
              <mesh key={j} position={[0, y, 0]}>
                <cylinderGeometry args={[0.026, 0.026, 0.03, 12]} />
                <meshStandardMaterial color="#10B981" roughness={0.22} />
              </mesh>
            ))}
          </group>
        ))}
      </group>
    </group>
  );
}

function ImperialChuDauVase() {
  const tex = useMemo(() => getChuDauPorcelainTexture(), []);
  const pts = useMemo(
    () => [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.095, 0.0),
      new THREE.Vector2(0.115, 0.08),
      new THREE.Vector2(0.185, 0.22),
      new THREE.Vector2(0.165, 0.34),
      new THREE.Vector2(0.065, 0.43),
      new THREE.Vector2(0.085, 0.51),
      new THREE.Vector2(0.068, 0.51),
    ],
    [],
  );

  return (
    <group>
      <mesh>
        <latheGeometry args={[pts, 24]} />
        <meshStandardMaterial map={tex} roughness={0.16} metalness={0.05} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

function ImperialBodhiLeaf() {
  const shape = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(0, -0.2);
    s.bezierCurveTo(0.22, -0.14, 0.22, 0.08, 0, 0.24);
    s.bezierCurveTo(-0.22, 0.08, -0.22, -0.14, 0, -0.2);
    return s;
  }, []);

  return (
    <group>
      <mesh position={[0, 0.03, 0]}>
        <boxGeometry args={[0.26, 0.06, 0.14]} />
        <meshStandardMaterial color="#44403C" roughness={0.84} />
      </mesh>
      <mesh position={[0, 0.28, -0.02]}>
        <extrudeGeometry args={[shape, { depth: 0.04, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01 }]} />
        <meshStandardMaterial color="#B45309" roughness={0.62} />
      </mesh>
      {/* Sinuous Ly dragon relief */}
      <mesh position={[0, 0.26, 0.032]} rotation={[0, 0, 0.2]}>
        <torusKnotGeometry args={[0.075, 0.016, 36, 8, 2, 3]} />
        <meshStandardMaterial color="#F59E0B" metalness={0.55} roughness={0.35} />
      </mesh>
    </group>
  );
}

function ImperialCeremonialSword() {
  return (
    <group>
      {/* Crimson twin-fork sword stand */}
      <mesh position={[0, 0.025, 0]}>
        <boxGeometry args={[0.38, 0.05, 0.12]} />
        <meshStandardMaterial color="#7F1D1D" roughness={0.5} />
      </mesh>
      {[-0.12, 0.12].map((x, i) => (
        <mesh key={i} position={[x, 0.11, 0]}>
          <boxGeometry args={[0.03, 0.14, 0.04]} />
          <meshStandardMaterial color="#991B1B" roughness={0.5} />
        </mesh>
      ))}
      {/* Diagonal ceremonial sword */}
      <group position={[0, 0.23, 0]} rotation={[0, 0, -1.28]}>
        <mesh position={[0, 0.09, 0]} scale={[1, 1, 0.22]}>
          <coneGeometry args={[0.028, 0.34, 4]} />
          <meshStandardMaterial color="#E2E8F0" metalness={0.94} roughness={0.14} />
        </mesh>
        <mesh position={[0, -0.08, 0]}>
          <boxGeometry args={[0.11, 0.026, 0.032]} />
          <meshStandardMaterial color="#FACC15" metalness={0.92} roughness={0.2} />
        </mesh>
        <mesh position={[0, -0.15, 0]}>
          <cylinderGeometry args={[0.018, 0.02, 0.12, 10]} />
          <meshStandardMaterial color="#10B981" roughness={0.22} />
        </mesh>
        <mesh position={[0, -0.22, 0]}>
          <sphereGeometry args={[0.025, 10, 10]} />
          <meshStandardMaterial color="#FACC15" metalness={0.92} roughness={0.2} />
        </mesh>
      </group>
    </group>
  );
}

function ImperialJadePendant() {
  return (
    <group>
      {/* Wooden display frame */}
      <mesh position={[0, 0.025, 0]}>
        <boxGeometry args={[0.32, 0.05, 0.12]} />
        <meshStandardMaterial color="#451A03" roughness={0.8} />
      </mesh>
      {[-0.13, 0.13].map((x, i) => (
        <mesh key={i} position={[x, 0.26, 0]}>
          <cylinderGeometry args={[0.014, 0.016, 0.44, 8]} />
          <meshStandardMaterial color="#451A03" roughness={0.8} />
        </mesh>
      ))}
      <mesh position={[0, 0.47, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.016, 0.016, 0.34, 8]} />
        <meshStandardMaterial color="#451A03" roughness={0.8} />
      </mesh>
      {/* Translucent imperial emerald jade bi-disc */}
      <mesh position={[0, 0.28, 0]}>
        <torusGeometry args={[0.1, 0.038, 12, 28]} />
        <meshStandardMaterial color="#10B981" roughness={0.16} metalness={0.1} />
      </mesh>
      {/* Crimson silk tassel */}
      <mesh position={[0, 0.11, 0]}>
        <coneGeometry args={[0.024, 0.1, 8]} />
        <meshStandardMaterial color="#DC2626" roughness={0.75} />
      </mesh>
    </group>
  );
}

function ImperialCeladonPlate() {
  const tex = useMemo(() => getCeladonLotusTexture(), []);
  return (
    <group>
      <mesh position={[0, 0.025, 0]}>
        <boxGeometry args={[0.24, 0.05, 0.16]} />
        <meshStandardMaterial color="#3F2212" roughness={0.84} />
      </mesh>
      <group position={[0, 0.26, 0]} rotation={[Math.PI / 2 - 0.32, 0, 0]}>
        <mesh>
          <cylinderGeometry args={[0.21, 0.14, 0.04, 24]} />
          <meshStandardMaterial color="#059669" roughness={0.18} metalness={0.05} />
        </mesh>
        <mesh position={[0, 0.021, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.205, 24]} />
          <meshStandardMaterial map={tex} roughness={0.16} />
        </mesh>
      </group>
    </group>
  );
}

function ImperialBronzeCoin() {
  const tex = useMemo(() => getThaiBinhCoinTexture(), []);
  return (
    <group>
      <mesh position={[0, 0.025, 0]}>
        <boxGeometry args={[0.24, 0.05, 0.14]} />
        <meshStandardMaterial color="#3F2212" roughness={0.84} />
      </mesh>
      <group position={[0, 0.26, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.2, 0.2, 0.028, 28]} />
          <meshStandardMaterial color="#9C7A3C" metalness={0.84} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0, 0.015]}>
          <circleGeometry args={[0.195, 28]} />
          <meshStandardMaterial map={tex} metalness={0.82} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0, -0.015]} rotation={[0, Math.PI, 0]}>
          <circleGeometry args={[0.195, 28]} />
          <meshStandardMaterial map={tex} metalness={0.82} roughness={0.3} />
        </mesh>
      </group>
    </group>
  );
}

// ---------------------------------------------------------------------------
// 4. Unified Registry & Exported Components
// ---------------------------------------------------------------------------

function ProceduralArtifact({ meshKind }: { meshKind: string }): React.JSX.Element {
  switch (meshKind) {
    // Chapter 1: Đông Sơn
    case 'dong_son_bronze_drum':
    case 'dong_son_drum':
      return <DongSonBronzeDrum />;
    case 'dong_son_dagger':
      return <DongSonDagger />;
    case 'dong_son_bronze_jar':
      return <DongSonBronzeJar />;
    case 'dong_son_plowshare':
      return <DongSonPlowshare />;
    case 'dong_son_battle_axe':
      return <DongSonBattleAxe />;
    case 'dong_son_bronze_mirror':
      return <DongSonBronzeMirror />;
    case 'dong_son_earring':
      return <DongSonEarring />;
    case 'dong_son_arrowheads':
      return <DongSonArrowheads />;

    // Chapter 2: Chăm Pa
    case 'champa_apsara':
      return <ChampaApsara />;
    case 'champa_golden_crown':
      return <ChampaGoldenCrown />;
    case 'champa_tra_kieu_altar':
      return <ChampaTraKieuAltar />;
    case 'champa_garuda_relief':
      return <ChampaGarudaRelief />;
    case 'champa_linga_yoni':
      return <ChampaLingaYoni />;
    case 'champa_kosa_mask':
      return <ChampaKosaMask />;
    case 'champa_go_sanh_vase':
      return <ChampaGoSanhVase />;
    case 'champa_gold_coin':
      return <ChampaGoldCoin />;

    // Chapter 3: Hoàng Thành Cố Đô
    case 'imperial_gold_seal':
      return <ImperialGoldSeal />;
    case 'imperial_royal_scroll':
      return <ImperialRoyalScroll />;
    case 'imperial_chu_dau_vase':
      return <ImperialChuDauVase />;
    case 'imperial_bodhi_leaf':
      return <ImperialBodhiLeaf />;
    case 'imperial_ceremonial_sword':
      return <ImperialCeremonialSword />;
    case 'imperial_jade_pendant':
      return <ImperialJadePendant />;
    case 'imperial_celadon_plate':
      return <ImperialCeladonPlate />;
    case 'imperial_bronze_coin':
      return <ImperialBronzeCoin />;

    default:
      return (
        <mesh position={[0, 0.22, 0]}>
          <octahedronGeometry args={[0.18, 0]} />
          <meshStandardMaterial color="#F59E0B" metalness={0.8} roughness={0.25} />
        </mesh>
      );
  }
}

export interface ArtifactModelProps {
  meshKind: string;
  rarity?: ArtifactRarity;
  grade?: QualityGrade;
  autoRotate?: boolean;
  scale?: number;
}

export function ArtifactModel({
  meshKind,
  autoRotate = false,
  scale = 1,
}: ArtifactModelProps): React.JSX.Element {
  const groupRef = useRef<THREE.Group | null>(null);

  useFrame((_, delta) => {
    if (autoRotate && groupRef.current) {
      groupRef.current.rotation.y += Math.min(delta, 0.05) * 0.7;
    }
  });

  return (
    <group ref={groupRef} scale={scale}>
      <GlbWithFallback
        category="artifacts"
        assetKey={meshKind}
        fallback={<ProceduralArtifact meshKind={meshKind} />}
      />
    </group>
  );
}

export interface ArtifactPreviewCanvasProps {
  meshKind: string;
  grade?: QualityGrade;
  className?: string;
}

/**
 * Compact 360° interactive 3D preview card used in ChestUnboxModal, LandingPage & ArtifactInspectHud.
 * Studio-lit for authentic antique bronze & jade luster (0 PointLights).
 */
export function ArtifactPreviewCanvas({
  meshKind,
  grade,
  className = 'h-64 w-full rounded-xl bg-stone-950/90',
}: ArtifactPreviewCanvasProps): React.JSX.Element {
  return (
    <div
      className={className}
      style={{
        background:
          'radial-gradient(ellipse 75% 70% at 50% 42%, rgba(212,163,89,0.22) 0%, rgba(28,22,16,0.92) 62%, #0B0907 100%)',
      }}
    >
      <Canvas
        shadows={false}
        dpr={[1, 1.75]}
        camera={{ position: [0, 0.56, 1.28], fov: 36, near: 0.05, far: 20 }}
        gl={{
          antialias: true,
          alpha: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.35,
        }}
      >
        {/* Offline procedural studio HDRI reflections so bronze/gold PBR gleams crisply (0 network, 0 PointLights) */}
        <Environment resolution={128} frames={1}>
          <Lightformer
            form="ring"
            intensity={2.4}
            color="#FFF4D6"
            position={[0, 4, 2]}
            rotation={[Math.PI / 2.4, 0, 0]}
            scale={5}
          />
          <Lightformer
            form="rect"
            intensity={2.2}
            color="#FFE0A3"
            position={[3.5, 2, 3]}
            rotation={[0, -Math.PI / 4, 0]}
            scale={[4, 3, 1]}
          />
          <Lightformer
            form="rect"
            intensity={1.6}
            color="#99F6E4"
            position={[-3.5, 1.8, -2]}
            rotation={[0, Math.PI / 3, 0]}
            scale={[4, 3, 1]}
          />
          <Lightformer
            form="rect"
            intensity={1.1}
            color="#F59E0B"
            position={[0, -3, 2]}
            rotation={[-Math.PI / 2, 0, 0]}
            scale={[6, 6, 1]}
          />
        </Environment>

        {/* Bright balanced museum studio rig: warm key + soft front fill + cool jade rim */}
        <hemisphereLight args={['#FFFBEB', '#2A2118', 1.15]} />
        <ambientLight intensity={0.48} color="#FEF3C7" />
        <directionalLight position={[2.6, 4.8, 3.2]} intensity={2.8} color="#FFF3D6" />
        <directionalLight position={[-2.8, 2.6, 2.4]} intensity={1.45} color="#E0F2FE" />
        <directionalLight position={[-2.5, 2.4, -3.0]} intensity={1.5} color="#5EEAD4" />

        <group position={[0, -0.24, 0]}>
          <ArtifactModel meshKind={meshKind} grade={grade} autoRotate />
          {/* Reflective carved obsidian turntable disc */}
          <mesh position={[0, -0.025, 0]}>
            <cylinderGeometry args={[0.31, 0.35, 0.05, 48]} />
            <meshStandardMaterial color="#1B1611" roughness={0.32} metalness={0.45} />
          </mesh>
          {/* Engraved antique bronze turntable inlay ring */}
          <mesh position={[0, 0.002, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.295, 0.006, 10, 48]} />
            <meshStandardMaterial color="#D4A359" metalness={0.82} roughness={0.28} />
          </mesh>
          {grade === 'S' && (
            <mesh position={[0, 0.006, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.305, 0.009, 10, 48]} />
              <meshStandardMaterial
                color="#FBBF24"
                emissive="#D97706"
                emissiveIntensity={1.05}
                metalness={0.8}
                roughness={0.25}
              />
            </mesh>
          )}
        </group>
        <OrbitControls
          target={[0, 0.02, 0]}
          enablePan={false}
          enableZoom
          minDistance={0.78}
          maxDistance={2.2}
          minPolarAngle={0.2}
          maxPolarAngle={1.48}
        />
      </Canvas>
    </div>
  );
}

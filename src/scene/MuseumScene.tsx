/**
 * T4.2 — Seamless 3-Hall Personal 3D Museum (24 Glass Pedestals + Grade S Selective Bloom).
 * Attached directly north of the Camp Archway (x=32, z=10) at `y = surfaceY`.
 * Guardrails:
 * - STRICTLY ZERO `THREE.PointLight`s (uses emissive accents + scene hemisphere/directional fill).
 * - Single shared `useFrame` rotates all discovered artifact turntables.
 * - Registers static AABB colliders in `worldRuntime.staticRegion` and 24 `museum_pedestal` interactables.
 */

import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { ARTIFACTS_BY_CHAPTER } from '../data/artifacts';
import { getChapter } from '../data/chapters';
import type { StaticAabbCollider } from '../engine/fpsPhysics';
import { useGameStore } from '../store/useGameStore';
import { worldRuntime, type WorldInteractable } from '../store/worldRuntime';
import type { ArtifactDef, ChapterId } from '../types/game';
import { ArtifactModel } from './ArtifactModels';

interface PedestalPlacement {
  artifact: ArtifactDef;
  x: number;
  z: number;
  hallColor: string;
}

const HALL_COLORS: Record<ChapterId, string> = {
  dong_son: '#92400E',
  cham_pa: '#C27849',
  imperial_citadel: '#991B1B',
};

function buildPedestalPlacements(): PedestalPlacement[] {
  const out: PedestalPlacement[] = [];

  // Hall 1 (East): Đông Sơn (x: 44..60, z: -10..6) — 2 rows × 4 pedestals
  const ds = ARTIFACTS_BY_CHAPTER.dong_son;
  ds.forEach((artifact, i) => {
    const col = i % 4;
    const row = Math.floor(i / 4);
    out.push({
      artifact,
      x: 46.5 + col * 3.6,
      z: row === 0 ? -6.5 : 2.5,
      hallColor: HALL_COLORS.dong_son,
    });
  });

  // Hall 2 (North): Chăm Pa (x: 22..42, z: -26..-10) — 2 columns × 4 pedestals
  const cp = ARTIFACTS_BY_CHAPTER.cham_pa;
  cp.forEach((artifact, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    out.push({
      artifact,
      x: col === 0 ? 25.5 : 38.5,
      z: -13.0 - row * 3.6,
      hallColor: HALL_COLORS.cham_pa,
    });
  });

  // Hall 3 (West): Hoàng Thành Cố Đô (x: 4..20, z: -10..6) — 2 rows × 4 pedestals
  const ic = ARTIFACTS_BY_CHAPTER.imperial_citadel;
  ic.forEach((artifact, i) => {
    const col = i % 4;
    const row = Math.floor(i / 4);
    out.push({
      artifact,
      x: 6.5 + col * 3.6,
      z: row === 0 ? -6.5 : 2.5,
      hallColor: HALL_COLORS.imperial_citadel,
    });
  });

  return out;
}

function buildMuseumColliders(
  surfaceY: number,
  pedestals: readonly PedestalPlacement[],
): StaticAabbCollider[] {
  const y0 = surfaceY;
  const y1 = surfaceY + 5.5;
  const walls: StaticAabbCollider[] = [
    // South wall split around Camp Archway (open x: 29..35 at z = 9.5..10.5)
    { minX: 4, maxX: 29, minY: y0, maxY: y1, minZ: 6.0, maxZ: 7.0 },
    { minX: 35, maxX: 60, minY: y0, maxY: y1, minZ: 6.0, maxZ: 7.0 },
    // Far West & East outer walls
    { minX: 3.4, maxX: 4.2, minY: y0, maxY: y1, minZ: -10.5, maxZ: 7.0 },
    { minX: 59.8, maxX: 60.6, minY: y0, maxY: y1, minZ: -10.5, maxZ: 7.0 },
    // North walls of West & East wings (leaving opening to North Hall x: 22..42)
    { minX: 4, maxX: 22, minY: y0, maxY: y1, minZ: -10.6, maxZ: -9.8 },
    { minX: 42, maxX: 60, minY: y0, maxY: y1, minZ: -10.6, maxZ: -9.8 },
    // North Hall outer walls (x: 22..42, z: -26..-10)
    { minX: 21.4, maxX: 22.2, minY: y0, maxY: y1, minZ: -26.5, maxZ: -10.0 },
    { minX: 41.8, maxX: 42.6, minY: y0, maxY: y1, minZ: -26.5, maxZ: -10.0 },
    { minX: 21.4, maxX: 42.6, minY: y0, maxY: y1, minZ: -26.6, maxZ: -25.8 },
  ];

  // Pedestal base boxes so player walks cleanly around glass cases
  for (const p of pedestals) {
    walls.push({
      minX: p.x - 0.55,
      maxX: p.x + 0.55,
      minY: y0,
      maxY: y0 + 2.1,
      minZ: p.z - 0.55,
      maxZ: p.z + 0.55,
    });
  }

  return walls;
}

export function MuseumScene(): React.JSX.Element {
  const currentChapter = useGameStore((s) => s.currentChapter);
  const museum = useGameStore((s) => s.museum);
  const surfaceY = getChapter(currentChapter).depthConfig.surfaceY;

  const placements = useMemo(() => buildPedestalPlacements(), []);
  const turntableRefs = useRef<(THREE.Group | null)[]>([]);

  // Register static Museum physics region & 24 pedestal interactables
  useEffect(() => {
    const colliders = buildMuseumColliders(surfaceY, placements);
    worldRuntime.staticRegion = {
      minX: 4,
      maxX: 60,
      minZ: -26,
      maxZ: 10.2,
      floorY: surfaceY,
      ceilingY: surfaceY + 5.6,
      colliders,
    };

    const preserved = worldRuntime.interactables.filter((i) => i.kind !== 'museum_pedestal');
    const pedestalInteractables: WorldInteractable[] = placements.map((p) => {
      const entry = museum[p.artifact.id];
      const labelVi = entry
        ? `Giám định: ${p.artifact.nameVi} (Hạng ${entry.bestGrade})`
        : `Chưa khai quật — ${p.artifact.nameVi}`;
      return {
        id: `pedestal_${p.artifact.id}`,
        kind: 'museum_pedestal',
        position: [p.x, surfaceY + 1.2, p.z],
        radiusM: 1.0,
        labelVi,
        artifactId: p.artifact.id,
      };
    });
    worldRuntime.registerInteractables([...preserved, ...pedestalInteractables]);

    return () => {
      worldRuntime.staticRegion = null;
      worldRuntime.registerInteractables(
        worldRuntime.interactables.filter((i) => i.kind !== 'museum_pedestal'),
      );
    };
  }, [surfaceY, placements, museum]);

  // Single shared turntable animation loop for all discovered artifacts
  useFrame((_, delta) => {
    const step = Math.min(delta, 0.05) * 0.45;
    const refs = turntableRefs.current;
    for (let i = 0; i < refs.length; i++) {
      const g = refs[i];
      if (g) g.rotation.y += step;
    }
  });

  const totalDiscovered = Object.keys(museum).length;

  return (
    <group name="geovault-museum-3halls">
      {/* Main West-Center-East Floor (x: 4..60, z: -10..10.5) */}
      <mesh position={[32, surfaceY - 0.1, 0.25]} receiveShadow={false}>
        <boxGeometry args={[56, 0.2, 20.5]} />
        <meshStandardMaterial color="#292524" roughness={0.72} metalness={0.12} />
      </mesh>
      {/* North Hall Floor (Chăm Pa, x: 22..42, z: -26..-10) */}
      <mesh position={[32, surfaceY - 0.1, -18]} receiveShadow={false}>
        <boxGeometry args={[20, 0.2, 16]} />
        <meshStandardMaterial color="#3B2E26" roughness={0.76} metalness={0.08} />
      </mesh>

      {/* Hall Accent Floor Carpets */}
      <mesh position={[52, surfaceY + 0.01, -2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[14.5, 14]} />
        <meshStandardMaterial color="#451A03" roughness={0.85} />
      </mesh>
      <mesh position={[32, surfaceY + 0.01, -18]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[16, 14]} />
        <meshStandardMaterial color="#5C3A21" roughness={0.85} />
      </mesh>
      <mesh position={[12, surfaceY + 0.01, -2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[14.5, 14]} />
        <meshStandardMaterial color="#450A0A" roughness={0.85} />
      </mesh>

      {/* Ceiling & Skylight Strip (lets hemisphere light read naturally) */}
      <mesh position={[32, surfaceY + 5.6, -2]}>
        <boxGeometry args={[56.4, 0.25, 17]} />
        <meshStandardMaterial color="#1C1917" roughness={0.9} />
      </mesh>
      <mesh position={[32, surfaceY + 5.6, -18]}>
        <boxGeometry args={[20.4, 0.25, 16.4]} />
        <meshStandardMaterial color="#1C1917" roughness={0.9} />
      </mesh>

      {/* Emissive Ceiling Light Strips (Selective Bloom accents, ZERO PointLights) */}
      {[12, 32, 52].map((cx) => (
        <mesh key={`strip_${cx}`} position={[cx, surfaceY + 5.42, -2]}>
          <boxGeometry args={[8, 0.06, 0.35]} />
          <meshStandardMaterial
            color="#FEF3C7"
            emissive="#FDE68A"
            emissiveIntensity={1.25}
            toneMapped={false}
          />
        </mesh>
      ))}
      <mesh position={[32, surfaceY + 5.42, -18]}>
        <boxGeometry args={[0.35, 0.06, 10]} />
        <meshStandardMaterial
          color="#FEF3C7"
          emissive="#FDBA74"
          emissiveIntensity={1.25}
          toneMapped={false}
        />
      </mesh>

      {/* Outer Perimeter Walls */}
      {/* South walls flanking archway */}
      <mesh position={[16.5, surfaceY + 2.75, 6.5]}>
        <boxGeometry args={[25, 5.5, 0.6]} />
        <meshStandardMaterial color="#3F3834" roughness={0.85} />
      </mesh>
      <mesh position={[47.5, surfaceY + 2.75, 6.5]}>
        <boxGeometry args={[25, 5.5, 0.6]} />
        <meshStandardMaterial color="#3F3834" roughness={0.85} />
      </mesh>
      {/* West & East end walls */}
      <mesh position={[3.8, surfaceY + 2.75, -1.8]}>
        <boxGeometry args={[0.6, 5.5, 17.2]} />
        <meshStandardMaterial color="#581C1C" roughness={0.82} />
      </mesh>
      <mesh position={[60.2, surfaceY + 2.75, -1.8]}>
        <boxGeometry args={[0.6, 5.5, 17.2]} />
        <meshStandardMaterial color="#4A2E14" roughness={0.82} />
      </mesh>
      {/* North walls of East/West wings */}
      <mesh position={[13, surfaceY + 2.75, -10.2]}>
        <boxGeometry args={[18, 5.5, 0.6]} />
        <meshStandardMaterial color="#3F3834" roughness={0.85} />
      </mesh>
      <mesh position={[51, surfaceY + 2.75, -10.2]}>
        <boxGeometry args={[18, 5.5, 0.6]} />
        <meshStandardMaterial color="#3F3834" roughness={0.85} />
      </mesh>
      {/* North Hall walls */}
      <mesh position={[21.8, surfaceY + 2.75, -18]}>
        <boxGeometry args={[0.6, 5.5, 16.4]} />
        <meshStandardMaterial color="#6D4C35" roughness={0.84} />
      </mesh>
      <mesh position={[42.2, surfaceY + 2.75, -18]}>
        <boxGeometry args={[0.6, 5.5, 16.4]} />
        <meshStandardMaterial color="#6D4C35" roughness={0.84} />
      </mesh>
      <mesh position={[32, surfaceY + 2.75, -26.2]}>
        <boxGeometry args={[21, 5.5, 0.6]} />
        <meshStandardMaterial color="#7C543A" roughness={0.84} />
      </mesh>

      {/* Central Foyer Monumental Progress Plinth */}
      <group position={[32, surfaceY, -2]}>
        <mesh position={[0, 0.45, 0]}>
          <cylinderGeometry args={[1.4, 1.65, 0.9, 8]} />
          <meshStandardMaterial color="#1C1917" roughness={0.5} metalness={0.35} />
        </mesh>
        <mesh position={[0, 0.92, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.38, 0.04, 8, 32]} />
          <meshStandardMaterial
            color="#FACC15"
            emissive="#FACC15"
            emissiveIntensity={totalDiscovered > 0 ? 1.4 : 0.35}
            toneMapped={false}
          />
        </mesh>
      </group>

      {/* 24 Glass Display Pedestals */}
      {placements.map((p, idx) => {
        const entry = museum[p.artifact.id];
        const isDiscovered = Boolean(entry);
        const isGradeS = entry?.bestGrade === 'S';

        return (
          <group key={p.artifact.id} position={[p.x, surfaceY, p.z]}>
            {/* Pedestal base */}
            <mesh position={[0, 0.45, 0]}>
              <boxGeometry args={[0.92, 0.9, 0.92]} />
              <meshStandardMaterial color="#1C1917" roughness={0.6} metalness={0.25} />
            </mesh>
            {/* Hall-colored trim collar */}
            <mesh position={[0, 0.88, 0]}>
              <boxGeometry args={[0.98, 0.08, 0.98]} />
              <meshStandardMaterial color={p.hallColor} roughness={0.45} metalness={0.35} />
            </mesh>
            {/* Brass nameplate */}
            <mesh position={[0, 0.68, 0.47]}>
              <boxGeometry args={[0.42, 0.14, 0.02]} />
              <meshStandardMaterial
                color={isDiscovered ? '#D97706' : '#57534E'}
                metalness={0.8}
                roughness={0.3}
              />
            </mesh>

            {/* Lightweight Transparent Glass Display Case (no heavy transmission pass) */}
            <mesh position={[0, 1.42, 0]}>
              <boxGeometry args={[0.84, 1.0, 0.84]} />
              <meshStandardMaterial
                color="#E0F2FE"
                transparent
                opacity={0.14}
                roughness={0.08}
                metalness={0.15}
                depthWrite={false}
              />
            </mesh>

            {/* Artifact or Undiscovered Silhouette */}
            {isDiscovered ? (
              <group
                ref={(el) => {
                  turntableRefs.current[idx] = el;
                }}
                position={[0, 0.94, 0]}
              >
                <ArtifactModel
                  meshKind={p.artifact.meshKind}
                  rarity={p.artifact.rarity}
                  grade={entry.bestGrade}
                />
              </group>
            ) : (
              <mesh position={[0, 1.24, 0]}>
                <octahedronGeometry args={[0.18, 0]} />
                <meshStandardMaterial
                  color="#1E293B"
                  transparent
                  opacity={0.35}
                  roughness={0.6}
                />
              </mesh>
            )}

            {/* Grade S Selective Bloom Halo Ring & Floating Crest */}
            {isGradeS && (
              <>
                <mesh position={[0, 0.94, 0]} rotation={[Math.PI / 2, 0, 0]}>
                  <torusGeometry args={[0.36, 0.018, 8, 32]} />
                  <meshStandardMaterial
                    color="#FACC15"
                    emissive="#FACC15"
                    emissiveIntensity={1.7}
                    toneMapped={false}
                  />
                </mesh>
                <mesh position={[0, 1.82, 0]} rotation={[0, Math.PI / 4, 0]}>
                  <octahedronGeometry args={[0.055, 0]} />
                  <meshStandardMaterial
                    color="#FEF08A"
                    emissive="#FACC15"
                    emissiveIntensity={1.55}
                    toneMapped={false}
                  />
                </mesh>
              </>
            )}
          </group>
        );
      })}
    </group>
  );
}

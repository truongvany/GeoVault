/**
 * Grand National Heritage Museum 3D (`MuseumScene.tsx`) — BlenderMCP Hybrid Hero Edition.
 * Combines 7 Blender-sculpted `.glb` architectural & prop hero assets (`public/models/museum/`)
 * + 8 Blender-sculpted flagship artifact `.glb`s (`public/models/artifacts/`) via reactive `GlbWithFallback`,
 * paired with full Three.js visual effects at 60 FPS:
 * - Reflective Black Marble Floor (`MeshReflectorMaterial`) + 3-wing ceremonial carpets
 * - Blender Vaulted Bronze Dome + 3-Tier 24-Arm Chandelier (`rotunda_dome.glb`)
 * - 4 Blender 16-Flute Classical Rotunda Pillars (`rotunda_pillar.glb`)
 * - 3 Culturally Distinct Blender Portal Arches (`arch_dong_son.glb`, `arch_cham_pa.glb`, `arch_imperial.glb`)
 * - 6 Blender Guardian Bronze Incense Braziers (`guardian_brazier.glb`) with rising golden incense sparkles
 * - 24 Blender Luxury Beveled Vitrines (`luxury_vitrine.glb`) with overhead GLSL Volumetric Spotlight Cones,
 *   engraved bronze plaques, dual Grade S aura rings & smooth proximity levitation (< 3.4m)
 * - Strictly ZERO `<pointLight>`s (uses HDRI Lightformers + directional lighting + GLSL volumetric cones + Bloom)
 */

import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { MeshReflectorMaterial, Sparkles } from '@react-three/drei';
import * as THREE from 'three';
import { ARTIFACTS_BY_CHAPTER } from '../data/artifacts';
import { getChapter } from '../data/chapters';
import type { StaticAabbCollider } from '../engine/fpsPhysics';
import { useGameStore } from '../store/useGameStore';
import { worldRuntime, type WorldInteractable } from '../store/worldRuntime';
import type { ArtifactDef, ChapterId, QualityGrade } from '../types/game';
import { ArtifactModel } from './ArtifactModels';
import { getDongSonDrumTopTexture } from './artifactTextures';
import { GlbWithFallback } from './GlbWithFallback';
import {
  createHonorBoardTexture,
  createVolumetricBeamMaterial,
  disposeMuseumEffectTextures,
  getHallSignTexture,
  getMuseumMarbleRoughnessTexture,
  getPedestalPlaqueTexture,
} from './museumEffects';

interface PedestalPlacement {
  artifact: ArtifactDef;
  x: number;
  z: number;
  hallId: ChapterId;
  hallAccent: string;
  facingYaw: number;
}

const HALL_ACCENTS: Record<ChapterId, string> = {
  dong_son: '#D4A359',
  cham_pa: '#EA580C',
  imperial_citadel: '#2DD4BF',
};

function buildPedestalPlacements(): PedestalPlacement[] {
  const out: PedestalPlacement[] = [];

  // Hall 1 (East): Văn Lang – Đông Sơn (x: 44..60, z: -10..6)
  ARTIFACTS_BY_CHAPTER.dong_son.forEach((artifact, i) => {
    const col = i % 4;
    const row = Math.floor(i / 4);
    out.push({
      artifact,
      x: 46.5 + col * 3.6,
      z: row === 0 ? -6.5 : 2.5,
      hallId: 'dong_son',
      hallAccent: HALL_ACCENTS.dong_son,
      facingYaw: row === 0 ? 0 : Math.PI,
    });
  });

  // Hall 2 (North): Kinh Thành Chăm Pa (x: 22..42, z: -26..-10)
  ARTIFACTS_BY_CHAPTER.cham_pa.forEach((artifact, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    out.push({
      artifact,
      x: col === 0 ? 25.5 : 38.5,
      z: -13.0 - row * 3.6,
      hallId: 'cham_pa',
      hallAccent: HALL_ACCENTS.cham_pa,
      facingYaw: col === 0 ? Math.PI / 2 : -Math.PI / 2,
    });
  });

  // Hall 3 (West): Hoàng Thành Cố Đô (x: 4..20, z: -10..6)
  ARTIFACTS_BY_CHAPTER.imperial_citadel.forEach((artifact, i) => {
    const col = i % 4;
    const row = Math.floor(i / 4);
    out.push({
      artifact,
      x: 6.5 + col * 3.6,
      z: row === 0 ? -6.5 : 2.5,
      hallId: 'imperial_citadel',
      hallAccent: HALL_ACCENTS.imperial_citadel,
      facingYaw: row === 0 ? 0 : Math.PI,
    });
  });

  return out;
}

function buildMuseumColliders(
  surfaceY: number,
  pedestals: readonly PedestalPlacement[],
): StaticAabbCollider[] {
  const y0 = surfaceY;
  const y1 = surfaceY + 8.5;
  const walls: StaticAabbCollider[] = [
    // South boundary walls
    { minX: 4, maxX: 29, minY: y0, maxY: y1, minZ: 6.0, maxZ: 7.0 },
    { minX: 35, maxX: 60, minY: y0, maxY: y1, minZ: 6.0, maxZ: 7.0 },
    { minX: 28.5, maxX: 35.5, minY: y0, maxY: y1, minZ: 9.6, maxZ: 10.4 },
    // Far West & East outer walls
    { minX: 3.4, maxX: 4.2, minY: y0, maxY: y1, minZ: -10.5, maxZ: 7.0 },
    { minX: 59.8, maxX: 60.6, minY: y0, maxY: y1, minZ: -10.5, maxZ: 7.0 },
    // North walls of West & East wings
    { minX: 4, maxX: 22, minY: y0, maxY: y1, minZ: -10.6, maxZ: -9.8 },
    { minX: 42, maxX: 60, minY: y0, maxY: y1, minZ: -10.6, maxZ: -9.8 },
    // North Hall outer walls (x: 22..42, z: -26..-10)
    { minX: 21.4, maxX: 22.2, minY: y0, maxY: y1, minZ: -26.5, maxZ: -10.0 },
    { minX: 41.8, maxX: 42.6, minY: y0, maxY: y1, minZ: -26.5, maxZ: -10.0 },
    { minX: 21.4, maxX: 42.6, minY: y0, maxY: y1, minZ: -26.6, maxZ: -25.8 },
  ];

  // Pedestal base boxes
  for (const p of pedestals) {
    walls.push({
      minX: p.x - 0.58,
      maxX: p.x + 0.58,
      minY: y0,
      maxY: y0 + 2.2,
      minZ: p.z - 0.58,
      maxZ: p.z + 0.58,
    });
  }

  return walls;
}

function ProceduralVitrineFallback() {
  return (
    <group>
      <mesh position={[0, 0.08, 0]}>
        <boxGeometry args={[1.22, 0.16, 1.22]} />
        <meshStandardMaterial color="#120F0C" roughness={0.35} metalness={0.55} />
      </mesh>
      <mesh position={[0, 0.58, 0]}>
        <boxGeometry args={[0.98, 0.82, 0.98]} />
        <meshStandardMaterial color="#1B1612" roughness={0.45} metalness={0.35} />
      </mesh>
      <mesh position={[0, 1.02, 0]}>
        <cylinderGeometry args={[0.38, 0.4, 0.04, 32]} />
        <meshStandardMaterial color="#271C14" roughness={0.85} metalness={0.1} />
      </mesh>
      <mesh position={[0, 2.25, 0]}>
        <boxGeometry args={[1.0, 0.04, 1.0]} />
        <meshStandardMaterial color="#292018" metalness={0.65} roughness={0.35} />
      </mesh>
    </group>
  );
}

function ProceduralPillarFallback() {
  return (
    <group>
      <mesh position={[0, 0.25, 0]}>
        <boxGeometry args={[1.05, 0.5, 1.05]} />
        <meshStandardMaterial color="#241D17" metalness={0.5} roughness={0.4} />
      </mesh>
      <mesh position={[0, 2.8, 0]}>
        <cylinderGeometry args={[0.38, 0.44, 5.0, 16]} />
        <meshStandardMaterial color="#1F1B18" roughness={0.5} metalness={0.35} />
      </mesh>
      <mesh position={[0, 5.3, 0]}>
        <boxGeometry args={[1.05, 0.35, 1.05]} />
        <meshStandardMaterial color="#C89B4B" metalness={0.86} roughness={0.28} />
      </mesh>
    </group>
  );
}

function ProceduralBrazierFallback() {
  return (
    <group>
      <mesh position={[0, 0.15, 0]}>
        <cylinderGeometry args={[0.42, 0.48, 0.3, 8]} />
        <meshStandardMaterial color="#181411" metalness={0.5} roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.88, 0]}>
        <cylinderGeometry args={[0.36, 0.24, 0.55, 18]} />
        <meshStandardMaterial color="#B4833E" metalness={0.85} roughness={0.3} />
      </mesh>
      <mesh position={[0, 1.15, 0]}>
        <cylinderGeometry args={[0.25, 0.22, 0.06, 16]} />
        <meshStandardMaterial color="#F97316" emissive="#EA580C" emissiveIntensity={2.2} toneMapped={false} />
      </mesh>
    </group>
  );
}

function GuardianBrazier({ position, color = '#FDBA74' }: { position: [number, number, number]; color?: string }) {
  return (
    <group position={position}>
      <GlbWithFallback
        category="museum"
        assetKey="guardian_brazier"
        fallback={<ProceduralBrazierFallback />}
      />
      {/* Rising warm incense smoke embers above the bronze cauldron */}
      <Sparkles
        count={16}
        position={[0, 1.85, 0]}
        scale={[0.55, 1.35, 0.55]}
        size={2.1}
        speed={0.55}
        opacity={0.72}
        color={color}
      />
    </group>
  );
}

interface VitrineProps {
  placement: PedestalPlacement;
  index: number;
  grade: QualityGrade | null;
  beamMaterial: THREE.ShaderMaterial;
  setTurntableRef: (idx: number, el: THREE.Group | null) => void;
  setAuraRef: (idx: number, el: THREE.Group | null) => void;
  setGlowRingMatRef: (idx: number, mat: THREE.MeshStandardMaterial | null) => void;
}

const MuseumVitrine = React.memo(function MuseumVitrine({
  placement,
  index,
  grade,
  beamMaterial,
  setTurntableRef,
  setAuraRef,
  setGlowRingMatRef,
}: VitrineProps) {
  const discovered = grade !== null;
  const isGradeS = grade === 'S';

  const plaqueTex = useMemo(
    () => getPedestalPlaqueTexture(placement.artifact.id, placement.artifact.nameVi, grade),
    [placement.artifact.id, placement.artifact.nameVi, grade],
  );

  const ringColor = isGradeS ? '#FBBF24' : discovered ? placement.hallAccent : '#334155';

  return (
    <group position={[placement.x, 0, placement.z]}>
      {/* Blender Sculpted 3-Tier Beveled Obsidian-Bronze Pedestal & Brass Canopy Frame */}
      <GlbWithFallback
        category="museum"
        assetKey="luxury_vitrine"
        fallback={<ProceduralVitrineFallback />}
      />

      {/* Dynamic Proximity Glow Ring on Turntable */}
      <mesh position={[0, 1.02, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.42, 0.018, 10, 36]} />
        <meshStandardMaterial
          ref={(m) => setGlowRingMatRef(index, m)}
          color={ringColor}
          emissive={ringColor}
          emissiveIntensity={isGradeS ? 1.85 : discovered ? 1.05 : 0.25}
          metalness={0.8}
          roughness={0.25}
          toneMapped={false}
        />
      </mesh>

      {/* Engraved Bronze Front Name Plaque facing the aisle */}
      <group rotation={[0, placement.facingYaw, 0]}>
        <mesh position={[0, 0.62, 0.505]} rotation={[-0.12, 0, 0]}>
          <planeGeometry args={[0.68, 0.25]} />
          <meshStandardMaterial map={plaqueTex} roughness={0.35} metalness={0.45} />
        </mesh>
      </group>

      {/* Rotating Artifact Turntable (loads Blender GLB hero artifacts automatically!) */}
      <group position={[0, 1.08, 0]} ref={(el) => setTurntableRef(index, el)}>
        {discovered ? (
          <ArtifactModel
            meshKind={placement.artifact.meshKind}
            rarity={placement.artifact.rarity}
            grade={grade}
            scale={1.12}
          />
        ) : (
          <mesh position={[0, 0.26, 0]}>
            <octahedronGeometry args={[0.21, 1]} />
            <meshStandardMaterial
              color="#1E293B"
              emissive="#334155"
              emissiveIntensity={0.35}
              roughness={0.55}
              metalness={0.5}
              wireframe
            />
          </mesh>
        )}
      </group>

      {/* Grade S Dual Counter-Rotating Golden Selective Bloom Aura Rings + Personal Sparkles */}
      {isGradeS && (
        <group position={[0, 1.38, 0]} ref={(el) => setAuraRef(index, el)}>
          <mesh rotation={[Math.PI / 3.2, 0.4, 0]}>
            <torusGeometry args={[0.42, 0.008, 8, 44]} />
            <meshStandardMaterial
              color="#FEF08A"
              emissive="#F59E0B"
              emissiveIntensity={2.4}
              toneMapped={false}
            />
          </mesh>
          <mesh rotation={[-Math.PI / 3.5, -0.5, 0.6]}>
            <torusGeometry args={[0.36, 0.006, 8, 40]} />
            <meshStandardMaterial
              color="#99F6E4"
              emissive="#2DD4BF"
              emissiveIntensity={1.9}
              toneMapped={false}
            />
          </mesh>
          <Sparkles
            count={14}
            scale={[0.85, 0.9, 0.85]}
            size={2.2}
            speed={0.4}
            opacity={0.75}
            color="#FDE68A"
          />
        </group>
      )}

      {/* Museum Glass Vitrine Enclosure */}
      <mesh position={[0, 1.64, 0]}>
        <boxGeometry args={[0.93, 1.22, 0.93]} />
        <meshStandardMaterial
          color="#E0F2FE"
          transparent
          opacity={0.1}
          roughness={0.06}
          metalness={0.25}
          depthWrite={false}
        />
      </mesh>

      {/* Ceiling Downlight Fixture */}
      <mesh position={[0, 5.25, 0]}>
        <cylinderGeometry args={[0.14, 0.22, 0.24, 16]} />
        <meshStandardMaterial color="#1C1917" metalness={0.7} roughness={0.35} />
      </mesh>
      <mesh position={[0, 5.12, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.16, 16]} />
        <meshStandardMaterial
          color="#FFFBEB"
          emissive={isGradeS ? '#FBBF24' : discovered ? '#FDE68A' : '#64748B'}
          emissiveIntensity={isGradeS ? 2.6 : discovered ? 1.8 : 0.7}
          toneMapped={false}
        />
      </mesh>

      {/* Volumetric Spotlight Cone pouring from ceiling fixture down onto the vitrine */}
      <mesh position={[0, 3.12, 0]} material={beamMaterial}>
        <cylinderGeometry args={[0.16, 0.92, 4.0, 20, 1, true]} />
      </mesh>
    </group>
  );
});

export function MuseumScene(): React.JSX.Element {
  const currentChapter = useGameStore((s) => s.currentChapter);
  const museum = useGameStore((s) => s.museum);
  const surfaceY = getChapter(currentChapter).depthConfig.surfaceY;

  const placements = useMemo(() => buildPedestalPlacements(), []);
  const turntableRefs = useRef<(THREE.Group | null)[]>([]);
  const auraRefs = useRef<(THREE.Group | null)[]>([]);
  const glowRingMatRefs = useRef<(THREE.MeshStandardMaterial | null)[]>([]);

  const discoveredCount = useMemo(
    () => placements.filter((p) => Boolean(museum[p.artifact.id])).length,
    [placements, museum],
  );
  const gradeSCount = useMemo(
    () => placements.filter((p) => museum[p.artifact.id]?.bestGrade === 'S').length,
    [placements, museum],
  );

  // Shared Volumetric Beam Materials (4 ShaderMaterials for the entire museum)
  const beamMaterials = useMemo(() => {
    return {
      rotunda: createVolumetricBeamMaterial('#FDE68A', 0.16),
      gradeS: createVolumetricBeamMaterial('#FBBF24', 0.22),
      discovered: createVolumetricBeamMaterial('#FDE68A', 0.14),
      locked: createVolumetricBeamMaterial('#64748B', 0.06),
    };
  }, []);

  const marbleRoughness = useMemo(() => getMuseumMarbleRoughnessTexture(), []);
  const ngocLuDrumTex = useMemo(() => getDongSonDrumTopTexture(), []);

  const hallSigns = useMemo(
    () => ({
      dong_son: getHallSignTexture(
        'dong_son',
        'SẢNH ĐÔNG · VĂN LANG – ĐÔNG SƠN',
        'Thời Đại Đồng Thau · Trống Đồng & Vũ Khí Cổ',
        '#D4A359',
      ),
      cham_pa: getHallSignTexture(
        'cham_pa',
        'SẢNH BẮC · KINH THÀNH CHĂM PA',
        'Nghệ Thuật Điêu Khắc Sa Thạch & Hoàng Kim',
        '#EA580C',
      ),
      imperial_citadel: getHallSignTexture(
        'imperial_citadel',
        'SẢNH TÂY · HOÀNG THÀNH CỐ ĐÔ',
        'Bảo Vật Cung Đình · Gốm Chu Đậu & Ấn Vàng',
        '#2DD4BF',
      ),
    }),
    [],
  );

  const honorBoardTex = useMemo(
    () => createHonorBoardTexture(discoveredCount, gradeSCount),
    [discoveredCount, gradeSCount],
  );

  useEffect(() => {
    return () => {
      honorBoardTex.dispose();
    };
  }, [honorBoardTex]);

  useEffect(() => {
    return () => {
      beamMaterials.rotunda.dispose();
      beamMaterials.gradeS.dispose();
      beamMaterials.discovered.dispose();
      beamMaterials.locked.dispose();
      disposeMuseumEffectTextures();
    };
  }, [beamMaterials]);

  // Register static Museum physics region & 24 pedestal interactables
  useEffect(() => {
    const colliders = buildMuseumColliders(surfaceY, placements);
    worldRuntime.staticRegion = {
      minX: 4,
      maxX: 60,
      minZ: -26,
      maxZ: 10.2,
      floorY: surfaceY,
      ceilingY: surfaceY + 8.5,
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
        position: [p.x, surfaceY + 1.25, p.z],
        radiusM: 1.05,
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

  const setTurntableRef = useMemo(
    () => (idx: number, el: THREE.Group | null) => {
      turntableRefs.current[idx] = el;
    },
    [],
  );
  const setAuraRef = useMemo(
    () => (idx: number, el: THREE.Group | null) => {
      auraRefs.current[idx] = el;
    },
    [],
  );
  const setGlowRingMatRef = useMemo(
    () => (idx: number, mat: THREE.MeshStandardMaterial | null) => {
      glowRingMatRefs.current[idx] = mat;
    },
    [],
  );

  // Single shared 60 FPS useFrame: volumetric beams, turntables, Grade S halos & proximity levitation
  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const t = state.clock.elapsedTime;
    beamMaterials.rotunda.uniforms.uTime.value = t;
    beamMaterials.gradeS.uniforms.uTime.value = t;
    beamMaterials.discovered.uniforms.uTime.value = t;
    beamMaterials.locked.uniforms.uTime.value = t;

    const px = worldRuntime.playerPhysics.position[0];
    const pz = worldRuntime.playerPhysics.position[2];

    for (let i = 0; i < placements.length; i++) {
      const p = placements[i];
      const dx = p.x - px;
      const dz = p.z - pz;
      const distSq = dx * dx + dz * dz;
      const isNear = distSq < 3.4 * 3.4;

      const turntable = turntableRefs.current[i];
      if (turntable) {
        turntable.rotation.y += dt * (isNear ? 0.95 : 0.48);
        const targetY = isNear ? 1.15 : 1.08;
        turntable.position.y += (targetY - turntable.position.y) * Math.min(1, dt * 8);
      }

      const aura = auraRefs.current[i];
      if (aura) {
        aura.rotation.y -= dt * 0.72;
        aura.rotation.z = Math.sin(t * 0.9 + i) * 0.14;
      }

      const ringMat = glowRingMatRefs.current[i];
      if (ringMat) {
        const entry = museum[p.artifact.id];
        const baseIntensity = entry?.bestGrade === 'S' ? 1.85 : entry ? 1.05 : 0.25;
        const targetIntensity = isNear ? baseIntensity * 1.65 : baseIntensity;
        ringMat.emissiveIntensity += (targetIntensity - ringMat.emissiveIntensity) * Math.min(1, dt * 8);
      }
    }
  });

  return (
    <group name="grand-national-museum-3d" position={[0, surfaceY, 0]}>
      {/* ================= 1. REFLECTIVE POLISHED BLACK MARBLE FLOOR ================= */}
      <mesh position={[32, 0.005, -2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[56.4, 24.4]} />
        <MeshReflectorMaterial
          mirror={0.65}
          blur={[280, 90]}
          resolution={512}
          mixBlur={0.82}
          mixStrength={1.65}
          roughness={0.36}
          roughnessMap={marbleRoughness}
          metalness={0.58}
          color="#13100E"
          depthScale={0.5}
          minDepthThreshold={0.4}
          maxDepthThreshold={1.4}
        />
      </mesh>
      <mesh position={[32, 0.006, -18]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[20.2, 16.4]} />
        <MeshReflectorMaterial
          mirror={0.58}
          blur={[240, 80]}
          resolution={512}
          mixBlur={0.82}
          mixStrength={1.45}
          roughness={0.4}
          roughnessMap={marbleRoughness}
          metalness={0.52}
          color="#16110E"
          depthScale={0.4}
          minDepthThreshold={0.4}
          maxDepthThreshold={1.4}
        />
      </mesh>

      {/* Ceremonial Carpet Runners Leading into All 3 Cultural Wings */}
      <mesh position={[47, 0.014, -2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[21, 2.5]} />
        <meshStandardMaterial color="#3B1D12" roughness={0.9} metalness={0.05} />
      </mesh>
      <mesh position={[17, 0.014, -2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[21, 2.5]} />
        <meshStandardMaterial color="#451014" roughness={0.9} metalness={0.05} />
      </mesh>
      <mesh position={[32, 0.014, -14.5]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2.8, 19.5]} />
        <meshStandardMaterial color="#4C2211" roughness={0.9} metalness={0.05} />
      </mesh>

      {/* ================= 2. GRAND CENTRAL ROTUNDA (x=32, z=-2) ================= */}
      <group position={[32, 0, -2]}>
        {/* Giant 6.2m Recessed Ngọc Lũ Bronze Drum Medallion inlaid in the marble floor */}
        <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[3.1, 64]} />
          <meshStandardMaterial map={ngocLuDrumTex} metalness={0.82} roughness={0.32} />
        </mesh>
        <mesh position={[0, 0.035, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[3.15, 0.07, 12, 64]} />
          <meshStandardMaterial
            color="#D4A359"
            emissive="#B45309"
            emissiveIntensity={0.65}
            metalness={0.88}
            roughness={0.25}
          />
        </mesh>
        <mesh position={[0, 0.03, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[3.55, 0.03, 10, 64]} />
          <meshStandardMaterial
            color="#2DD4BF"
            emissive="#14B8A6"
            emissiveIntensity={1.15}
            toneMapped={false}
          />
        </mesh>

        {/* Blender Sculpted 16-Rib Vaulted Bronze Dome + 3-Tier 24-Arm Chandelier! */}
        <group position={[0, 5.4, 0]}>
          <GlbWithFallback
            category="museum"
            assetKey="rotunda_dome"
            fallback={
              <group>
                <mesh position={[0, 2.95, 0]} rotation={[Math.PI / 2, 0, 0]}>
                  <circleGeometry args={[3.6, 48]} />
                  <meshStandardMaterial
                    color="#FFFBEB"
                    emissive="#FDE68A"
                    emissiveIntensity={2.1}
                    toneMapped={false}
                  />
                </mesh>
                <mesh position={[0, 2.8, 0]} rotation={[Math.PI / 2, 0, 0]}>
                  <torusGeometry args={[3.65, 0.22, 14, 48]} />
                  <meshStandardMaterial color="#B4833E" metalness={0.85} roughness={0.28} />
                </mesh>
              </group>
            }
          />
        </group>

        {/* Giant Volumetric Skylight Sunbeam pouring down through Chandelier onto Ngọc Lũ Drum */}
        <mesh position={[0, 4.15, 0]} material={beamMaterials.rotunda}>
          <cylinderGeometry args={[2.3, 4.2, 8.2, 32, 1, true]} />
        </mesh>

        {/* Floating 3D Golden Dust Motes drifting in the Grand Rotunda Sunbeam */}
        <Sparkles
          count={85}
          position={[0, 3.2, 0]}
          scale={[8.5, 6.2, 8.5]}
          size={2.6}
          speed={0.25}
          opacity={0.68}
          color="#FDE68A"
        />

        {/* 4 Blender Sculpted 16-Flute Classical Rotunda Pillars */}
        {[
          [-5.2, -5.2],
          [5.2, -5.2],
          [-5.2, 5.2],
          [5.2, 5.2],
        ].map(([cx, cz], idx) => (
          <group key={idx} position={[cx, 0, cz]}>
            <GlbWithFallback
              category="museum"
              assetKey="rotunda_pillar"
              fallback={<ProceduralPillarFallback />}
            />
          </group>
        ))}

        {/* Grand Honor Board mounted above the South Entrance */}
        <group position={[0, 3.65, 7.8]} rotation={[0, Math.PI, 0]}>
          <mesh>
            <boxGeometry args={[4.4, 1.7, 0.16]} />
            <meshStandardMaterial color="#231A12" metalness={0.75} roughness={0.32} />
          </mesh>
          <mesh position={[0, 0, 0.09]}>
            <planeGeometry args={[4.15, 1.5]} />
            <meshStandardMaterial map={honorBoardTex} roughness={0.35} metalness={0.2} />
          </mesh>
        </group>
      </group>

      {/* ================= 3. BLENDER CULTURAL PORTAL ARCHES & 6 GUARDIAN BRAZIERS ================= */}
      {/* East Đông Sơn Archway + Twin Incense Braziers */}
      <group position={[42.2, 0, -2]} rotation={[0, -Math.PI / 2, 0]}>
        <GlbWithFallback category="museum" assetKey="arch_dong_son" fallback={null} />
      </group>
      <GuardianBrazier position={[40.8, 0, -5.5]} color="#FDE68A" />
      <GuardianBrazier position={[40.8, 0, 1.5]} color="#FDE68A" />

      {/* North Chăm Pa Stepped Tower Archway + Twin Incense Braziers */}
      <group position={[32, 0, -10.2]}>
        <GlbWithFallback category="museum" assetKey="arch_cham_pa" fallback={null} />
      </group>
      <GuardianBrazier position={[28.4, 0, -9.0]} color="#FDBA74" />
      <GuardianBrazier position={[35.6, 0, -9.0]} color="#FDBA74" />

      {/* West Hoàng Thành Curved-Eave Imperial Gate + Twin Incense Braziers */}
      <group position={[21.8, 0, -2]} rotation={[0, Math.PI / 2, 0]}>
        <GlbWithFallback category="museum" assetKey="arch_imperial" fallback={null} />
      </group>
      <GuardianBrazier position={[23.2, 0, -5.5]} color="#99F6E4" />
      <GuardianBrazier position={[23.2, 0, 1.5]} color="#99F6E4" />

      {/* ================= 4. ARCHITECTURAL WALLS, CEILINGS & ENGRAVED SIGNS ================= */}
      {/* Ceilings for West, East, and North Wings (Rotunda stays vaulted open!) */}
      <mesh position={[14, 5.5, -2]}>
        <boxGeometry args={[20.5, 0.25, 17.0]} />
        <meshStandardMaterial color="#14110F" roughness={0.85} />
      </mesh>
      <mesh position={[50, 5.5, -2]}>
        <boxGeometry args={[20.5, 0.25, 17.0]} />
        <meshStandardMaterial color="#14110F" roughness={0.85} />
      </mesh>
      <mesh position={[32, 5.5, -18]}>
        <boxGeometry args={[20.8, 0.25, 16.5]} />
        <meshStandardMaterial color="#16110E" roughness={0.85} />
      </mesh>

      {/* Perimeter Walls */}
      <mesh position={[3.8, 2.75, -2]}>
        <boxGeometry args={[0.6, 5.5, 17.2]} />
        <meshStandardMaterial color="#241314" roughness={0.78} />
      </mesh>
      <mesh position={[60.2, 2.75, -2]}>
        <boxGeometry args={[0.6, 5.5, 17.2]} />
        <meshStandardMaterial color="#1C1814" roughness={0.78} />
      </mesh>
      <mesh position={[16.5, 2.75, 6.5]}>
        <boxGeometry args={[25.2, 5.5, 0.6]} />
        <meshStandardMaterial color="#1C1815" roughness={0.82} />
      </mesh>
      <mesh position={[47.5, 2.75, 6.5]}>
        <boxGeometry args={[25.2, 5.5, 0.6]} />
        <meshStandardMaterial color="#1C1815" roughness={0.82} />
      </mesh>
      <mesh position={[32, 2.75, 9.9]}>
        <boxGeometry args={[7.2, 5.5, 0.5]} />
        <meshStandardMaterial color="#171310" roughness={0.82} />
      </mesh>
      <mesh position={[13, 2.75, -10.2]}>
        <boxGeometry args={[18.2, 5.5, 0.6]} />
        <meshStandardMaterial color="#1E1515" roughness={0.8} />
      </mesh>
      <mesh position={[51, 2.75, -10.2]}>
        <boxGeometry args={[18.2, 5.5, 0.6]} />
        <meshStandardMaterial color="#1B1714" roughness={0.8} />
      </mesh>
      <mesh position={[21.8, 2.75, -18.2]}>
        <boxGeometry args={[0.6, 5.5, 16.4]} />
        <meshStandardMaterial color="#2C1A13" roughness={0.8} />
      </mesh>
      <mesh position={[42.2, 2.75, -18.2]}>
        <boxGeometry args={[0.6, 5.5, 16.4]} />
        <meshStandardMaterial color="#2C1A13" roughness={0.8} />
      </mesh>
      <mesh position={[32, 2.75, -26.2]}>
        <boxGeometry args={[21.0, 5.5, 0.6]} />
        <meshStandardMaterial color="#301C14" roughness={0.78} />
      </mesh>

      {/* 3 Engraved Cultural Hall Portal Signboards (clearly readable inside each hall entrance) */}
      <group position={[44.6, 4.25, -2]} rotation={[0, -Math.PI / 2, 0]}>
        <mesh>
          <boxGeometry args={[4.6, 1.15, 0.14]} />
          <meshStandardMaterial color="#1E1710" metalness={0.75} roughness={0.35} />
        </mesh>
        <mesh position={[0, 0, 0.08]}>
          <planeGeometry args={[4.4, 1.02]} />
          <meshStandardMaterial map={hallSigns.dong_son} roughness={0.35} />
        </mesh>
      </group>
      <group position={[32, 4.25, -12.6]}>
        <mesh>
          <boxGeometry args={[4.8, 1.15, 0.14]} />
          <meshStandardMaterial color="#261610" metalness={0.75} roughness={0.35} />
        </mesh>
        <mesh position={[0, 0, 0.08]}>
          <planeGeometry args={[4.6, 1.02]} />
          <meshStandardMaterial map={hallSigns.cham_pa} roughness={0.35} />
        </mesh>
      </group>
      <group position={[19.4, 4.25, -2]} rotation={[0, Math.PI / 2, 0]}>
        <mesh>
          <boxGeometry args={[4.6, 1.15, 0.14]} />
          <meshStandardMaterial color="#221315" metalness={0.75} roughness={0.35} />
        </mesh>
        <mesh position={[0, 0, 0.08]}>
          <planeGeometry args={[4.4, 1.02]} />
          <meshStandardMaterial map={hallSigns.imperial_citadel} roughness={0.35} />
        </mesh>
      </group>

      {/* Wall-Washer Ceiling & Floor Cove Light Strips (Selective Bloom, 0 PointLights) */}
      <mesh position={[51.5, 5.34, -2]}>
        <boxGeometry args={[14.5, 0.06, 0.22]} />
        <meshStandardMaterial color="#FEF3C7" emissive="#F59E0B" emissiveIntensity={1.65} toneMapped={false} />
      </mesh>
      <mesh position={[59.85, 0.2, -2]}>
        <boxGeometry args={[0.06, 0.08, 15.0]} />
        <meshStandardMaterial color="#99F6E4" emissive="#2DD4BF" emissiveIntensity={1.4} toneMapped={false} />
      </mesh>
      <mesh position={[32, 5.34, -18.5]}>
        <boxGeometry args={[0.24, 0.06, 13.5]} />
        <meshStandardMaterial color="#FFEDD5" emissive="#EA580C" emissiveIntensity={1.7} toneMapped={false} />
      </mesh>
      <mesh position={[32, 0.2, -25.85]}>
        <boxGeometry args={[18.0, 0.08, 0.06]} />
        <meshStandardMaterial color="#FDBA74" emissive="#EA580C" emissiveIntensity={1.5} toneMapped={false} />
      </mesh>
      <mesh position={[12.5, 5.34, -2]}>
        <boxGeometry args={[14.5, 0.06, 0.22]} />
        <meshStandardMaterial color="#CCFBF1" emissive="#2DD4BF" emissiveIntensity={1.6} toneMapped={false} />
      </mesh>
      <mesh position={[4.15, 0.2, -2]}>
        <boxGeometry args={[0.06, 0.08, 15.0]} />
        <meshStandardMaterial color="#FDE68A" emissive="#F59E0B" emissiveIntensity={1.55} toneMapped={false} />
      </mesh>

      {/* Ambient 3D Dust Sparkles in all 3 Wings */}
      <Sparkles count={40} position={[52, 2.8, -2]} scale={[14, 4.2, 13]} size={1.8} speed={0.2} opacity={0.45} color="#FDE68A" />
      <Sparkles count={40} position={[32, 2.8, -18]} scale={[16, 4.2, 14]} size={1.8} speed={0.2} opacity={0.45} color="#FDBA74" />
      <Sparkles count={40} position={[12, 2.8, -2]} scale={[14, 4.2, 13]} size={1.8} speed={0.2} opacity={0.45} color="#99F6E4" />

      {/* ================= 5. 24 BLENDER LUXURY INTERACTIVE GLASS VITRINES ================= */}
      {placements.map((p, idx) => {
        const entry = museum[p.artifact.id];
        const grade = entry ? entry.bestGrade : null;
        const beamMat =
          grade === 'S'
            ? beamMaterials.gradeS
            : grade
              ? beamMaterials.discovered
              : beamMaterials.locked;

        return (
          <MuseumVitrine
            key={p.artifact.id}
            placement={p}
            index={idx}
            grade={grade}
            beamMaterial={beamMat}
            setTurntableRef={setTurntableRef}
            setAuraRef={setAuraRef}
            setGlowRingMatRef={setGlowRingMatRef}
          />
        );
      })}
    </group>
  );
}

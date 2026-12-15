import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { getChapter } from '../data/chapters';
import { voxelIndex } from '../engine/voxelWorld';
import { useSettingsStore, type ViewDistanceMode } from '../store/settingsStore';
import { useGameStore } from '../store/useGameStore';
import { worldRuntime, type WorldInteractable } from '../store/worldRuntime';
import { CHAPTER_ATMOSPHERE, VIEW_DISTANCE_FOG_RANGE } from './SkyDome';

// Module-level scratch colors for zero-GC atmosphere interpolation in useFrame.
const SURFACE_SKY_COLOR = new THREE.Color();
const CAVE_FOG_COLOR = new THREE.Color();
const BLENDED_BG_COLOR = new THREE.Color();

const ISLAND_CAVE_FOG: Readonly<Record<ViewDistanceMode, readonly [number, number]>> = {
  near: [4, 26],
  medium: [5, 32],
  far: [6, 38],
};

interface TestCaveSignSpec {
  id: string;
  position: [number, number, number];
  rotationY: number;
  title: string;
  subtitle: string;
  accentHex: string;
}

const TEST_CAVE_SIGNS: readonly TestCaveSignSpec[] = [
  {
    id: 'test_sign_north',
    position: [32, 0, 28],
    rotationY: 0,
    title: 'HANG 1: ĐẤT BỒI',
    subtitle: 'Cát phủ · Cuốc Lv.1',
    accentHex: '#D4A359',
  },
  {
    id: 'test_sign_east',
    position: [36, 0, 32],
    rotationY: -Math.PI / 2,
    title: 'HANG 2: ĐẤT NỆN',
    subtitle: 'Gạch vỡ · Cuốc Lv.2',
    accentHex: '#8B4513',
  },
  {
    id: 'test_sign_south',
    position: [32, 0, 36],
    rotationY: Math.PI,
    title: 'HANG 3: ĐÁ VÔI CỔ',
    subtitle: 'Đá ong · Cuốc Lv.3',
    accentHex: '#78716C',
  },
  {
    id: 'test_sign_west',
    position: [28, 0, 32],
    rotationY: Math.PI / 2,
    title: 'HANG 4: ĐÁ PHONG ẤN',
    subtitle: 'Test Bom Địa Chấn · Lv.4',
    accentHex: '#38BDF8',
  },
];

function createSignboardTexture(
  title: string,
  subtitle: string,
  accentHex: string,
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Dark slate backing
  ctx.fillStyle = '#18181B';
  ctx.fillRect(0, 0, 512, 160);

  // Colored border + top accent bar
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 500, 148);
  ctx.fillStyle = accentHex;
  ctx.fillRect(6, 6, 500, 16);

  // Title
  ctx.fillStyle = '#F8FAFC';
  ctx.font = 'bold 34px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 72);

  // Subtitle
  ctx.fillStyle = '#CBD5E1';
  ctx.font = '600 24px system-ui, -apple-system, sans-serif';
  ctx.fillText(subtitle, 256, 118);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function TestCaveArch({
  spec,
  surfaceY,
}: {
  spec: TestCaveSignSpec;
  surfaceY: number;
}) {
  const signTexture = useMemo(
    () => createSignboardTexture(spec.title, spec.subtitle, spec.accentHex),
    [spec.title, spec.subtitle, spec.accentHex],
  );

  useEffect(() => {
    return () => {
      signTexture?.dispose();
    };
  }, [signTexture]);

  return (
    <group
      position={[spec.position[0], surfaceY, spec.position[2]]}
      rotation={[0, spec.rotationY, 0]}
    >
      {/* Left & Right arch posts */}
      <mesh position={[-1.45, 1.45, 0]}>
        <boxGeometry args={[0.24, 2.9, 0.24]} />
        <meshStandardMaterial color="#3F3F46" roughness={0.82} />
      </mesh>
      <mesh position={[1.45, 1.45, 0]}>
        <boxGeometry args={[0.24, 2.9, 0.24]} />
        <meshStandardMaterial color="#3F3F46" roughness={0.82} />
      </mesh>
      {/* Top beam */}
      <mesh position={[0, 2.95, 0]}>
        <boxGeometry args={[3.4, 0.26, 0.3]} />
        <meshStandardMaterial color="#27272A" roughness={0.8} />
      </mesh>
      {/* Color-coded emissive strip (0 PointLights) */}
      <mesh position={[0, 3.16, 0]}>
        <boxGeometry args={[3.1, 0.1, 0.14]} />
        <meshStandardMaterial
          color={spec.accentHex}
          emissive={spec.accentHex}
          emissiveIntensity={1.65}
          toneMapped={false}
        />
      </mesh>
      {/* Double-sided readable signboard */}
      {signTexture && (
        <>
          <mesh position={[0, 2.52, 0.18]}>
            <planeGeometry args={[2.55, 0.8]} />
            <meshBasicMaterial map={signTexture} />
          </mesh>
          <mesh position={[0, 2.52, -0.18]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[2.55, 0.8]} />
            <meshBasicMaterial map={signTexture} />
          </mesh>
        </>
      )}
    </group>
  );
}

/**
 * T6.2 + Sandbox Testing Island — Surface Camp.
 * - Normal Island: Clean Landing Pad + Return-to-Hub Beacon + Mine Entrance Arch.
 * - Testing Sandbox Island (`isTestIsland === true`): Central test platform + 4 color-coded
 *   directional cave arch signposts (North/East/South/West) + Return-to-Hub Beacon at [34.5, y, 29.5].
 * Zero `THREE.PointLight`s — uses emissive Selective Bloom markers for 60 FPS WebGL2.
 */
export function CampScene() {
  const currentChapter = useGameStore((s) => s.currentChapter);
  const currentSiteSeed = useGameStore((s) => s.currentSiteSeed);
  const isTestIsland = useGameStore((s) => s.isTestIsland);
  const viewDistance = useSettingsStore((s) => s.viewDistance);
  const shadowQuality = useSettingsStore((s) => s.shadowQuality);
  const shadowsOn = shadowQuality !== 'off';

  const chapter = getChapter(currentChapter);
  // Read live runtime coordinates so both Mountain Island foothills (y=6) and Test Island (y=43) align cleanly
  void currentSiteSeed;
  const campCenter = worldRuntime.campCenter;
  const surfaceY = worldRuntime.surfaceY;
  const campY = campCenter[1];

  const beaconX = isTestIsland ? 34.5 : campCenter[0] - 4.2;
  const beaconZ = isTestIsland ? 29.5 : campCenter[2];

  const { scene } = useThree();
  const hubCrystalRef = useRef<THREE.Mesh | null>(null);
  const hubRingRef = useRef<THREE.Mesh | null>(null);
  const fogBlendRef = useRef<number>(0);
  const viewDistanceRef = useRef<ViewDistanceMode>(viewDistance);

  useEffect(() => {
    viewDistanceRef.current = viewDistance;
  }, [viewDistance]);

  // Sync palette colors whenever chapter changes (matches SkyDome & IslandWater horizon haze).
  useEffect(() => {
    const atmosphere = CHAPTER_ATMOSPHERE[currentChapter] ?? CHAPTER_ATMOSPHERE.dong_son;
    SURFACE_SKY_COLOR.set(atmosphere.horizonColor);
    CAVE_FOG_COLOR.set(chapter.palette.fogColor);
    if (scene.background instanceof THREE.Color) {
      scene.background.copy(SURFACE_SKY_COLOR);
    }
  }, [currentChapter, chapter.palette.fogColor, scene]);

  // Register Return-to-Hub Beacon interactable.
  useEffect(() => {
    const campInteractables: WorldInteractable[] = [
      {
        id: 'camp_return_hub',
        kind: 'return_hub',
        position: [beaconX, campY + 1.35, beaconZ],
        radiusM: 2.6,
        labelVi: isTestIsland ? 'Thoát Đảo Test về Sảnh Chính' : 'Trở Về Sảnh Chính',
      },
    ];

    const preserved = worldRuntime.interactables.filter(
      (item) => !item.id.startsWith('camp_'),
    );
    worldRuntime.registerInteractables([...campInteractables, ...preserved]);

    return () => {
      const remaining = worldRuntime.interactables.filter(
        (item) => !item.id.startsWith('camp_'),
      );
      worldRuntime.registerInteractables(remaining);
    };
  }, [beaconX, beaconZ, campY, currentChapter, currentSiteSeed, isTestIsland]);

  // Smooth daylight-to-cave atmosphere transition + pulsing Return-to-Hub beacon in useFrame (zero GC).
  useFrame(({ camera, clock }, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const t = clock.elapsedTime;

    // Detect cave interior via both depth below foothills AND voxel skylight level
    const cx = Math.max(0, Math.min(63, Math.floor(camera.position.x)));
    const cy = Math.max(0, Math.min(47, Math.floor(camera.position.y)));
    const cz = Math.max(0, Math.min(63, Math.floor(camera.position.z)));
    const voxelLight = worldRuntime.voxelWorld.light[voxelIndex(cx, cy, cz)] ?? 15;
    const lightCaveFactor = Math.max(0, Math.min(1, (11 - voxelLight) / 8));
    const depthCaveFactor = Math.max(0, Math.min(1, (surfaceY - 1.5 - camera.position.y) / 5.0));
    const targetBlend = Math.max(lightCaveFactor, depthCaveFactor);

    fogBlendRef.current += (targetBlend - fogBlendRef.current) * Math.min(1, dt * 4.0);
    const blend = fogBlendRef.current;

    BLENDED_BG_COLOR.copy(SURFACE_SKY_COLOR).lerp(CAVE_FOG_COLOR, blend);

    const [surfaceNear, surfaceFar] = VIEW_DISTANCE_FOG_RANGE[viewDistanceRef.current];
    const [caveNear, caveFar] = ISLAND_CAVE_FOG[viewDistanceRef.current];

    if (scene.fog instanceof THREE.Fog) {
      scene.fog.color.copy(BLENDED_BG_COLOR);
      scene.fog.near = surfaceNear + (caveNear - surfaceNear) * blend;
      scene.fog.far = surfaceFar + (caveFar - surfaceFar) * blend;
    } else if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.copy(BLENDED_BG_COLOR);
      scene.fog.density = 0.004 + blend * 0.038;
    }

    if (scene.background instanceof THREE.Color) {
      scene.background.copy(BLENDED_BG_COLOR);
    }

    if (hubCrystalRef.current) {
      hubCrystalRef.current.position.y = 2.05 + Math.sin(t * 2.6) * 0.12;
      hubCrystalRef.current.rotation.y = t * 1.1;
    }

    if (hubRingRef.current) {
      hubRingRef.current.rotation.z = -t * 0.6;
    }
  });

  return (
    <group name={isTestIsland ? 'sandbox-test-camp' : 'surface-landing-camp'}>
      {/* =================================================================== */}
      {/* 1. CENTRAL LANDING / TEST PLATFORM                                  */}
      {/* =================================================================== */}
      <group position={[isTestIsland ? 32 : campCenter[0], campY, isTestIsland ? 32 : campCenter[2]]}>
        {/* Circular stone landing slab */}
        <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow={shadowsOn}>
          <circleGeometry args={[3.4, 24]} />
          <meshStandardMaterial color={isTestIsland ? '#334155' : '#57534E'} roughness={0.92} />
        </mesh>
        {/* Inner glowing ring */}
        <mesh position={[0, 0.045, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[2.55, 2.85, 24]} />
          <meshStandardMaterial
            color={isTestIsland ? '#7DD3FC' : '#FDE68A'}
            emissive={isTestIsland ? '#0EA5E9' : '#D97706'}
            emissiveIntensity={0.95}
            toneMapped={false}
          />
        </mesh>
        {/* 4 Corner perimeter bollards */}
        {([0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2] as const).map((angle, idx) => {
          const px = Math.cos(angle) * 3.15;
          const pz = Math.sin(angle) * 3.15;
          return (
            <group key={`pad_bollard_${idx}`} position={[px, 0, pz]}>
              <mesh position={[0, 0.28, 0]} castShadow={shadowsOn} receiveShadow={shadowsOn}>
                <cylinderGeometry args={[0.09, 0.12, 0.56, 8]} />
                <meshStandardMaterial color="#44403C" metalness={0.4} roughness={0.7} />
              </mesh>
              <mesh position={[0, 0.6, 0]}>
                <sphereGeometry args={[0.08, 8, 8]} />
                <meshStandardMaterial
                  color={isTestIsland ? '#BAE6FD' : '#FEF08A'}
                  emissive={isTestIsland ? '#38BDF8' : '#F59E0B'}
                  emissiveIntensity={1.6}
                  toneMapped={false}
                />
              </mesh>
            </group>
          );
        })}
      </group>

      {/* =================================================================== */}
      {/* 2. RETURN-TO-HUB BEACON (interactable kind='return_hub')            */}
      {/* =================================================================== */}
      <group position={[beaconX, campY, beaconZ]}>
        <mesh position={[0, 0.16, 0]} castShadow={shadowsOn} receiveShadow={shadowsOn}>
          <cylinderGeometry args={[0.92, 1.08, 0.32, 8]} />
          <meshStandardMaterial color="#44403C" roughness={0.86} />
        </mesh>
        <mesh position={[0, 0.85, 0]} castShadow={shadowsOn} receiveShadow={shadowsOn}>
          <cylinderGeometry args={[0.32, 0.42, 1.1, 8]} />
          <meshStandardMaterial color="#57534E" roughness={0.82} />
        </mesh>
        <mesh ref={hubRingRef} position={[0, 1.5, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.56, 0.045, 8, 24]} />
          <meshStandardMaterial
            color="#7DD3FC"
            emissive="#0EA5E9"
            emissiveIntensity={1.55}
            toneMapped={false}
          />
        </mesh>
        <mesh ref={hubCrystalRef} position={[0, 2.05, 0]}>
          <octahedronGeometry args={[0.3, 0]} />
          <meshStandardMaterial
            color="#E0F2FE"
            emissive="#38BDF8"
            emissiveIntensity={2.1}
            toneMapped={false}
          />
        </mesh>
      </group>

      {/* =================================================================== */}
      {/* 3. SANDBOX TEST ISLAND ONLY: 4 COLOR-CODED CAVE ARCH SIGNPOSTS      */}
      {/*    (Normal Mountain Islands are 100% natural uncarved rock — NO     */}
      {/*    pre-built wooden mine entrance arch!)                            */}
      {/* =================================================================== */}
      {isTestIsland && (
        <group name="test-island-cave-signs">
          {TEST_CAVE_SIGNS.map((spec) => (
            <TestCaveArch key={spec.id} spec={spec} surfaceY={surfaceY} />
          ))}
        </group>
      )}
    </group>
  );
}

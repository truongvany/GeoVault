import { useEffect, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing';
import * as THREE from 'three';
import { musicEngine } from '../audio/musicEngine';
import { soundSynth } from '../audio/soundSynth';
import { useSettingsStore, type GraphicsQuality } from '../store/settingsStore';
import { useGameStore } from '../store/useGameStore';
import { worldRuntime } from '../store/worldRuntime';
import { CampScene } from './CampScene';
import { DigCrackOverlay } from './DigCrackOverlay';
import { DigParticles } from './DigParticles';
import { FirstPersonRig } from './FirstPersonRig';
import { registerModelManifest, type ModelManifest } from './GlbWithFallback';
import { IslandFoliage } from './IslandFoliage';
import { MuseumScene } from './MuseumScene';
import { PlacedEntities } from './PlacedEntities';
import { RadarPulseOverlay } from './RadarPulseOverlay';
import { RemotePlayers } from './RemotePlayers';
import { SkyDome } from './SkyDome';
import { VoxelWorldRenderer } from './VoxelWorldRenderer';

function DevMemoryTelemetry() {
  const { gl } = useThree();
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const w = window as unknown as Record<string, unknown>;
    w.__GEOVAULT_MEM__ = () => ({
      geometries: gl.info.memory.geometries,
      textures: gl.info.memory.textures,
      drawCalls: gl.info.render.calls,
      triangles: gl.info.render.triangles,
      programs: gl.info.programs?.length ?? 0,
    });
    return () => {
      delete w.__GEOVAULT_MEM__;
    };
  }, [gl]);
  return null;
}

function ManifestLoader() {
  useEffect(() => {
    let active = true;
    fetch('/models/manifest.json')
      .then((res) => (res.ok ? (res.json() as Promise<Partial<ModelManifest>>) : null))
      .then((data) => {
        if (active && data) {
          registerModelManifest(data);
        }
      })
      .catch(() => {
        // Optional BlenderMCP manifest — silently stay 100% procedural
      });
    return () => {
      active = false;
    };
  }, []);
  return null;
}

export interface GeoVaultCanvasProps {
  mode?: 'island' | 'museum_3d';
}

function GlobalSceneLighting({
  mode,
  graphicsQuality,
}: {
  mode: 'island' | 'museum_3d';
  graphicsQuality: GraphicsQuality;
}) {
  const currentChapter = useGameStore((s) => s.currentChapter);

  if (mode === 'museum_3d') {
    const envResolution = graphicsQuality === 'low' ? 64 : graphicsQuality === 'medium' ? 128 : 256;
    const museumFogFar = graphicsQuality === 'low' ? 42 : graphicsQuality === 'medium' ? 50 : 56;
    return (
      <>
        <color attach="background" args={['#0B0907']} />
        <fog attach="fog" args={['#0B0907', 16, museumFogFar]} />

        {/* Offline Museum Architectural HDRI Environment for lustrous bronze, gold, jade & reflective marble */}
        <Environment resolution={envResolution} frames={1}>
          {/* Grand Rotunda Overhead Skylight Ring */}
          <Lightformer
            form="ring"
            intensity={2.6}
            color="#FFF4D6"
            position={[0, 8, 0]}
            rotation={[Math.PI / 2, 0, 0]}
            scale={10}
          />
          {/* East Đông Sơn Warm Bronze Ceiling Strip */}
          <Lightformer
            form="rect"
            intensity={2.2}
            color="#FDE68A"
            position={[10, 5, 0]}
            rotation={[0, -Math.PI / 2, 0]}
            scale={[10, 2.5, 1]}
          />
          {/* North Chăm Pa Amber Terracotta Warm Fill */}
          <Lightformer
            form="rect"
            intensity={2.0}
            color="#FDBA74"
            position={[0, 5, -10]}
            rotation={[0, 0, 0]}
            scale={[10, 2.5, 1]}
          />
          {/* West Hoàng Thành Cool Jade & Gold Rim */}
          <Lightformer
            form="rect"
            intensity={1.9}
            color="#99F6E4"
            position={[-10, 5, 0]}
            rotation={[0, Math.PI / 2, 0]}
            scale={[10, 2.5, 1]}
          />
          {/* Subtle Warm Marble Floor Under-Bounce */}
          <Lightformer
            form="rect"
            intensity={0.9}
            color="#B45309"
            position={[0, -5, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            scale={[16, 16, 1]}
          />
        </Environment>

        {/* Balanced Grand Museum Architectural Lighting (0 PointLights) */}
        <hemisphereLight args={['#FFF7E6', '#1C1611', 0.95]} />
        <ambientLight intensity={0.35} color="#FEF3C7" />
        <directionalLight
          position={[32, 72, 10]}
          intensity={1.75}
          color="#FFF3D6"
          castShadow={false}
        />
        <directionalLight
          position={[56, 58, -14]}
          intensity={0.85}
          color="#FDBA74"
          castShadow={false}
        />
        <directionalLight
          position={[8, 56, -16]}
          intensity={0.8}
          color="#99F6E4"
          castShadow={false}
        />
      </>
    );
  }

  const sunColor =
    currentChapter === 'cham_pa'
      ? '#FFE8C8'
      : currentChapter === 'imperial_citadel'
        ? '#FFFDF5'
        : '#FFF6DC';

  const islandFogRange: [number, number] =
    graphicsQuality === 'low'
      ? [38, 92]
      : graphicsQuality === 'medium'
        ? [48, 114]
        : [58, 132];

  return (
    <>
      <color attach="background" args={['#CBE4F9']} />
      <fog attach="fog" args={['#CBE4F9', islandFogRange[0], islandFogRange[1]]} />
      <hemisphereLight args={['#CFE8FF', '#4B6B35', 0.85]} />
      <directionalLight
        position={[42, 78, 24]}
        intensity={1.35}
        color={sunColor}
        castShadow={false}
      />
    </>
  );
}

function CameraFovSync({ fov, isMuseum }: { fov: number; isMuseum: boolean }) {
  const { camera } = useThree();
  useEffect(() => {
    if (camera instanceof THREE.PerspectiveCamera) {
      camera.fov = isMuseum ? Math.max(58, fov - 6) : fov;
      camera.updateProjectionMatrix();
    }
  }, [camera, fov, isMuseum]);
  return null;
}

function PointerLockHintPill({ isMuseum }: { isMuseum: boolean }) {
  const uiMode = useGameStore((s) => s.uiMode);
  const activeModal = useGameStore((s) => s.activeModal);
  const [isPointerLocked, setIsPointerLocked] = useState<boolean>(() =>
    typeof document !== 'undefined' ? Boolean(document.pointerLockElement) : false,
  );

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const syncPointerLock = () => {
      setIsPointerLocked(Boolean(document.pointerLockElement));
    };
    syncPointerLock();
    document.addEventListener('pointerlockchange', syncPointerLock);
    return () => document.removeEventListener('pointerlockchange', syncPointerLock);
  }, []);

  if (uiMode !== 'exploring' || activeModal !== null || isPointerLocked) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className={`pointer-events-none fixed left-1/2 z-30 -translate-x-1/2 ${
        isMuseum ? 'bottom-6' : 'bottom-24'
      }`}
    >
      <div className="flex items-center gap-2 whitespace-nowrap rounded-full border border-[#D4A359]/45 bg-[#0B0907]/85 px-4 py-1.5 text-xs font-medium text-amber-100/95 shadow-[0_8px_28px_rgba(0,0,0,0.65)] backdrop-blur-md">
        <span className="h-2 w-2 rounded-full bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.9)]" />
        <span>Bấm vào màn hình 3D để khóa chuột FPS</span>
      </div>
    </div>
  );
}

function FpsCounterOverlay({ enabled }: { enabled: boolean }) {
  const [fps, setFps] = useState(60);

  useEffect(() => {
    if (!enabled) return;
    let rafId = 0;
    let frames = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      frames += 1;
      const elapsed = now - lastTime;
      if (elapsed >= 400) {
        setFps(Math.round((frames * 1000) / elapsed));
        frames = 0;
        lastTime = now;
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [enabled]);

  if (!enabled) return null;

  const tone =
    fps >= 50 ? 'text-emerald-300 border-emerald-400/35' : fps >= 30 ? 'text-amber-300 border-amber-400/35' : 'text-rose-300 border-rose-400/40';

  return (
    <div
      aria-label="Tốc độ khung hình FPS"
      className={`pointer-events-none fixed bottom-4 right-4 z-40 rounded-lg border bg-[#0B0907]/85 px-2.5 py-1 font-mono text-xs font-bold tabular-nums shadow-lg backdrop-blur-md ${tone}`}
    >
      {fps} FPS
    </div>
  );
}

function AudioQueueBridge({ isMuseum }: { isMuseum: boolean }) {
  const soundMuted = useGameStore((s) => s.soundMuted);
  const settingsMuted = useSettingsStore((s) => s.muted);
  const masterVolume = useSettingsStore((s) => s.masterVolume);
  const bgmVolume = useSettingsStore((s) => s.bgmVolume);
  const ambienceVolume = useSettingsStore((s) => s.ambienceVolume);
  const sfxVolume = useSettingsStore((s) => s.sfxVolume);
  const radarUiVolume = useSettingsStore((s) => s.radarUiVolume);
  const caveReverbMix = useSettingsStore((s) => s.caveReverbMix);
  const sfxMasterTune = useSettingsStore((s) => s.sfxMasterTune);
  const depthSyncAccumRef = useRef(0);

  useEffect(() => {
    soundSynth.setMuted(soundMuted || settingsMuted);
  }, [soundMuted, settingsMuted]);

  useEffect(() => {
    soundSynth.setChannelVolumes({
      master: masterVolume,
      bgm: bgmVolume,
      ambience: ambienceVolume,
      sfx: sfxVolume,
      radarUi: radarUiVolume,
    });
  }, [masterVolume, bgmVolume, ambienceVolume, sfxVolume, radarUiVolume]);

  useEffect(() => {
    soundSynth.setStudioTuning({
      pitchSemitones: sfxMasterTune.pitchSemitones,
      filterHz: sfxMasterTune.filterHz,
      punch: sfxMasterTune.punch,
      caveReverbMix,
    });
  }, [sfxMasterTune, caveReverbMix]);

  useFrame((_, rawDelta) => {
    const events = worldRuntime.drainAudioQueue();
    if (events.length > 0) {
      soundSynth.drainRuntimeAudio(events);
    }
    if (!isMuseum) {
      depthSyncAccumRef.current += Math.min(rawDelta, 0.1);
      if (depthSyncAccumRef.current >= 0.25) {
        depthSyncAccumRef.current = 0;
        const depthM = Math.max(0, worldRuntime.surfaceY - worldRuntime.playerPhysics.position[1]);
        musicEngine.setCaveDepth(depthM);
      }
    }
  });

  return null;
}

export function GeoVaultCanvas({ mode = 'island' }: GeoVaultCanvasProps) {
  const isMuseum = mode === 'museum_3d';
  const graphicsQuality = useSettingsStore((s) => s.graphicsQuality);
  const fov = useSettingsStore((s) => s.fov);
  const bloomEnabled = useSettingsStore((s) => s.bloomEnabled);
  const showFps = useSettingsStore((s) => s.showFps);

  const dpr: [number, number] =
    graphicsQuality === 'low' ? [0.75, 1] : graphicsQuality === 'medium' ? [1, 1.5] : [1, 2];

  return (
    <div className="relative h-full w-full overflow-hidden select-none">
      <Canvas
        className="block h-full w-full"
        style={{ width: '100%', height: '100%', display: 'block' }}
        shadows={false}
        dpr={dpr}
        camera={{ fov: isMuseum ? Math.max(58, fov - 6) : fov, near: 0.08, far: 280 }}
        gl={{
          antialias: graphicsQuality !== 'low',
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: isMuseum ? 1.18 : 1.0,
        }}
      >
        <GlobalSceneLighting mode={mode} graphicsQuality={graphicsQuality} />
        <CameraFovSync fov={fov} isMuseum={isMuseum} />
        <AudioQueueBridge isMuseum={isMuseum} />
        <DevMemoryTelemetry />
        <ManifestLoader />
        {mode === 'island' ? (
          <>
            <SkyDome />
            <VoxelWorldRenderer />
            <IslandFoliage />
            <FirstPersonRig mode="island" />
            <PlacedEntities />
            <DigParticles />
            <DigCrackOverlay />
            <CampScene />
            <RemotePlayers />
            <RadarPulseOverlay />
          </>
        ) : (
          <>
            <MuseumScene />
            <FirstPersonRig mode="museum_3d" />
          </>
        )}
        {bloomEnabled &&
          (isMuseum ? (
            <EffectComposer multisampling={0} enableNormalPass={false}>
              <Bloom
                luminanceThreshold={0.95}
                luminanceSmoothing={0.28}
                mipmapBlur
                intensity={0.78}
              />
              <Vignette eskil={false} offset={0.22} darkness={0.5} />
            </EffectComposer>
          ) : (
            <EffectComposer multisampling={0} enableNormalPass={false}>
              <Bloom luminanceThreshold={1.0} luminanceSmoothing={0.25} mipmapBlur intensity={0.62} />
            </EffectComposer>
          ))}
      </Canvas>
      <PointerLockHintPill isMuseum={isMuseum} />
      <FpsCounterOverlay enabled={showFps} />
    </div>
  );
}

export default GeoVaultCanvas;

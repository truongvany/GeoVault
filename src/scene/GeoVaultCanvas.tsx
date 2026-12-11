import { useEffect } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Bloom, EffectComposer } from '@react-three/postprocessing';
import { soundSynth } from '../audio/soundSynth';
import { getChapter } from '../data/chapters';
import { useGameStore } from '../store/useGameStore';
import { worldRuntime } from '../store/worldRuntime';
import { CampScene } from './CampScene';
import { DigParticles } from './DigParticles';
import { FirstPersonRig } from './FirstPersonRig';
import { registerModelManifest, type ModelManifest } from './GlbWithFallback';
import { MuseumScene } from './MuseumScene';
import { PlacedEntities } from './PlacedEntities';
import { RadarPulseOverlay } from './RadarPulseOverlay';
import { RemotePlayers } from './RemotePlayers';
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

function GlobalSceneLighting({ mode }: { mode: 'island' | 'museum_3d' }) {
  const currentChapter = useGameStore((s) => s.currentChapter);
  const chapter = getChapter(currentChapter);

  if (mode === 'museum_3d') {
    return (
      <>
        <color attach="background" args={['#141210']} />
        <hemisphereLight args={['#FFF7ED', '#44403C', 1.15]} />
        <directionalLight
          position={[32, 68, 12]}
          intensity={1.25}
          color="#FEF3C7"
          castShadow={false}
        />
        <directionalLight
          position={[18, 52, -22]}
          intensity={0.65}
          color="#E0F2FE"
          castShadow={false}
        />
      </>
    );
  }

  return (
    <>
      <hemisphereLight args={[chapter.palette.skyTint, '#292524', 0.65]} />
      <directionalLight
        position={[42, 72, 18]}
        intensity={1.15}
        color="#FFF7ED"
        castShadow={false}
      />
    </>
  );
}

function AudioQueueBridge() {
  const soundMuted = useGameStore((s) => s.soundMuted);

  useEffect(() => {
    soundSynth.setMuted(soundMuted);
  }, [soundMuted]);

  useFrame(() => {
    const events = worldRuntime.drainAudioQueue();
    if (events.length > 0) {
      soundSynth.drainRuntimeAudio(events);
    }
  });

  return null;
}

export function GeoVaultCanvas({ mode = 'island' }: GeoVaultCanvasProps) {
  return (
    <div className="relative h-full w-full select-none">
      <Canvas
        shadows={false}
        dpr={[1, 2]}
        camera={{ fov: 72, near: 0.08, far: 140 }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
      >
        <GlobalSceneLighting mode={mode} />
        <AudioQueueBridge />
        <DevMemoryTelemetry />
        <ManifestLoader />
        {mode === 'island' ? (
          <>
            <VoxelWorldRenderer />
            <FirstPersonRig mode="island" />
            <PlacedEntities />
            <DigParticles />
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
        <EffectComposer multisampling={0} enableNormalPass={false}>
          <Bloom luminanceThreshold={1.0} luminanceSmoothing={0.25} mipmapBlur intensity={0.62} />
        </EffectComposer>
      </Canvas>
    </div>
  );
}

export default GeoVaultCanvas;

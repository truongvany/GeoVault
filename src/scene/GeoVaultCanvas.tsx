import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import { Bloom, EffectComposer, ToneMapping, Vignette } from '@react-three/postprocessing';
import { BlendFunction, Effect, ToneMappingMode } from 'postprocessing';
import * as THREE from 'three';
import { musicEngine } from '../audio/musicEngine';
import { soundSynth } from '../audio/soundSynth';
import {
  useSettingsStore,
  type AntialiasingMode,
  type ColorGradingPreset,
  type GraphicsQuality,
  type ShadowQuality,
  type ViewDistanceMode,
} from '../store/settingsStore';
import { useGameStore } from '../store/useGameStore';
import { worldRuntime } from '../store/worldRuntime';
import { AmbientMotes } from './AmbientMotes';
import { CampScene } from './CampScene';
import { DigCrackOverlay } from './DigCrackOverlay';
import { DigParticles } from './DigParticles';
import { FirstPersonRig } from './FirstPersonRig';
import { registerModelManifest, type ModelManifest } from './GlbWithFallback';
import { IslandFoliage } from './IslandFoliage';
import { IslandWater } from './IslandWater';
import { MuseumScene } from './MuseumScene';
import { PlacedEntities } from './PlacedEntities';
import { RadarPulseOverlay } from './RadarPulseOverlay';
import { RemotePlayers } from './RemotePlayers';
import { CHAPTER_ATMOSPHERE, SkyDome, VIEW_DISTANCE_FOG_RANGE } from './SkyDome';
import { VoxelWorldRenderer } from './VoxelWorldRenderer';

interface GpuTelemetrySnapshot {
  drawCalls: number;
  triangles: number;
  dpr: number;
}

const MUSEUM_FOG_BY_VIEW: Readonly<Record<ViewDistanceMode, readonly [number, number]>> = {
  near: [12, 38],
  medium: [14, 48],
  far: [16, 62],
};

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

function RendererSettingsSync({
  isMuseum,
  exposure,
  shadowQuality,
}: {
  isMuseum: boolean;
  exposure: number;
  shadowQuality: ShadowQuality;
}) {
  const { gl, scene } = useThree();
  const prevShadowsEnabledRef = useRef<boolean | null>(null);

  // Live exposure update (applied natively and via ACES_FILMIC ToneMappingEffect inside EffectComposer)
  useEffect(() => {
    gl.toneMappingExposure = (isMuseum ? 1.18 : 1.0) * exposure;
  }, [gl, isMuseum, exposure]);

  // Live shadow map toggle without remounting Canvas (PCFShadowMap = soft PCF without r182+ deprecation warning)
  useEffect(() => {
    const shadowsEnabled = shadowQuality !== 'off';
    gl.shadowMap.enabled = shadowsEnabled;
    gl.shadowMap.type = THREE.PCFShadowMap;
    gl.shadowMap.needsUpdate = true;

    if (prevShadowsEnabledRef.current !== null && prevShadowsEnabledRef.current !== shadowsEnabled) {
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mat = (obj as THREE.Mesh).material;
          if (Array.isArray(mat)) {
            for (let i = 0; i < mat.length; i++) {
              mat[i].needsUpdate = true;
            }
          } else if (mat) {
            mat.needsUpdate = true;
          }
        }
      });
    }
    prevShadowsEnabledRef.current = shadowsEnabled;
  }, [gl, scene, shadowQuality]);

  return null;
}

function GpuTelemetrySampler({
  enabled,
  statsRef,
}: {
  enabled: boolean;
  statsRef: React.MutableRefObject<GpuTelemetrySnapshot>;
}) {
  const { gl } = useThree();

  // Disable per-pass autoReset while telemetry is active so multi-pass EffectComposer draws & tris accumulate cleanly
  useEffect(() => {
    if (!enabled) return;
    gl.info.autoReset = false;
    gl.info.reset();
    return () => {
      gl.info.autoReset = true;
      gl.info.reset();
    };
  }, [gl, enabled]);

  useFrame(({ gl: renderer }) => {
    if (!enabled) return;
    statsRef.current.drawCalls = renderer.info.render.calls;
    statsRef.current.triangles = renderer.info.render.triangles;
    statsRef.current.dpr = renderer.getPixelRatio();
    renderer.info.reset();
  });

  return null;
}

export interface GeoVaultCanvasProps {
  mode?: 'island' | 'museum_3d';
}

function GlobalSceneLighting({
  mode,
  graphicsQuality,
  shadowQuality,
  viewDistance,
}: {
  mode: 'island' | 'museum_3d';
  graphicsQuality: GraphicsQuality;
  shadowQuality: ShadowQuality;
  viewDistance: ViewDistanceMode;
}) {
  const currentChapter = useGameStore((s) => s.currentChapter);
  const sunLightRef = useRef<THREE.DirectionalLight | null>(null);
  const sunTargetRef = useRef<THREE.Object3D | null>(null);

  const isIsland = mode === 'island';
  const shadowsOn = isIsland && shadowQuality !== 'off';
  const shadowMapSize = shadowQuality === 'high' ? 2048 : 1024;

  // Aim outdoor sun at 64x64 island center [32, 10, 32] & live-resize shadow map cleanly (1024 <-> 2048)
  useEffect(() => {
    if (!isIsland) return;
    const light = sunLightRef.current;
    if (!light) return;

    if (sunTargetRef.current) {
      light.target = sunTargetRef.current;
      sunTargetRef.current.updateMatrixWorld();
    }

    if (light.shadow.mapSize.x !== shadowMapSize || light.shadow.mapSize.y !== shadowMapSize) {
      light.shadow.mapSize.set(shadowMapSize, shadowMapSize);
      if (light.shadow.map) {
        light.shadow.map.dispose();
        light.shadow.map = null;
      }
    }

    const cam = light.shadow.camera;
    cam.left = -38;
    cam.right = 38;
    cam.top = 38;
    cam.bottom = -38;
    cam.near = 10;
    cam.far = 140;
    cam.updateProjectionMatrix();
    light.shadow.needsUpdate = true;
  }, [isIsland, shadowMapSize, shadowsOn]);

  if (mode === 'museum_3d') {
    const envResolution = graphicsQuality === 'low' ? 64 : graphicsQuality === 'medium' ? 128 : 256;
    const [museumFogNear, museumFogFar] = MUSEUM_FOG_BY_VIEW[viewDistance];
    return (
      <>
        <color attach="background" args={['#0B0907']} />
        <fog attach="fog" args={['#0B0907', museumFogNear, museumFogFar]} />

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

        {/* Balanced Grand Museum Architectural Lighting (0 PointLights, 0 Shadow Casters) */}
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

  const atmosphere = CHAPTER_ATMOSPHERE[currentChapter] ?? CHAPTER_ATMOSPHERE.dong_son;
  const [islandFogNear, islandFogFar] = VIEW_DISTANCE_FOG_RANGE[viewDistance];

  return (
    <>
      <color attach="background" args={[atmosphere.horizonColor]} />
      <fog attach="fog" args={[atmosphere.horizonColor, islandFogNear, islandFogFar]} />
      <hemisphereLight args={['#CFE8FF', '#4B6B35', 0.85]} />
      <object3D ref={sunTargetRef} position={[32, 10, 32]} />
      <directionalLight
        ref={sunLightRef}
        position={[66, 72, 51]}
        intensity={1.35}
        color={atmosphere.sunColor}
        castShadow={shadowsOn}
        shadow-mapSize={[shadowMapSize, shadowMapSize]}
        shadow-camera-left={-38}
        shadow-camera-right={38}
        shadow-camera-top={38}
        shadow-camera-bottom={-38}
        shadow-camera-near={10}
        shadow-camera-far={140}
        shadow-bias={-0.0005}
        shadow-normalBias={0.035}
        shadow-radius={shadowQuality === 'high' ? 2.5 : 1.75}
      />
    </>
  );
}

const SAFE_COLOR_GRADE_FRAGMENT = /* glsl */ `
uniform float uBrightness;
uniform float uContrast;
uniform float uSaturation;
uniform vec3 uWarmTint;

void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  // Clamp strictly into [0, 1] before grading so dark obsidian pixels never go negative -> pow(neg) NaN white blowout
  vec3 c = clamp(inputColor.rgb, 0.0, 1.0);
  // Subtle preset color balance (heritage gold / vivid crisp / cinematic warm amber)
  c *= uWarmTint;
  // Smooth S-curve contrast maps 0 -> 0 and 1 -> 1 cleanly without crushing blacks or going negative
  vec3 sCurve = c * c * (3.0 - 2.0 * c);
  c = mix(c, sCurve, uContrast);
  // Multiplicative brightness trim preserves true zero black
  c *= (1.0 + uBrightness);
  // Rec.709 luminance-preserving saturation strictly clamped to [0, 1]
  float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(luma), c, 1.0 + uSaturation);
  outputColor = vec4(clamp(c, 0.0, 1.0), inputColor.a);
}
`;

class SafeColorGradeEffect extends Effect {
  constructor() {
    super('SafeColorGradeEffect', SAFE_COLOR_GRADE_FRAGMENT, {
      blendFunction: BlendFunction.SRC,
      uniforms: new Map<string, THREE.Uniform<unknown>>([
        ['uBrightness', new THREE.Uniform(0)],
        ['uContrast', new THREE.Uniform(0.14)],
        ['uSaturation', new THREE.Uniform(0.05)],
        ['uWarmTint', new THREE.Uniform(new THREE.Vector3(1.02, 1.0, 0.97))],
      ]),
    });
  }

  setGrade(brightness: number, contrast: number, saturation: number, tint: readonly [number, number, number]): void {
    const uBrightness = this.uniforms.get('uBrightness');
    const uContrast = this.uniforms.get('uContrast');
    const uSaturation = this.uniforms.get('uSaturation');
    const uWarmTint = this.uniforms.get('uWarmTint');
    if (uBrightness) uBrightness.value = brightness;
    if (uContrast) uContrast.value = contrast;
    if (uSaturation) uSaturation.value = saturation;
    if (uWarmTint && uWarmTint.value instanceof THREE.Vector3) {
      uWarmTint.value.set(tint[0], tint[1], tint[2]);
    }
  }
}

const COLOR_GRADING_PRESETS: Readonly<
  Record<
    ColorGradingPreset,
    {
      brightness: number;
      contrast: number;
      saturation: number;
      tint: readonly [number, number, number];
    }
  >
> = {
  heritage: {
    brightness: 0.0,
    contrast: 0.14,
    saturation: 0.05,
    tint: [1.02, 1.0, 0.97],
  },
  vivid: {
    brightness: 0.06,
    contrast: 0.32,
    saturation: 0.22,
    tint: [1.0, 1.01, 1.02],
  },
  cinematic: {
    brightness: -0.05,
    contrast: 0.34,
    saturation: -0.08,
    tint: [1.05, 0.99, 0.91],
  },
};

function PostProcessingRig({
  isMuseum,
  bloomEnabled,
  vignetteEnabled,
  colorGrading,
  antialiasing,
}: {
  isMuseum: boolean;
  bloomEnabled: boolean;
  vignetteEnabled: boolean;
  colorGrading: ColorGradingPreset;
  antialiasing: AntialiasingMode;
}) {
  const gradeEffect = useMemo(() => new SafeColorGradeEffect(), []);

  useEffect(() => {
    const preset = COLOR_GRADING_PRESETS[colorGrading];
    gradeEffect.setGrade(preset.brightness, preset.contrast, preset.saturation, preset.tint);
  }, [gradeEffect, colorGrading]);

  useEffect(() => {
    return () => {
      gradeEffect.dispose();
    };
  }, [gradeEffect]);

  const postActive =
    bloomEnabled || vignetteEnabled || colorGrading !== 'heritage' || antialiasing !== 'off';
  if (!postActive) return null;

  const msaaSamples = antialiasing === 'msaa4' ? 4 : antialiasing === 'msaa2' ? 2 : 0;

  const showVignette = vignetteEnabled || colorGrading === 'cinematic';
  const vignetteOffset = colorGrading === 'cinematic' ? 0.18 : isMuseum ? 0.22 : 0.28;
  const vignetteDarkness =
    colorGrading === 'cinematic'
      ? vignetteEnabled
        ? 0.62
        : 0.42
      : isMuseum
        ? 0.48
        : 0.34;

  return (
    <EffectComposer multisampling={msaaSamples} enableNormalPass={false}>
      {bloomEnabled ? (
        <Bloom
          luminanceThreshold={isMuseum ? 0.95 : 1.0}
          luminanceSmoothing={isMuseum ? 0.28 : 0.25}
          mipmapBlur
          intensity={isMuseum ? 0.78 : 0.62}
        />
      ) : null}
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <primitive object={gradeEffect} />
      {showVignette ? (
        <Vignette eskil={false} offset={vignetteOffset} darkness={vignetteDarkness} />
      ) : null}
    </EffectComposer>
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

function formatTriangles(tris: number): string {
  if (tris >= 1_000_000) return `${(tris / 1_000_000).toFixed(2)}M`;
  if (tris >= 1_000) return `${(tris / 1_000).toFixed(1)}k`;
  return `${tris}`;
}

function PerformanceTelemetryOverlay({
  showFps,
  showGpuTelemetry,
  gpuStatsRef,
}: {
  showFps: boolean;
  showGpuTelemetry: boolean;
  gpuStatsRef: React.MutableRefObject<GpuTelemetrySnapshot>;
}) {
  const active = showFps || showGpuTelemetry;
  const [telemetry, setTelemetry] = useState<{
    fps: number;
    drawCalls: number;
    triangles: number;
    dpr: number;
  }>({ fps: 60, drawCalls: 0, triangles: 0, dpr: 1 });

  useEffect(() => {
    if (!active) return;
    let rafId = 0;
    let frames = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      frames += 1;
      const elapsed = now - lastTime;
      if (elapsed >= 400) {
        const nextFps = Math.round((frames * 1000) / elapsed);
        const snap = gpuStatsRef.current;
        setTelemetry({
          fps: nextFps,
          drawCalls: snap.drawCalls,
          triangles: snap.triangles,
          dpr: snap.dpr,
        });
        frames = 0;
        lastTime = now;
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [active, gpuStatsRef]);

  if (!active) return null;

  const fpsColor =
    telemetry.fps >= 50
      ? 'text-emerald-300'
      : telemetry.fps >= 30
        ? 'text-amber-300'
        : 'text-rose-300';

  if (showGpuTelemetry) {
    return (
      <div
        aria-label="Thông số hiệu năng GPU"
        className="pointer-events-none fixed bottom-4 right-4 z-40 flex items-center gap-2 whitespace-nowrap rounded-lg border border-[#D4A359]/35 bg-[#0B0907]/88 px-3 py-1.5 font-mono text-[11px] font-semibold tabular-nums text-stone-200 shadow-[0_8px_24px_rgba(0,0,0,0.65)] backdrop-blur-md"
      >
        <span className={`font-bold ${fpsColor}`}>{telemetry.fps} FPS</span>
        <span className="text-stone-600">·</span>
        <span>
          <span className="text-amber-200/95">{telemetry.drawCalls}</span>{' '}
          <span className="text-stone-400">Draws</span>
        </span>
        <span className="text-stone-600">·</span>
        <span>
          <span className="text-amber-200/95">{formatTriangles(telemetry.triangles)}</span>{' '}
          <span className="text-stone-400">Tris</span>
        </span>
        <span className="text-stone-600">·</span>
        <span>
          <span className="text-sky-300">{telemetry.dpr.toFixed(2)}×</span>{' '}
          <span className="text-stone-400">DPR</span>
        </span>
      </div>
    );
  }

  const borderTone =
    telemetry.fps >= 50
      ? 'border-emerald-400/35'
      : telemetry.fps >= 30
        ? 'border-amber-400/35'
        : 'border-rose-400/40';

  return (
    <div
      aria-label="Tốc độ khung hình FPS"
      className={`pointer-events-none fixed bottom-4 right-4 z-40 rounded-lg border bg-[#0B0907]/85 px-2.5 py-1 font-mono text-xs font-bold tabular-nums shadow-lg backdrop-blur-md ${fpsColor} ${borderTone}`}
    >
      {telemetry.fps} FPS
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
  const renderScale = useSettingsStore((s) => s.renderScale);
  const shadowQuality = useSettingsStore((s) => s.shadowQuality);
  const viewDistance = useSettingsStore((s) => s.viewDistance);
  const exposure = useSettingsStore((s) => s.exposure);
  const antialiasing = useSettingsStore((s) => s.antialiasing);
  const colorGrading = useSettingsStore((s) => s.colorGrading);
  const fov = useSettingsStore((s) => s.fov);
  const bloomEnabled = useSettingsStore((s) => s.bloomEnabled);
  const vignetteEnabled = useSettingsStore((s) => s.vignetteEnabled);
  const showFps = useSettingsStore((s) => s.showFps);
  const showGpuTelemetry = useSettingsStore((s) => s.showGpuTelemetry);

  const gpuStatsRef = useRef<GpuTelemetrySnapshot>({
    drawCalls: 0,
    triangles: 0,
    dpr: 1,
  });

  return (
    <div className="relative h-full w-full overflow-hidden select-none">
      <Canvas
        className="block h-full w-full"
        style={{ width: '100%', height: '100%', display: 'block' }}
        shadows={shadowQuality !== 'off' ? 'percentage' : false}
        dpr={renderScale}
        camera={{ fov: isMuseum ? Math.max(58, fov - 6) : fov, near: 0.08, far: 280 }}
        gl={{
          antialias: antialiasing !== 'off',
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: (isMuseum ? 1.18 : 1.0) * exposure,
        }}
      >
        <RendererSettingsSync
          isMuseum={isMuseum}
          exposure={exposure}
          shadowQuality={shadowQuality}
        />
        <GlobalSceneLighting
          mode={mode}
          graphicsQuality={graphicsQuality}
          shadowQuality={shadowQuality}
          viewDistance={viewDistance}
        />
        <CameraFovSync fov={fov} isMuseum={isMuseum} />
        <AudioQueueBridge isMuseum={isMuseum} />
        <GpuTelemetrySampler enabled={showGpuTelemetry} statsRef={gpuStatsRef} />
        <DevMemoryTelemetry />
        <ManifestLoader />
        {mode === 'island' ? (
          <>
            <SkyDome />
            <IslandWater />
            <VoxelWorldRenderer />
            <IslandFoliage />
            <AmbientMotes />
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
        <PostProcessingRig
          isMuseum={isMuseum}
          bloomEnabled={bloomEnabled}
          vignetteEnabled={vignetteEnabled}
          colorGrading={colorGrading}
          antialiasing={antialiasing}
        />
      </Canvas>
      <PointerLockHintPill isMuseum={isMuseum} />
      <PerformanceTelemetryOverlay
        showFps={showFps}
        showGpuTelemetry={showGpuTelemetry}
        gpuStatsRef={gpuStatsRef}
      />
    </div>
  );
}

export default GeoVaultCanvas;

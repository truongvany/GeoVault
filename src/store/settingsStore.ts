/**
 * settingsStore.ts — Persistent Game Settings Store (Track A Pure TypeScript).
 * Covers Audio (Master / BGM / Ambience / SFX / Radar & UI / Reverb / Tune + Mute),
 * Graphics (4 Presets + auto 'custom', Render Scale, Sun Shadows, View Distance, Exposure,
 * Particle Density, MSAA, Color Grading, Bloom, Vignette, Camera Shake, FPS & GPU Telemetry),
 * and Controls (Mouse Sensitivity, Invert Y).
 * Hard Guardrail: ZERO Three.js, ZERO direct window/document references; isolated StorageAdapter.
 */

import { create } from 'zustand';
import type { StorageAdapter } from './useGameStore';

export const SETTINGS_STORAGE_KEY = 'geovault_settings_v1';

export type GraphicsQuality = 'low' | 'medium' | 'high' | 'ultra' | 'custom';
export type GraphicsPresetId = Exclude<GraphicsQuality, 'custom'>;
export type ShadowQuality = 'off' | 'medium' | 'high';
export type ViewDistanceMode = 'near' | 'medium' | 'far';
export type ParticleDensity = 'low' | 'medium' | 'high';
export type AntialiasingMode = 'off' | 'msaa2' | 'msaa4';
export type ColorGradingPreset = 'heritage' | 'vivid' | 'cinematic';

export interface GraphicsPresetConfig {
  renderScale: number;
  shadowQuality: ShadowQuality;
  viewDistance: ViewDistanceMode;
  particleDensity: ParticleDensity;
  antialiasing: AntialiasingMode;
  bloomEnabled: boolean;
  vignetteEnabled: boolean;
}

export const GRAPHICS_PRESET_CONFIGS: Readonly<
  Record<GraphicsPresetId, Readonly<GraphicsPresetConfig>>
> = {
  low: {
    renderScale: 1.0,
    shadowQuality: 'off',
    viewDistance: 'near',
    particleDensity: 'low',
    antialiasing: 'off',
    bloomEnabled: false,
    vignetteEnabled: false,
  },
  medium: {
    renderScale: 1.25,
    shadowQuality: 'medium',
    viewDistance: 'medium',
    particleDensity: 'medium',
    antialiasing: 'msaa2',
    bloomEnabled: true,
    vignetteEnabled: true,
  },
  high: {
    renderScale: 1.5,
    shadowQuality: 'high',
    viewDistance: 'far',
    particleDensity: 'high',
    antialiasing: 'msaa4',
    bloomEnabled: true,
    vignetteEnabled: true,
  },
  ultra: {
    renderScale: 2.0,
    shadowQuality: 'high',
    viewDistance: 'far',
    particleDensity: 'high',
    antialiasing: 'msaa4',
    bloomEnabled: true,
    vignetteEnabled: true,
  },
};

const PRESET_ORDER: readonly GraphicsPresetId[] = ['low', 'medium', 'high', 'ultra'];

const PRESET_CONTROLLED_KEYS: ReadonlyArray<keyof GraphicsPresetConfig> = [
  'renderScale',
  'shadowQuality',
  'viewDistance',
  'particleDensity',
  'antialiasing',
  'bloomEnabled',
  'vignetteEnabled',
];

export interface SfxMasterTune {
  pitchSemitones: number; // -6..+6
  filterHz: number; // 1200..16000
  punch: number; // 0.5..1.5
}

export interface GameSettingsData {
  // Audio
  muted: boolean;
  masterVolume: number; // 0..1
  bgmVolume: number; // 0..1
  ambienceVolume: number; // 0..1
  sfxVolume: number; // 0..1
  radarUiVolume: number; // 0..1
  caveReverbMix: number; // 0..1
  sfxMasterTune: SfxMasterTune;

  // Graphics
  graphicsQuality: GraphicsQuality;
  renderScale: number; // 0.75..2.0 (step 0.05)
  shadowQuality: ShadowQuality;
  viewDistance: ViewDistanceMode;
  exposure: number; // 0.75..1.45 (step 0.05)
  particleDensity: ParticleDensity;
  antialiasing: AntialiasingMode;
  colorGrading: ColorGradingPreset;
  fov: number; // 60..95
  bloomEnabled: boolean;
  vignetteEnabled: boolean;
  cameraShakeEnabled: boolean;
  showFps: boolean;
  showGpuTelemetry: boolean;

  // Controls
  mouseSensitivity: number; // 0.4..2.5
  invertY: boolean;
}

export interface SettingsStoreState extends GameSettingsData {
  updateSettings(patch: Partial<GameSettingsData>): void;
  setGraphicsQuality(quality: GraphicsQuality): void;
  setMuted(muted: boolean): void;
  toggleMuted(): void;
  resetDefaults(): void;
  hydrateFromStorage(): GameSettingsData;
}

export const DEFAULT_SFX_MASTER_TUNE: Readonly<SfxMasterTune> = {
  pitchSemitones: 0,
  filterHz: 12000,
  punch: 1.0,
};

export const DEFAULT_GAME_SETTINGS: Readonly<GameSettingsData> = {
  muted: false,
  masterVolume: 0.75,
  bgmVolume: 0.42,
  ambienceVolume: 0.52,
  sfxVolume: 0.85,
  radarUiVolume: 0.85,
  caveReverbMix: 0.34,
  sfxMasterTune: { ...DEFAULT_SFX_MASTER_TUNE },
  graphicsQuality: 'high',
  ...GRAPHICS_PRESET_CONFIGS.high,
  exposure: 1.0,
  colorGrading: 'heritage',
  fov: 72,
  cameraShakeEnabled: true,
  showFps: false,
  showGpuTelemetry: false,
  mouseSensitivity: 1.0,
  invertY: false,
};

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return v < min ? min : v > max ? max : v;
}

function roundStep05(v: number): number {
  return Math.round(v * 20) / 20;
}

function isGraphicsPresetId(value: unknown): value is GraphicsPresetId {
  return value === 'low' || value === 'medium' || value === 'high' || value === 'ultra';
}

function isGraphicsQuality(value: unknown): value is GraphicsQuality {
  return isGraphicsPresetId(value) || value === 'custom';
}

function isShadowQuality(value: unknown): value is ShadowQuality {
  return value === 'off' || value === 'medium' || value === 'high';
}

function isViewDistanceMode(value: unknown): value is ViewDistanceMode {
  return value === 'near' || value === 'medium' || value === 'far';
}

function isParticleDensity(value: unknown): value is ParticleDensity {
  return value === 'low' || value === 'medium' || value === 'high';
}

function isAntialiasingMode(value: unknown): value is AntialiasingMode {
  return value === 'off' || value === 'msaa2' || value === 'msaa4';
}

function isColorGradingPreset(value: unknown): value is ColorGradingPreset {
  return value === 'heritage' || value === 'vivid' || value === 'cinematic';
}

function cloneDefaultSettings(): GameSettingsData {
  return {
    ...DEFAULT_GAME_SETTINGS,
    sfxMasterTune: { ...DEFAULT_SFX_MASTER_TUNE },
  };
}

export function detectMatchingGraphicsPreset(
  settings: Pick<
    GameSettingsData,
    | 'renderScale'
    | 'shadowQuality'
    | 'viewDistance'
    | 'particleDensity'
    | 'antialiasing'
    | 'bloomEnabled'
    | 'vignetteEnabled'
  >,
): GraphicsPresetId | null {
  for (const presetId of PRESET_ORDER) {
    const cfg = GRAPHICS_PRESET_CONFIGS[presetId];
    if (
      Math.abs(settings.renderScale - cfg.renderScale) < 0.001 &&
      settings.shadowQuality === cfg.shadowQuality &&
      settings.viewDistance === cfg.viewDistance &&
      settings.particleDensity === cfg.particleDensity &&
      settings.antialiasing === cfg.antialiasing &&
      settings.bloomEnabled === cfg.bloomEnabled &&
      settings.vignetteEnabled === cfg.vignetteEnabled
    ) {
      return presetId;
    }
  }
  return null;
}

function hasAnyPresetControlledField(patch: Partial<GameSettingsData>): boolean {
  for (const key of PRESET_CONTROLLED_KEYS) {
    if (patch[key] !== undefined) return true;
  }
  return false;
}

export function sanitizeGameSettings(
  raw: Partial<GameSettingsData> | null | undefined,
  fallback: GameSettingsData = cloneDefaultSettings(),
): GameSettingsData {
  if (!raw || typeof raw !== 'object') {
    return {
      ...fallback,
      sfxMasterTune: { ...fallback.sfxMasterTune },
    };
  }

  // Legacy v1 migration: if a stored/input object specifies a preset graphicsQuality
  // without any of the newly introduced M12 graphics fields, seed missing preset fields
  // from that preset's canonical config so old 'low' / 'medium' saves stay faithful.
  const isLegacyPresetPayload =
    isGraphicsPresetId(raw.graphicsQuality) &&
    raw.renderScale === undefined &&
    raw.shadowQuality === undefined &&
    raw.viewDistance === undefined &&
    raw.particleDensity === undefined &&
    raw.antialiasing === undefined &&
    raw.vignetteEnabled === undefined;

  const presetFallback: GraphicsPresetConfig = isLegacyPresetPayload
    ? GRAPHICS_PRESET_CONFIGS[raw.graphicsQuality as GraphicsPresetId]
    : fallback;

  const rawTune = raw.sfxMasterTune;
  const fbTune = fallback.sfxMasterTune ?? DEFAULT_SFX_MASTER_TUNE;
  const sfxMasterTune: SfxMasterTune = {
    pitchSemitones:
      typeof rawTune?.pitchSemitones === 'number' && Number.isFinite(rawTune.pitchSemitones)
        ? Math.round(clamp(rawTune.pitchSemitones, -6, 6) * 2) / 2
        : fbTune.pitchSemitones,
    filterHz:
      typeof rawTune?.filterHz === 'number' && Number.isFinite(rawTune.filterHz)
        ? Math.round(clamp(rawTune.filterHz, 1200, 16000))
        : fbTune.filterHz,
    punch:
      typeof rawTune?.punch === 'number' && Number.isFinite(rawTune.punch)
        ? Math.round(clamp(rawTune.punch, 0.5, 1.5) * 100) / 100
        : fbTune.punch,
  };

  const renderScale =
    typeof raw.renderScale === 'number' && Number.isFinite(raw.renderScale)
      ? roundStep05(clamp(raw.renderScale, 0.75, 2.0))
      : presetFallback.renderScale;

  const shadowQuality = isShadowQuality(raw.shadowQuality)
    ? raw.shadowQuality
    : presetFallback.shadowQuality;

  const viewDistance = isViewDistanceMode(raw.viewDistance)
    ? raw.viewDistance
    : presetFallback.viewDistance;

  const particleDensity = isParticleDensity(raw.particleDensity)
    ? raw.particleDensity
    : presetFallback.particleDensity;

  const antialiasing = isAntialiasingMode(raw.antialiasing)
    ? raw.antialiasing
    : presetFallback.antialiasing;

  const bloomEnabled =
    typeof raw.bloomEnabled === 'boolean' ? raw.bloomEnabled : presetFallback.bloomEnabled;

  const vignetteEnabled =
    typeof raw.vignetteEnabled === 'boolean' ? raw.vignetteEnabled : presetFallback.vignetteEnabled;

  let graphicsQuality: GraphicsQuality = isGraphicsQuality(raw.graphicsQuality)
    ? raw.graphicsQuality
    : fallback.graphicsQuality;

  if (isLegacyPresetPayload) {
    const matched = detectMatchingGraphicsPreset({
      renderScale,
      shadowQuality,
      viewDistance,
      particleDensity,
      antialiasing,
      bloomEnabled,
      vignetteEnabled,
    });
    graphicsQuality = matched ?? 'custom';
  }

  return {
    muted: typeof raw.muted === 'boolean' ? raw.muted : fallback.muted,
    masterVolume:
      typeof raw.masterVolume === 'number' && Number.isFinite(raw.masterVolume)
        ? Math.round(clamp(raw.masterVolume, 0, 1) * 100) / 100
        : fallback.masterVolume,
    bgmVolume:
      typeof raw.bgmVolume === 'number' && Number.isFinite(raw.bgmVolume)
        ? Math.round(clamp(raw.bgmVolume, 0, 1) * 100) / 100
        : fallback.bgmVolume,
    ambienceVolume:
      typeof raw.ambienceVolume === 'number' && Number.isFinite(raw.ambienceVolume)
        ? Math.round(clamp(raw.ambienceVolume, 0, 1) * 100) / 100
        : fallback.ambienceVolume,
    sfxVolume:
      typeof raw.sfxVolume === 'number' && Number.isFinite(raw.sfxVolume)
        ? Math.round(clamp(raw.sfxVolume, 0, 1) * 100) / 100
        : fallback.sfxVolume,
    radarUiVolume:
      typeof raw.radarUiVolume === 'number' && Number.isFinite(raw.radarUiVolume)
        ? Math.round(clamp(raw.radarUiVolume, 0, 1) * 100) / 100
        : fallback.radarUiVolume,
    caveReverbMix:
      typeof raw.caveReverbMix === 'number' && Number.isFinite(raw.caveReverbMix)
        ? Math.round(clamp(raw.caveReverbMix, 0, 1) * 100) / 100
        : fallback.caveReverbMix,
    sfxMasterTune,
    graphicsQuality,
    renderScale,
    shadowQuality,
    viewDistance,
    exposure:
      typeof raw.exposure === 'number' && Number.isFinite(raw.exposure)
        ? roundStep05(clamp(raw.exposure, 0.75, 1.45))
        : fallback.exposure,
    particleDensity,
    antialiasing,
    colorGrading: isColorGradingPreset(raw.colorGrading)
      ? raw.colorGrading
      : fallback.colorGrading,
    fov:
      typeof raw.fov === 'number' && Number.isFinite(raw.fov)
        ? Math.round(clamp(raw.fov, 60, 95))
        : fallback.fov,
    bloomEnabled,
    vignetteEnabled,
    cameraShakeEnabled:
      typeof raw.cameraShakeEnabled === 'boolean'
        ? raw.cameraShakeEnabled
        : fallback.cameraShakeEnabled,
    showFps: typeof raw.showFps === 'boolean' ? raw.showFps : fallback.showFps,
    showGpuTelemetry:
      typeof raw.showGpuTelemetry === 'boolean'
        ? raw.showGpuTelemetry
        : fallback.showGpuTelemetry,
    mouseSensitivity:
      typeof raw.mouseSensitivity === 'number' && Number.isFinite(raw.mouseSensitivity)
        ? Math.round(clamp(raw.mouseSensitivity, 0.4, 2.5) * 100) / 100
        : fallback.mouseSensitivity,
    invertY: typeof raw.invertY === 'boolean' ? raw.invertY : fallback.invertY,
  };
}

function createDefaultSettingsStorage(): StorageAdapter {
  return {
    getItem(key: string): string | null {
      try {
        const storage = (globalThis as { localStorage?: StorageAdapter }).localStorage;
        return storage ? storage.getItem(key) : null;
      } catch {
        return null;
      }
    },
    setItem(key: string, value: string): void {
      try {
        const storage = (globalThis as { localStorage?: StorageAdapter }).localStorage;
        storage?.setItem(key, value);
      } catch {
        // Ignore storage quota / privacy mode failures
      }
    },
    removeItem(key: string): void {
      try {
        const storage = (globalThis as { localStorage?: StorageAdapter }).localStorage;
        storage?.removeItem(key);
      } catch {
        // Ignore storage failures
      }
    },
  };
}

let settingsStorage: StorageAdapter = createDefaultSettingsStorage();

export function setSettingsStorageAdapter(adapter: StorageAdapter): void {
  settingsStorage = adapter;
}

function readStoredSettings(): GameSettingsData {
  try {
    const raw = settingsStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return cloneDefaultSettings();
    const parsed = JSON.parse(raw) as Partial<GameSettingsData>;
    return sanitizeGameSettings(parsed);
  } catch {
    return cloneDefaultSettings();
  }
}

function writeStoredSettings(data: GameSettingsData): void {
  try {
    settingsStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore serialization/quota errors
  }
}

function pickData(state: SettingsStoreState): GameSettingsData {
  return {
    muted: state.muted,
    masterVolume: state.masterVolume,
    bgmVolume: state.bgmVolume,
    ambienceVolume: state.ambienceVolume,
    sfxVolume: state.sfxVolume,
    radarUiVolume: state.radarUiVolume,
    caveReverbMix: state.caveReverbMix,
    sfxMasterTune: { ...state.sfxMasterTune },
    graphicsQuality: state.graphicsQuality,
    renderScale: state.renderScale,
    shadowQuality: state.shadowQuality,
    viewDistance: state.viewDistance,
    exposure: state.exposure,
    particleDensity: state.particleDensity,
    antialiasing: state.antialiasing,
    colorGrading: state.colorGrading,
    fov: state.fov,
    bloomEnabled: state.bloomEnabled,
    vignetteEnabled: state.vignetteEnabled,
    cameraShakeEnabled: state.cameraShakeEnabled,
    showFps: state.showFps,
    showGpuTelemetry: state.showGpuTelemetry,
    mouseSensitivity: state.mouseSensitivity,
    invertY: state.invertY,
  };
}

export const useSettingsStore = create<SettingsStoreState>((set, get) => ({
  ...readStoredSettings(),

  updateSettings(patch) {
    const merged = sanitizeGameSettings(patch, pickData(get()));
    if (patch.graphicsQuality === undefined && hasAnyPresetControlledField(patch)) {
      merged.graphicsQuality = detectMatchingGraphicsPreset(merged) ?? 'custom';
    }
    writeStoredSettings(merged);
    set(merged);
  },

  setGraphicsQuality(quality) {
    const current = pickData(get());
    const next: GameSettingsData = isGraphicsPresetId(quality)
      ? {
          ...current,
          graphicsQuality: quality,
          ...GRAPHICS_PRESET_CONFIGS[quality],
        }
      : {
          ...current,
          graphicsQuality: 'custom',
        };
    writeStoredSettings(next);
    set(next);
  },

  setMuted(muted) {
    const current = pickData(get());
    const next: GameSettingsData = { ...current, muted };
    writeStoredSettings(next);
    set(next);
  },

  toggleMuted() {
    const current = pickData(get());
    const next: GameSettingsData = { ...current, muted: !current.muted };
    writeStoredSettings(next);
    set(next);
  },

  resetDefaults() {
    const defaults = cloneDefaultSettings();
    writeStoredSettings(defaults);
    set(defaults);
  },

  hydrateFromStorage() {
    const loaded = readStoredSettings();
    set(loaded);
    return loaded;
  },
}));

/**
 * settingsStore.ts — Persistent Game Settings Store (Track A Pure TypeScript).
 * Covers Audio (Master / SFX / Radar & UI + Mute), Graphics (Quality Preset, FOV, Bloom, FPS Counter),
 * and Controls (Mouse Sensitivity, Invert Y).
 * Hard Guardrail: ZERO Three.js, ZERO direct window/document references; isolated StorageAdapter.
 */

import { create } from 'zustand';
import type { StorageAdapter } from './useGameStore';

export const SETTINGS_STORAGE_KEY = 'geovault_settings_v1';

export type GraphicsQuality = 'low' | 'medium' | 'high';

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
  fov: number; // 60..95
  bloomEnabled: boolean;
  showFps: boolean;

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
  fov: 72,
  bloomEnabled: true,
  showFps: false,
  mouseSensitivity: 1.0,
  invertY: false,
};

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return v < min ? min : v > max ? max : v;
}

function isGraphicsQuality(value: unknown): value is GraphicsQuality {
  return value === 'low' || value === 'medium' || value === 'high';
}

export function sanitizeGameSettings(
  raw: Partial<GameSettingsData> | null | undefined,
  fallback: GameSettingsData = {
    ...DEFAULT_GAME_SETTINGS,
    sfxMasterTune: { ...DEFAULT_SFX_MASTER_TUNE },
  },
): GameSettingsData {
  if (!raw || typeof raw !== 'object') {
    return {
      ...fallback,
      sfxMasterTune: { ...fallback.sfxMasterTune },
    };
  }
  const rawTune = raw.sfxMasterTune;
  const fbTune = fallback.sfxMasterTune ?? DEFAULT_SFX_MASTER_TUNE;
  const sfxMasterTune: SfxMasterTune = {
    pitchSemitones:
      typeof rawTune?.pitchSemitones === 'number'
        ? Math.round(clamp(rawTune.pitchSemitones, -6, 6) * 2) / 2
        : fbTune.pitchSemitones,
    filterHz:
      typeof rawTune?.filterHz === 'number'
        ? Math.round(clamp(rawTune.filterHz, 1200, 16000))
        : fbTune.filterHz,
    punch:
      typeof rawTune?.punch === 'number'
        ? Math.round(clamp(rawTune.punch, 0.5, 1.5) * 100) / 100
        : fbTune.punch,
  };

  return {
    muted: typeof raw.muted === 'boolean' ? raw.muted : fallback.muted,
    masterVolume:
      typeof raw.masterVolume === 'number'
        ? Math.round(clamp(raw.masterVolume, 0, 1) * 100) / 100
        : fallback.masterVolume,
    bgmVolume:
      typeof raw.bgmVolume === 'number'
        ? Math.round(clamp(raw.bgmVolume, 0, 1) * 100) / 100
        : fallback.bgmVolume,
    ambienceVolume:
      typeof raw.ambienceVolume === 'number'
        ? Math.round(clamp(raw.ambienceVolume, 0, 1) * 100) / 100
        : fallback.ambienceVolume,
    sfxVolume:
      typeof raw.sfxVolume === 'number'
        ? Math.round(clamp(raw.sfxVolume, 0, 1) * 100) / 100
        : fallback.sfxVolume,
    radarUiVolume:
      typeof raw.radarUiVolume === 'number'
        ? Math.round(clamp(raw.radarUiVolume, 0, 1) * 100) / 100
        : fallback.radarUiVolume,
    caveReverbMix:
      typeof raw.caveReverbMix === 'number'
        ? Math.round(clamp(raw.caveReverbMix, 0, 1) * 100) / 100
        : fallback.caveReverbMix,
    sfxMasterTune,
    graphicsQuality: isGraphicsQuality(raw.graphicsQuality)
      ? raw.graphicsQuality
      : fallback.graphicsQuality,
    fov: typeof raw.fov === 'number' ? Math.round(clamp(raw.fov, 60, 95)) : fallback.fov,
    bloomEnabled:
      typeof raw.bloomEnabled === 'boolean' ? raw.bloomEnabled : fallback.bloomEnabled,
    showFps: typeof raw.showFps === 'boolean' ? raw.showFps : fallback.showFps,
    mouseSensitivity:
      typeof raw.mouseSensitivity === 'number'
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
    if (!raw) return { ...DEFAULT_GAME_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<GameSettingsData>;
    return sanitizeGameSettings(parsed);
  } catch {
    return { ...DEFAULT_GAME_SETTINGS };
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
    fov: state.fov,
    bloomEnabled: state.bloomEnabled,
    showFps: state.showFps,
    mouseSensitivity: state.mouseSensitivity,
    invertY: state.invertY,
  };
}

export const useSettingsStore = create<SettingsStoreState>((set, get) => ({
  ...readStoredSettings(),

  updateSettings(patch) {
    const merged = sanitizeGameSettings(patch, pickData(get()));
    writeStoredSettings(merged);
    set(merged);
  },

  setGraphicsQuality(quality) {
    const current = pickData(get());
    const next: GameSettingsData = {
      ...current,
      graphicsQuality: quality,
      bloomEnabled: quality !== 'low',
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
    const defaults: GameSettingsData = {
      ...DEFAULT_GAME_SETTINGS,
      sfxMasterTune: { ...DEFAULT_SFX_MASTER_TUNE },
    };
    writeStoredSettings(defaults);
    set(defaults);
  },

  hydrateFromStorage() {
    const loaded = readStoredSettings();
    set(loaded);
    return loaded;
  },
}));

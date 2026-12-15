import { beforeEach, describe, expect, it } from 'vitest';
import {
  setAuthApiBaseUrl,
  setAuthStorageAdapter,
  useAuthStore,
} from '../../store/authStore';
import {
  DEFAULT_GAME_SETTINGS,
  GRAPHICS_PRESET_CONFIGS,
  SETTINGS_STORAGE_KEY,
  detectMatchingGraphicsPreset,
  sanitizeGameSettings,
  setSettingsStorageAdapter,
  useSettingsStore,
  type GraphicsPresetId,
} from '../../store/settingsStore';
import { setStorageAdapter, useGameStore, type StorageAdapter } from '../../store/useGameStore';

function createMemoryStorage(): StorageAdapter {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

describe('Settings Store & Profile Rename (Track A)', () => {
  let settingsMem: StorageAdapter;
  let authMem: StorageAdapter;
  let gameMem: StorageAdapter;

  beforeEach(() => {
    settingsMem = createMemoryStorage();
    authMem = createMemoryStorage();
    gameMem = createMemoryStorage();

    setSettingsStorageAdapter(settingsMem);
    setAuthStorageAdapter(authMem);
    setAuthApiBaseUrl('');
    setStorageAdapter(gameMem);

    useSettingsStore.getState().resetDefaults();
    useGameStore.getState().resetProgress(1001);
  });

  it('persists audio, graphics, FOV and mouse control updates with strict clamping', () => {
    useSettingsStore.getState().updateSettings({
      masterVolume: 1.8, // clamps to 1
      sfxVolume: -0.5, // clamps to 0
      radarUiVolume: 0.65,
      fov: 140, // clamps to 95
      renderScale: 1.33, // rounds to 1.35
      exposure: 1.12, // rounds to 1.1
      colorGrading: 'cinematic',
      cameraShakeEnabled: false,
      mouseSensitivity: 0.1, // clamps to 0.4
      invertY: true,
      showFps: true,
      showGpuTelemetry: true,
    });

    const s = useSettingsStore.getState();
    expect(s.masterVolume).toBe(1);
    expect(s.sfxVolume).toBe(0);
    expect(s.radarUiVolume).toBe(0.65);
    expect(s.fov).toBe(95);
    expect(s.renderScale).toBe(1.35);
    expect(s.exposure).toBe(1.1);
    expect(s.colorGrading).toBe('cinematic');
    expect(s.cameraShakeEnabled).toBe(false);
    expect(s.mouseSensitivity).toBe(0.4);
    expect(s.invertY).toBe(true);
    expect(s.showFps).toBe(true);
    expect(s.showGpuTelemetry).toBe(true);
    expect(s.graphicsQuality).toBe('custom');

    // Reload from isolated storage adapter
    const raw = settingsMem.getItem(SETTINGS_STORAGE_KEY);
    expect(raw).not.toBeNull();
    useSettingsStore.setState({ ...DEFAULT_GAME_SETTINGS });
    const hydrated = useSettingsStore.getState().hydrateFromStorage();
    expect(hydrated.fov).toBe(95);
    expect(hydrated.renderScale).toBe(1.35);
    expect(hydrated.exposure).toBe(1.1);
    expect(hydrated.colorGrading).toBe('cinematic');
    expect(hydrated.cameraShakeEnabled).toBe(false);
    expect(hydrated.invertY).toBe(true);
    expect(hydrated.showFps).toBe(true);
    expect(hydrated.showGpuTelemetry).toBe(true);
    expect(hydrated.graphicsQuality).toBe('custom');
  });

  it('applies all 4 graphics presets cleanly while preserving comfort preferences', () => {
    // Set non-default comfort preferences before switching presets
    useSettingsStore.getState().updateSettings({
      fov: 86,
      exposure: 1.25,
      colorGrading: 'vivid',
      cameraShakeEnabled: false,
      showFps: true,
      showGpuTelemetry: true,
    });

    const presets: GraphicsPresetId[] = ['low', 'medium', 'high', 'ultra'];
    for (const preset of presets) {
      useSettingsStore.getState().setGraphicsQuality(preset);
      const s = useSettingsStore.getState();
      const expected = GRAPHICS_PRESET_CONFIGS[preset];

      expect(s.graphicsQuality).toBe(preset);
      expect(s.renderScale).toBe(expected.renderScale);
      expect(s.shadowQuality).toBe(expected.shadowQuality);
      expect(s.viewDistance).toBe(expected.viewDistance);
      expect(s.particleDensity).toBe(expected.particleDensity);
      expect(s.antialiasing).toBe(expected.antialiasing);
      expect(s.bloomEnabled).toBe(expected.bloomEnabled);
      expect(s.vignetteEnabled).toBe(expected.vignetteEnabled);

      // Comfort prefs must stay intact across preset switches
      expect(s.fov).toBe(86);
      expect(s.exposure).toBe(1.25);
      expect(s.colorGrading).toBe('vivid');
      expect(s.cameraShakeEnabled).toBe(false);
      expect(s.showFps).toBe(true);
      expect(s.showGpuTelemetry).toBe(true);
    }

    // Passing 'custom' directly keeps current preset-controlled values intact
    useSettingsStore.getState().setGraphicsQuality('custom');
    expect(useSettingsStore.getState().graphicsQuality).toBe('custom');
    expect(useSettingsStore.getState().renderScale).toBe(GRAPHICS_PRESET_CONFIGS.ultra.renderScale);

    useSettingsStore.getState().resetDefaults();
    const def = useSettingsStore.getState();
    expect(def.graphicsQuality).toBe('high');
    expect(def.renderScale).toBe(1.5);
    expect(def.shadowQuality).toBe('high');
    expect(def.viewDistance).toBe('far');
    expect(def.exposure).toBe(1.0);
    expect(def.particleDensity).toBe('high');
    expect(def.antialiasing).toBe('msaa4');
    expect(def.colorGrading).toBe('heritage');
    expect(def.bloomEnabled).toBe(true);
    expect(def.vignetteEnabled).toBe(true);
    expect(def.cameraShakeEnabled).toBe(true);
    expect(def.showGpuTelemetry).toBe(false);
    expect(def.fov).toBe(DEFAULT_GAME_SETTINGS.fov);
    expect(def.mouseSensitivity).toBe(DEFAULT_GAME_SETTINGS.mouseSensitivity);
  });

  it('auto-detects custom vs matching preset whenever preset-controlled graphics fields change', () => {
    // Starts at 'high' (renderScale 1.5, shadow high, viewDistance far, particle high, msaa4, bloom/vignette true)
    expect(useSettingsStore.getState().graphicsQuality).toBe('high');

    // Changing only comfort settings must NOT flip to 'custom'
    useSettingsStore.getState().updateSettings({
      fov: 80,
      exposure: 1.2,
      colorGrading: 'cinematic',
      cameraShakeEnabled: false,
      showFps: true,
      showGpuTelemetry: true,
    });
    expect(useSettingsStore.getState().graphicsQuality).toBe('high');

    // Tweaking renderScale to 2.0 from 'high' matches 'ultra' exactly -> auto-detects 'ultra'
    useSettingsStore.getState().updateSettings({ renderScale: 2.0 });
    expect(useSettingsStore.getState().graphicsQuality).toBe('ultra');

    // Tweaking shadowQuality away from 'ultra' -> auto-flips to 'custom'
    useSettingsStore.getState().updateSettings({ shadowQuality: 'medium' });
    expect(useSettingsStore.getState().graphicsQuality).toBe('custom');

    // Tweaking vignetteEnabled -> still 'custom'
    useSettingsStore.getState().updateSettings({ vignetteEnabled: false });
    expect(useSettingsStore.getState().graphicsQuality).toBe('custom');

    // Restoring the exact 'high' combination -> auto-detects 'high' again
    useSettingsStore.getState().updateSettings({
      renderScale: 1.5,
      shadowQuality: 'high',
      vignetteEnabled: true,
    });
    expect(useSettingsStore.getState().graphicsQuality).toBe('high');
    expect(detectMatchingGraphicsPreset(useSettingsStore.getState())).toBe('high');
  });

  it('clamps renderScale and exposure bounds and falls back safely on invalid values', () => {
    const clampedLow = sanitizeGameSettings({
      renderScale: 0.2,
      exposure: 0.1,
    });
    expect(clampedLow.renderScale).toBe(0.75);
    expect(clampedLow.exposure).toBe(0.75);

    const clampedHigh = sanitizeGameSettings({
      renderScale: 4.0,
      exposure: 3.0,
    });
    expect(clampedHigh.renderScale).toBe(2.0);
    expect(clampedHigh.exposure).toBe(1.45);

    const invalidFallback = sanitizeGameSettings({
      renderScale: Number.NaN,
      exposure: Number.POSITIVE_INFINITY,
      graphicsQuality: 'invalid_tier' as never,
      shadowQuality: 'ultra_shadow' as never,
      viewDistance: 'infinite' as never,
      particleDensity: 'extreme' as never,
      antialiasing: 'msaa16' as never,
      colorGrading: 'neon' as never,
    });
    expect(invalidFallback.renderScale).toBe(DEFAULT_GAME_SETTINGS.renderScale);
    expect(invalidFallback.exposure).toBe(DEFAULT_GAME_SETTINGS.exposure);
    expect(invalidFallback.graphicsQuality).toBe(DEFAULT_GAME_SETTINGS.graphicsQuality);
    expect(invalidFallback.shadowQuality).toBe(DEFAULT_GAME_SETTINGS.shadowQuality);
    expect(invalidFallback.viewDistance).toBe(DEFAULT_GAME_SETTINGS.viewDistance);
    expect(invalidFallback.particleDensity).toBe(DEFAULT_GAME_SETTINGS.particleDensity);
    expect(invalidFallback.antialiasing).toBe(DEFAULT_GAME_SETTINGS.antialiasing);
    expect(invalidFallback.colorGrading).toBe(DEFAULT_GAME_SETTINGS.colorGrading);
  });

  it('migrates legacy geovault_settings_v1 payloads cleanly with 100% backwards compatibility', () => {
    // 1. Legacy 'low' preset save without any M12 fields
    const legacyLowPayload = {
      muted: false,
      masterVolume: 0.6,
      bgmVolume: 0.35,
      ambienceVolume: 0.5,
      sfxVolume: 0.8,
      radarUiVolume: 0.9,
      caveReverbMix: 0.25,
      graphicsQuality: 'low',
      fov: 78,
      bloomEnabled: false,
      showFps: true,
      mouseSensitivity: 1.35,
      invertY: true,
    };
    settingsMem.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(legacyLowPayload));

    const migratedLow = useSettingsStore.getState().hydrateFromStorage();
    expect(migratedLow.graphicsQuality).toBe('low');
    expect(migratedLow.renderScale).toBe(GRAPHICS_PRESET_CONFIGS.low.renderScale);
    expect(migratedLow.shadowQuality).toBe('off');
    expect(migratedLow.viewDistance).toBe('near');
    expect(migratedLow.particleDensity).toBe('low');
    expect(migratedLow.antialiasing).toBe('off');
    expect(migratedLow.bloomEnabled).toBe(false);
    expect(migratedLow.vignetteEnabled).toBe(false);
    // Preserved legacy user fields + new comfort defaults
    expect(migratedLow.masterVolume).toBe(0.6);
    expect(migratedLow.fov).toBe(78);
    expect(migratedLow.showFps).toBe(true);
    expect(migratedLow.mouseSensitivity).toBe(1.35);
    expect(migratedLow.invertY).toBe(true);
    expect(migratedLow.exposure).toBe(1.0);
    expect(migratedLow.colorGrading).toBe('heritage');
    expect(migratedLow.cameraShakeEnabled).toBe(true);
    expect(migratedLow.showGpuTelemetry).toBe(false);

    // 2. Legacy 'medium' save populates medium preset fields
    settingsMem.setItem(
      SETTINGS_STORAGE_KEY,
      JSON.stringify({ graphicsQuality: 'medium', bloomEnabled: true, fov: 70 }),
    );
    const migratedMedium = useSettingsStore.getState().hydrateFromStorage();
    expect(migratedMedium.graphicsQuality).toBe('medium');
    expect(migratedMedium.renderScale).toBe(1.25);
    expect(migratedMedium.shadowQuality).toBe('medium');
    expect(migratedMedium.viewDistance).toBe('medium');
    expect(migratedMedium.particleDensity).toBe('medium');
    expect(migratedMedium.antialiasing).toBe('msaa2');
    expect(migratedMedium.vignetteEnabled).toBe(true);

    // 3. Legacy 'low' save where user had manually enabled Bloom -> migrates to 'custom'
    settingsMem.setItem(
      SETTINGS_STORAGE_KEY,
      JSON.stringify({ graphicsQuality: 'low', bloomEnabled: true }),
    );
    const migratedCustom = useSettingsStore.getState().hydrateFromStorage();
    expect(migratedCustom.graphicsQuality).toBe('custom');
    expect(migratedCustom.renderScale).toBe(1.0);
    expect(migratedCustom.shadowQuality).toBe('off');
    expect(migratedCustom.bloomEnabled).toBe(true);
  });

  it('renames signed-in local explorer profile cleanly across authStore, storage & gameStore', async () => {
    const reg = await useAuthStore.getState().register('archaeo_01', 'secret123', 'Old Name');
    expect(reg.ok).toBe(true);

    const tooShort = useAuthStore.getState().updateDisplayName('A');
    expect(tooShort.ok).toBe(false);

    const renamed = useAuthStore.getState().updateDisplayName('Giáo Sư Đông Sơn');
    expect(renamed.ok).toBe(true);
    expect(useAuthStore.getState().user?.displayName).toBe('Giáo Sư Đông Sơn');
    expect(useGameStore.getState().displayName).toBe('Giáo Sư Đông Sơn');

    // Persists across session restore AND re-login
    const restored = useAuthStore.getState().restoreSession();
    expect(restored?.displayName).toBe('Giáo Sư Đông Sơn');

    useAuthStore.getState().logout();
    const relogin = await useAuthStore.getState().login('archaeo_01', 'secret123');
    expect(relogin.ok).toBe(true);
    expect(relogin.user?.displayName).toBe('Giáo Sư Đông Sơn');
  });
});

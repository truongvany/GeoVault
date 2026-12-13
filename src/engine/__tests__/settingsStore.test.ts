import { beforeEach, describe, expect, it } from 'vitest';
import {
  setAuthApiBaseUrl,
  setAuthStorageAdapter,
  useAuthStore,
} from '../../store/authStore';
import {
  DEFAULT_GAME_SETTINGS,
  SETTINGS_STORAGE_KEY,
  setSettingsStorageAdapter,
  useSettingsStore,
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
      mouseSensitivity: 0.1, // clamps to 0.4
      invertY: true,
      showFps: true,
    });

    const s = useSettingsStore.getState();
    expect(s.masterVolume).toBe(1);
    expect(s.sfxVolume).toBe(0);
    expect(s.radarUiVolume).toBe(0.65);
    expect(s.fov).toBe(95);
    expect(s.mouseSensitivity).toBe(0.4);
    expect(s.invertY).toBe(true);
    expect(s.showFps).toBe(true);

    // Reload from isolated storage adapter
    const raw = settingsMem.getItem(SETTINGS_STORAGE_KEY);
    expect(raw).not.toBeNull();
    useSettingsStore.setState({ ...DEFAULT_GAME_SETTINGS });
    const hydrated = useSettingsStore.getState().hydrateFromStorage();
    expect(hydrated.fov).toBe(95);
    expect(hydrated.invertY).toBe(true);
    expect(hydrated.showFps).toBe(true);
  });

  it('auto-tunes bloom when switching graphics quality presets and resets cleanly', () => {
    useSettingsStore.getState().setGraphicsQuality('low');
    expect(useSettingsStore.getState().graphicsQuality).toBe('low');
    expect(useSettingsStore.getState().bloomEnabled).toBe(false);

    useSettingsStore.getState().setGraphicsQuality('high');
    expect(useSettingsStore.getState().graphicsQuality).toBe('high');
    expect(useSettingsStore.getState().bloomEnabled).toBe(true);

    useSettingsStore.getState().resetDefaults();
    expect(useSettingsStore.getState().fov).toBe(DEFAULT_GAME_SETTINGS.fov);
    expect(useSettingsStore.getState().mouseSensitivity).toBe(
      DEFAULT_GAME_SETTINGS.mouseSensitivity,
    );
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

import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { musicEngine } from '../../audio/musicEngine';
import { soundSynth } from '../../audio/soundSynth';
import { encodePcm16Wav } from '../../audio/wavExporter';
import {
  AMBIENCE_CAVE_URL,
  BGM_SCENE_BY_ID,
  BGM_SCENES,
  SFX_CATEGORIES,
  SFX_PADS,
} from '../../data/audioCatalog';
import {
  DEFAULT_GAME_SETTINGS,
  setSettingsStorageAdapter,
  useSettingsStore,
} from '../../store/settingsStore';
import type { StorageAdapter } from '../../store/useGameStore';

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

describe('GeoVault Sound Studio — Catalog, Settings, WAV Encoder & Mastered Pack', () => {
  beforeEach(() => {
    setSettingsStorageAdapter(createMemoryStorage());
    useSettingsStore.getState().resetDefaults();
  });

  it('defines 5 unique Vietnamese Heritage BGM scenes and 18 categorized SFX pads', () => {
    expect(BGM_SCENES).toHaveLength(5);
    const bgmIds = new Set(BGM_SCENES.map((s) => s.id));
    expect(bgmIds.size).toBe(5);
    for (const s of BGM_SCENES) {
      expect(s.scaleHz.length).toBeGreaterThanOrEqual(5);
      expect(s.defaultBpm).toBeGreaterThanOrEqual(52);
      expect(s.fileUrl.startsWith('/audio/')).toBe(true);
    }

    expect(SFX_CATEGORIES).toHaveLength(5);
    expect(SFX_PADS).toHaveLength(18);
    const padIds = new Set(SFX_PADS.map((p) => p.id));
    expect(padIds.size).toBe(18);
  });

  it('persists and clamps BGM, Ambience, Cave Reverb, and Studio DSP tuning in settingsStore', () => {
    useSettingsStore.getState().updateSettings({
      bgmVolume: 1.4, // clamps to 1
      ambienceVolume: -0.2, // clamps to 0
      caveReverbMix: 0.65,
      sfxMasterTune: {
        pitchSemitones: 12, // clamps to +6
        filterHz: 500, // clamps to 1200
        punch: 2.8, // clamps to 1.5
      },
    });

    const s = useSettingsStore.getState();
    expect(s.bgmVolume).toBe(1);
    expect(s.ambienceVolume).toBe(0);
    expect(s.caveReverbMix).toBe(0.65);
    expect(s.sfxMasterTune.pitchSemitones).toBe(6);
    expect(s.sfxMasterTune.filterHz).toBe(1200);
    expect(s.sfxMasterTune.punch).toBe(1.5);

    useSettingsStore.getState().resetDefaults();
    expect(useSettingsStore.getState().bgmVolume).toBe(DEFAULT_GAME_SETTINGS.bgmVolume);
    expect(useSettingsStore.getState().sfxMasterTune.pitchSemitones).toBe(0);
  });

  it('encodes valid 16-bit stereo RIFF/WAVE PCM headers and samples in pure TypeScript', () => {
    const frames = 256;
    const left = new Float32Array(frames);
    const right = new Float32Array(frames);
    for (let i = 0; i < frames; i++) {
      left[i] = Math.sin((2 * Math.PI * i) / 32) * 0.5;
      right[i] = -left[i];
    }

    const bytes = encodePcm16Wav(left, right, 44100);
    expect(bytes.byteLength).toBe(44 + frames * 4);

    const view = new DataView(bytes.buffer);
    const ascii = (offset: number, len: number) =>
      String.fromCharCode(...bytes.slice(offset, offset + len));

    expect(ascii(0, 4)).toBe('RIFF');
    expect(ascii(8, 4)).toBe('WAVE');
    expect(ascii(12, 4)).toBe('fmt ');
    expect(ascii(36, 4)).toBe('data');
    expect(view.getUint16(20, true)).toBe(1); // PCM
    expect(view.getUint16(22, true)).toBe(2); // Stereo
    expect(view.getUint32(24, true)).toBe(44100);
    expect(view.getUint16(34, true)).toBe(16); // 16-bit
    expect(view.getUint32(40, true)).toBe(frames * 4);
  });

  it('has all 14 mastered studio MP3 files and manifest.json present in public/audio/', () => {
    const publicDir = path.resolve(process.cwd(), 'public');
    const manifestPath = path.join(publicDir, 'audio', 'manifest.json');
    expect(fs.existsSync(manifestPath)).toBe(true);

    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8')) as {
      bgm: Record<string, { url: string; bytes: number }>;
      ambience: Record<string, { url: string; bytes: number }>;
      sfx: Record<string, { url: string; bytes: number }>;
    };

    for (const scene of BGM_SCENES) {
      const filePath = path.join(publicDir, scene.fileUrl.replace(/^\//, ''));
      expect(fs.existsSync(filePath)).toBe(true);
      expect(fs.statSync(filePath).size).toBeGreaterThan(10_000);
      expect(manifest.bgm[scene.id]?.url).toBe(scene.fileUrl);
    }

    const ambPath = path.join(publicDir, AMBIENCE_CAVE_URL.replace(/^\//, ''));
    expect(fs.existsSync(ambPath)).toBe(true);
    expect(fs.statSync(ambPath).size).toBeGreaterThan(10_000);

    expect(Object.keys(manifest.sfx).length).toBeGreaterThanOrEqual(8);
    for (const meta of Object.values(manifest.sfx)) {
      const sfxPath = path.join(publicDir, meta.url.replace(/^\//, ''));
      expect(fs.existsSync(sfxPath)).toBe(true);
      expect(fs.statSync(sfxPath).size).toBeGreaterThan(1_000);
    }
  });
});

interface MockBufferSource {
  buffer: AudioBuffer | null;
  loop: boolean;
  playbackRate: { setValueAtTime: ReturnType<typeof vi.fn> };
  connect: ReturnType<typeof vi.fn>;
  start: ReturnType<typeof vi.fn>;
  stop: ReturnType<typeof vi.fn>;
}

function createFakeAudioContextClass(initialState: AudioContextState) {
  const createdSources: MockBufferSource[] = [];
  let resumeResolver: (() => void) | null = null;

  class FakeAudioContext {
    state: AudioContextState = initialState;
    sampleRate = 1000;
    currentTime = 0;
    destination = {};

    createGain() {
      return {
        gain: {
          value: 1,
          setValueAtTime: vi.fn(),
          linearRampToValueAtTime: vi.fn(),
          exponentialRampToValueAtTime: vi.fn(),
          setTargetAtTime: vi.fn(),
          cancelScheduledValues: vi.fn(),
        },
        connect: vi.fn(),
      };
    }

    createBiquadFilter() {
      return {
        type: 'lowpass',
        frequency: {
          value: 12000,
          setValueAtTime: vi.fn(),
          setTargetAtTime: vi.fn(),
          exponentialRampToValueAtTime: vi.fn(),
        },
        Q: { setValueAtTime: vi.fn() },
        connect: vi.fn(),
      };
    }

    createConvolver() {
      return { buffer: null, connect: vi.fn() };
    }

    createDynamicsCompressor() {
      return {
        threshold: { value: 0 },
        knee: { value: 0 },
        ratio: { value: 1 },
        attack: { value: 0 },
        release: { value: 0 },
        connect: vi.fn(),
      };
    }

    createAnalyser() {
      return { fftSize: 2048, smoothingTimeConstant: 0.8, connect: vi.fn() };
    }

    createBuffer(_channels: number, length: number) {
      return {
        getChannelData: () => new Float32Array(length),
      };
    }

    createBufferSource() {
      const src: MockBufferSource = {
        buffer: null,
        loop: false,
        playbackRate: { setValueAtTime: vi.fn() },
        connect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
      };
      createdSources.push(src);
      return src;
    }

    decodeAudioData() {
      return Promise.resolve({
        duration: 10,
        length: 10000,
        numberOfChannels: 2,
        sampleRate: 1000,
      } as unknown as AudioBuffer);
    }

    resume() {
      return new Promise<void>((resolve) => {
        resumeResolver = () => {
          this.state = 'running';
          resolve();
        };
      });
    }

    close() {
      this.state = 'closed';
      return Promise.resolve();
    }
  }

  return {
    FakeAudioContext,
    createdSources,
    resolveResume: () => {
      resumeResolver?.();
      resumeResolver = null;
    },
  };
}

async function flushMicrotasks(turns = 8): Promise<void> {
  for (let i = 0; i < turns; i++) {
    await Promise.resolve();
  }
}

describe('Audio unlock & BGM loader re-entrancy regression (T8.1 / L007)', () => {
  afterEach(() => {
    musicEngine.dispose();
    soundSynth.dispose();
    vi.unstubAllGlobals();
  });

  it('remains a safe no-op in Node when window/AudioContext is unavailable', () => {
    expect(() => {
      musicEngine.setGameScene('hub');
      musicEngine.setCaveDepth(18);
      musicEngine.syncResumePending();
      soundSynth.unlockAudio();
    }).not.toThrow();
  });

  it('prevents synchronous stack overflow and duplicate fetches on synchronous onAudioUnlocked', async () => {
    const { FakeAudioContext, createdSources } = createFakeAudioContextClass('running');
    const fetchCounts = new Map<string, number>();
    const pendingResolvers: Array<() => void> = [];

    const mockFetch = vi.fn((input: string | URL) => {
      const url = String(input);
      fetchCounts.set(url, (fetchCounts.get(url) ?? 0) + 1);

      if (url === '/audio/manifest.json') {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ sfx: {} }),
        });
      }

      return new Promise<{ ok: boolean; arrayBuffer: () => Promise<ArrayBuffer> }>((resolve) => {
        pendingResolvers.push(() => {
          resolve({
            ok: true,
            arrayBuffer: () => Promise.resolve(new ArrayBuffer(16)),
          });
        });
      });
    });

    vi.stubGlobal('window', {
      AudioContext: FakeAudioContext,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      setInterval: vi.fn(() => 1),
      clearInterval: vi.fn(),
    });
    vi.stubGlobal('fetch', mockFetch);

    let unlockNotifications = 0;
    const unsub = soundSynth.onAudioUnlocked(() => {
      unlockNotifications++;
      musicEngine.syncResumePending();
      // Re-entrant unlock call inside listener must not recurse
      soundSynth.unlockAudio();
    });

    try {
      musicEngine.setGameScene('hub');
      musicEngine.setCaveDepth(18);

      // Previously threw RangeError: Maximum call stack size exceeded
      expect(() => soundSynth.unlockAudio()).not.toThrow();

      // Repeated calls while fetches are still in-flight must not start duplicate loads
      for (let i = 0; i < 6; i++) {
        soundSynth.unlockAudio();
        musicEngine.syncResumePending();
        musicEngine.setGameScene('hub');
        musicEngine.setCaveDepth(18 + i * 0.2);
      }

      expect(unlockNotifications).toBe(1);
      expect(fetchCounts.get(BGM_SCENE_BY_ID.hub.fileUrl)).toBe(1);
      expect(fetchCounts.get(AMBIENCE_CAVE_URL)).toBe(1);
      for (const [, count] of fetchCounts) {
        expect(count).toBeLessThanOrEqual(1);
      }

      // Resolve all in-flight audio fetches
      while (pendingResolvers.length > 0) {
        pendingResolvers.shift()?.();
      }
      await flushMicrotasks();

      // One BGM source + one cave ambience source started
      expect(createdSources).toHaveLength(2);
      expect(createdSources[0].start).toHaveBeenCalledTimes(1);
      expect(createdSources[1].start).toHaveBeenCalledTimes(1);

      // Further syncResumePending calls after start must not re-fetch or restart
      musicEngine.syncResumePending();
      musicEngine.setGameScene('hub');
      await flushMicrotasks();

      expect(fetchCounts.get(BGM_SCENE_BY_ID.hub.fileUrl)).toBe(1);
      expect(fetchCounts.get(AMBIENCE_CAVE_URL)).toBe(1);
      expect(createdSources).toHaveLength(2);
    } finally {
      unsub();
    }
  });

  it('notifies once when transitioning from suspended to running and deduplicates resume fetches', async () => {
    const { FakeAudioContext, createdSources, resolveResume } =
      createFakeAudioContextClass('suspended');
    const fetchCounts = new Map<string, number>();

    const mockFetch = vi.fn((input: string | URL) => {
      const url = String(input);
      fetchCounts.set(url, (fetchCounts.get(url) ?? 0) + 1);
      if (url === '/audio/manifest.json') {
        return Promise.resolve({ ok: true, json: () => Promise.resolve({ sfx: {} }) });
      }
      return Promise.resolve({
        ok: true,
        arrayBuffer: () => Promise.resolve(new ArrayBuffer(16)),
      });
    });

    vi.stubGlobal('window', {
      AudioContext: FakeAudioContext,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      setInterval: vi.fn(() => 1),
      clearInterval: vi.fn(),
    });
    vi.stubGlobal('fetch', mockFetch);

    let unlockNotifications = 0;
    const unsub = soundSynth.onAudioUnlocked(() => {
      unlockNotifications++;
      musicEngine.syncResumePending();
    });

    try {
      musicEngine.setGameScene('dong_son');
      soundSynth.unlockAudio();
      soundSynth.unlockAudio();
      soundSynth.unlockAudio();

      // Still suspended -> no notifications or BGM fetches yet
      expect(unlockNotifications).toBe(0);
      expect(fetchCounts.get(BGM_SCENE_BY_ID.dong_son.fileUrl) ?? 0).toBe(0);

      resolveResume();
      await flushMicrotasks();

      expect(unlockNotifications).toBe(1);
      expect(fetchCounts.get(BGM_SCENE_BY_ID.dong_son.fileUrl)).toBe(1);
      expect(createdSources).toHaveLength(1);
      expect(createdSources[0].start).toHaveBeenCalledTimes(1);
    } finally {
      unsub();
    }
  });

  it('never deadlocks when an earlier resume() hangs and recovers from iOS interrupted state', async () => {
    let resumeCalls = 0;
    const resolverRef: { current: (() => void) | null } = { current: null };
    const stateListeners: Array<() => void> = [];
    const createdSources: MockBufferSource[] = [];

    class HangingThenRecoveringAudioContext {
      state: string = 'suspended';
      sampleRate = 1000;
      currentTime = 0;
      destination = {};

      addEventListener(type: string, cb: () => void) {
        if (type === 'statechange') stateListeners.push(cb);
      }
      removeEventListener(_type: string, cb: () => void) {
        const idx = stateListeners.indexOf(cb);
        if (idx >= 0) stateListeners.splice(idx, 1);
      }
      createGain() {
        return {
          gain: {
            value: 1,
            setValueAtTime: vi.fn(),
            linearRampToValueAtTime: vi.fn(),
            exponentialRampToValueAtTime: vi.fn(),
            setTargetAtTime: vi.fn(),
            cancelScheduledValues: vi.fn(),
          },
          connect: vi.fn(),
        };
      }
      createBiquadFilter() {
        return {
          type: 'lowpass',
          frequency: { value: 12000, setValueAtTime: vi.fn(), setTargetAtTime: vi.fn() },
          Q: { setValueAtTime: vi.fn() },
          connect: vi.fn(),
        };
      }
      createConvolver() {
        return { buffer: null, connect: vi.fn() };
      }
      createDynamicsCompressor() {
        return {
          threshold: { value: 0 },
          knee: { value: 0 },
          ratio: { value: 1 },
          attack: { value: 0 },
          release: { value: 0 },
          connect: vi.fn(),
        };
      }
      createAnalyser() {
        return { fftSize: 2048, smoothingTimeConstant: 0.8, connect: vi.fn() };
      }
      createBuffer(_channels: number, length: number) {
        return { getChannelData: () => new Float32Array(length) };
      }
      createBufferSource() {
        const src: MockBufferSource = {
          buffer: null,
          loop: false,
          playbackRate: { setValueAtTime: vi.fn() },
          connect: vi.fn(),
          start: vi.fn(),
          stop: vi.fn(),
        };
        createdSources.push(src);
        return src;
      }
      decodeAudioData() {
        return Promise.resolve({
          duration: 10,
          length: 10000,
          numberOfChannels: 2,
          sampleRate: 1000,
        } as unknown as AudioBuffer);
      }
      resume() {
        resumeCalls++;
        if (resumeCalls === 1) {
          // Simulate non-gesture / iOS pointerdown resume() that hangs forever
          return new Promise<void>(() => {});
        }
        return new Promise<void>((resolve) => {
          resolverRef.current = () => {
            this.state = 'running';
            stateListeners.forEach((fn) => fn());
            resolve();
          };
        });
      }
      close() {
        this.state = 'closed';
        return Promise.resolve();
      }
    }

    vi.stubGlobal('window', {
      AudioContext: HangingThenRecoveringAudioContext,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      setInterval: vi.fn(() => 1),
      clearInterval: vi.fn(),
    });
    vi.stubGlobal(
      'fetch',
      vi.fn((input: string | URL) => {
        const url = String(input);
        if (url === '/audio/manifest.json') {
          return Promise.resolve({ ok: true, json: () => Promise.resolve({ sfx: {} }) });
        }
        return Promise.resolve({
          ok: true,
          arrayBuffer: () => Promise.resolve(new ArrayBuffer(16)),
        });
      }),
    );

    let unlockNotifications = 0;
    const unsub = soundSynth.onAudioUnlocked(() => {
      unlockNotifications++;
      musicEngine.syncResumePending();
    });

    try {
      musicEngine.setGameScene('hub');
      // 1st unlockAudio hangs (previously deadlocked resumeInFlight forever!)
      soundSynth.unlockAudio();
      expect(resumeCalls).toBe(1);

      // 2nd unlockAudio from real click/touchend MUST call resume() again
      soundSynth.unlockAudio();
      expect(resumeCalls).toBe(2);

      resolverRef.current?.();
      await flushMicrotasks();

      expect(unlockNotifications).toBe(1);
      expect(createdSources).toHaveLength(1);
      expect(createdSources[0].start).toHaveBeenCalledTimes(1);

      // Simulate iOS 'interrupted' state (e.g. mobile fullscreen / screen rotation)
      const graph = soundSynth.getAudioGraph()!;
      (graph.ctx as unknown as { state: string }).state = 'interrupted';
      stateListeners.forEach((fn) => fn());

      // Next user gesture must call resume() again and recover cleanly
      soundSynth.unlockAudio();
      expect(resumeCalls).toBe(3);
      resolverRef.current?.();
      await flushMicrotasks();
      expect(unlockNotifications).toBe(2);
    } finally {
      unsub();
    }
  });
});

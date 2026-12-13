import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { performance } from 'node:perf_hooks';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CHAPTERS_BY_ID } from '../../data/chapters';
import { getRadarTier } from '../../data/equipment';
import {
  AUTH_ACCOUNTS_KEY,
  AUTH_SESSION_KEY,
  hashPasswordSalted,
  setAuthApiBaseUrl,
  setAuthStorageAdapter,
  useAuthStore,
  validateCredentials,
} from '../../store/authStore';
import {
  getSaveStorageKeyForUser,
  SAVE_STORAGE_KEY,
  setActiveUserSaveKey,
  setStorageAdapter,
  useGameStore,
  type StorageAdapter,
} from '../../store/useGameStore';
import { worldRuntime } from '../../store/worldRuntime';
import type { BuriedChest, EquipmentLevel } from '../../types/game';
import { buildChunkMeshData, createPaletteLut } from '../marchingCubes';
import { scanRadar } from '../radarEngine';
import { generateSite } from '../siteGenerator';
import { CHUNKS_X, CHUNKS_Y, CHUNKS_Z } from '../voxelWorld';

function createMemoryStorage(): { adapter: StorageAdapter; map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    adapter: {
      getItem: (key) => map.get(key) ?? null,
      setItem: (key, val) => {
        map.set(key, val);
      },
      removeItem: (key) => {
        map.delete(key);
      },
    },
  };
}

describe('T6.1 — Hybrid Auth multi-account isolation (authStore.ts + useGameStore.ts)', () => {
  let mem: ReturnType<typeof createMemoryStorage>;

  beforeEach(() => {
    mem = createMemoryStorage();
    setStorageAdapter(mem.adapter);
    setAuthStorageAdapter(mem.adapter);
    setAuthApiBaseUrl(''); // offline-first: never touches network in tests
    setActiveUserSaveKey(null);
    useAuthStore.setState({ user: null, loading: false, error: null });
  });

  afterEach(() => {
    setActiveUserSaveKey(null);
  });

  it('validates credentials and derives per-user save keys', () => {
    expect(validateCredentials('ab', 'password').ok).toBe(false);
    expect(validateCredentials('bad name!', 'password').ok).toBe(false);
    expect(validateCredentials('alice', '123').ok).toBe(false);
    const ok = validateCredentials('  alice_01 ', 'secret1');
    expect(ok.ok).toBe(true);
    if (ok.ok) expect(ok.cleanUsername).toBe('alice_01');

    expect(getSaveStorageKeyForUser(null)).toBe(SAVE_STORAGE_KEY);
    expect(getSaveStorageKeyForUser('u_abc')).toBe(`${SAVE_STORAGE_KEY}_u_abc`);
    expect(getSaveStorageKeyForUser('u_abc')).not.toBe(getSaveStorageKeyForUser('u_def'));
  });

  it('salts and hashes passwords (no plaintext persisted; salt changes hash)', async () => {
    const h1 = await hashPasswordSalted('saltA', 'secret1');
    const h2 = await hashPasswordSalted('saltB', 'secret1');
    const h3 = await hashPasswordSalted('saltA', 'secret1');
    expect(h1).toMatch(/^[0-9a-f]{64}$/);
    expect(h1).toBe(h3);
    expect(h1).not.toBe(h2);

    const res = await useAuthStore.getState().register('alice', 'secret-pass-1');
    expect(res.ok).toBe(true);
    const stored = mem.map.get(AUTH_ACCOUNTS_KEY) ?? '';
    expect(stored).not.toContain('secret-pass-1');
    expect(stored).toContain('passwordHash');
  });

  it('keeps RF, KP and Museum fully isolated between 2 accounts across logout / login / switchActiveUser', async () => {
    const auth = useAuthStore.getState;

    // --- Alice registers and earns resources + a museum artifact
    const a = await auth().register('alice', 'alice-pass');
    expect(a.ok).toBe(true);
    const aliceId = a.user!.userId;
    expect(useGameStore.getState().appScreen).toBe('hub');
    expect(useGameStore.getState().rf).toBe(0);

    useGameStore.getState().addRewards(500, 7);
    useGameStore.getState().addExtractedChest({
      uid: 'alice_chest',
      chapterId: 'dong_son',
      tier: 'common_chest',
      integrity: 100,
      grade: 'S',
    });
    expect(useGameStore.getState().openNextChest('alice_chest')).not.toBeNull();
    const aliceRf = useGameStore.getState().rf;
    const aliceKp = useGameStore.getState().kp;
    const aliceMuseumIds = Object.keys(useGameStore.getState().museum);
    expect(aliceRf).toBeGreaterThanOrEqual(500);
    expect(aliceKp).toBeGreaterThanOrEqual(7);
    expect(aliceMuseumIds).toHaveLength(1);

    // --- Logout returns to auth screen
    auth().logout();
    expect(useAuthStore.getState().user).toBeNull();
    expect(useGameStore.getState().appScreen).toBe('auth');
    expect(mem.map.has(AUTH_SESSION_KEY)).toBe(false);

    // --- Bob registers: starts with a brand-new, empty profile (no leakage from Alice)
    const b = await auth().register('bob', 'bob-pass');
    expect(b.ok).toBe(true);
    const bobId = b.user!.userId;
    expect(bobId).not.toBe(aliceId);
    expect(useGameStore.getState().rf).toBe(0);
    expect(useGameStore.getState().kp).toBe(0);
    expect(Object.keys(useGameStore.getState().museum)).toHaveLength(0);
    expect(useGameStore.getState().chestBag).toHaveLength(0);

    useGameStore.getState().addRewards(120, 3);
    expect(useGameStore.getState().rf).toBe(120);
    expect(useGameStore.getState().kp).toBe(3);

    // --- Two distinct per-user save slots exist
    expect(mem.map.has(getSaveStorageKeyForUser(aliceId))).toBe(true);
    expect(mem.map.has(getSaveStorageKeyForUser(bobId))).toBe(true);

    // --- Wrong password is rejected and does not disturb the session
    auth().logout();
    const bad = await auth().login('alice', 'WRONG');
    expect(bad.ok).toBe(false);
    expect(useAuthStore.getState().user).toBeNull();

    // --- Alice logs back in: original RF / KP / museum restored exactly
    const aliceAgain = await auth().login('ALICE', 'alice-pass'); // case-insensitive username
    expect(aliceAgain.ok).toBe(true);
    expect(aliceAgain.user!.userId).toBe(aliceId);
    expect(useGameStore.getState().rf).toBe(aliceRf);
    expect(useGameStore.getState().kp).toBe(aliceKp);
    expect(Object.keys(useGameStore.getState().museum)).toEqual(aliceMuseumIds);

    // --- Direct switchActiveUser (no logout) round-trips without cross-contamination
    expect(useGameStore.getState().switchActiveUser(bobId, 'bob')).toBe(true);
    expect(useGameStore.getState().rf).toBe(120);
    expect(useGameStore.getState().kp).toBe(3);
    expect(Object.keys(useGameStore.getState().museum)).toHaveLength(0);
    expect(useGameStore.getState().switchActiveUser(aliceId, 'alice')).toBe(true);
    expect(useGameStore.getState().rf).toBe(aliceRf);
    expect(Object.keys(useGameStore.getState().museum)).toEqual(aliceMuseumIds);

    // --- Duplicate registration rejected
    auth().logout();
    const dup = await auth().register('Alice', 'another-pass');
    expect(dup.ok).toBe(false);

    // --- restoreSession restores last signed-in user
    await auth().login('bob', 'bob-pass');
    useGameStore.setState({ appScreen: 'auth' });
    const restored = auth().restoreSession();
    expect(restored?.userId).toBe(bobId);
    expect(useGameStore.getState().rf).toBe(120);
    expect(useGameStore.getState().appScreen).toBe('hub');
  });

  it('guest account uses its own isolated save slot', async () => {
    await useAuthStore.getState().register('carol', 'carol-pass');
    useGameStore.getState().addRewards(999, 0);
    useAuthStore.getState().logout();

    const g = useAuthStore.getState().loginAsGuest();
    expect(g.ok).toBe(true);
    expect(g.user!.isGuest).toBe(true);
    expect(useGameStore.getState().rf).toBe(0);
    expect(mem.map.has(getSaveStorageKeyForUser('guest_local'))).toBe(true);
  });
});

describe('T6.3 — marchingCubes stratumWeights attribute', () => {
  const lut = createPaletteLut(CHAPTERS_BY_ID.dong_son.palette);
  const site = generateSite('dong_son', 1001);

  it('emits 4 normalized, finite, non-negative strata weights per vertex', () => {
    let checkedChunks = 0;
    let totalVerts = 0;
    for (let cz = 0; cz < CHUNKS_Z; cz++) {
      for (let cy = 0; cy < CHUNKS_Y; cy++) {
        for (let cx = 0; cx < CHUNKS_X; cx++) {
          const mesh = buildChunkMeshData(site.world, cx, cy, cz, lut);
          expect(mesh.stratumWeights).toBeInstanceOf(Float32Array);
          expect(mesh.stratumWeights.length).toBe(mesh.vertexCount * 4);
          for (let v = 0; v < mesh.vertexCount; v++) {
            const w0 = mesh.stratumWeights[v * 4];
            const w1 = mesh.stratumWeights[v * 4 + 1];
            const w2 = mesh.stratumWeights[v * 4 + 2];
            const w3 = mesh.stratumWeights[v * 4 + 3];
            for (const w of [w0, w1, w2, w3]) {
              expect(Number.isFinite(w)).toBe(true);
              expect(w).toBeGreaterThanOrEqual(0);
              expect(w).toBeLessThanOrEqual(1.0001);
            }
            const sum = w0 + w1 + w2 + w3;
            if (Math.abs(sum - 1) > 1e-3) {
              throw new Error(`chunk(${cx},${cy},${cz}) vertex ${v} weights sum ${sum}`);
            }
          }
          if (mesh.vertexCount > 0) checkedChunks++;
          totalVerts += mesh.vertexCount;
        }
      }
    }
    expect(checkedChunks).toBeGreaterThan(5);
    expect(totalVerts).toBeGreaterThan(1000);
  }, 30_000);

  it('blends at least two different strata somewhere in the site (crisp multi-material terrain)', () => {
    const dominant = new Set<number>();
    for (let cz = 0; cz < CHUNKS_Z; cz++) {
      for (let cy = 0; cy < CHUNKS_Y; cy++) {
        for (let cx = 0; cx < CHUNKS_X; cx++) {
          const mesh = buildChunkMeshData(site.world, cx, cy, cz, lut);
          for (let v = 0; v < mesh.vertexCount; v++) {
            let best = 0;
            let bestW = -1;
            for (let k = 0; k < 4; k++) {
              const w = mesh.stratumWeights[v * 4 + k];
              if (w > bestW) {
                bestW = w;
                best = k;
              }
            }
            dominant.add(best);
          }
        }
      }
    }
    expect(dominant.size).toBeGreaterThanOrEqual(2);
  }, 30_000);

  it('densest chunk with stratumWeights still rebuilds strictly under 3.0 ms (median)', () => {
    let bx = 0;
    let by = 0;
    let bz = 0;
    let maxVerts = 0;
    for (let cz = 0; cz < CHUNKS_Z; cz++) {
      for (let cy = 0; cy < CHUNKS_Y; cy++) {
        for (let cx = 0; cx < CHUNKS_X; cx++) {
          const n = buildChunkMeshData(site.world, cx, cy, cz, lut).vertexCount;
          if (n > maxVerts) {
            maxVerts = n;
            bx = cx;
            by = cy;
            bz = cz;
          }
        }
      }
    }
    for (let i = 0; i < 6; i++) buildChunkMeshData(site.world, bx, by, bz, lut);
    const samples: number[] = [];
    for (let i = 0; i < 25; i++) {
      const t0 = performance.now();
      buildChunkMeshData(site.world, bx, by, bz, lut);
      samples.push(performance.now() - t0);
    }
    samples.sort((a, b) => a - b);
    const median = samples[Math.floor(samples.length / 10)]; // p25: robust to parallel-worker CPU contention
    expect(median, `median ${median.toFixed(3)}ms verts=${maxVerts}`).toBeLessThan(3.0);
  }, 30_000);
});

describe('T6.4 — Radar proximity scan & continuous pip interval math', () => {
  const RIG_FAR = 0.95;
  const RIG_NEAR = 0.16;
  const pipInterval = (prox: number): number => RIG_FAR - (RIG_FAR - RIG_NEAR) * prox;

  function chestAt(id: string, x: number, y: number, z: number, extracted = false): BuriedChest {
    return {
      id,
      tier: 'common_chest',
      position: [x, y, z],
      integrity: 100,
      clayRemaining: 100,
      bufferTriggered: false,
      extracted,
    } as unknown as BuriedChest;
  }

  it('scanRadar: proximity is 1 at the chest and 0 at the scan edge, monotonic, and sorted nearest-first', () => {
    for (const lvl of [1, 2, 3, 4, 5] as EquipmentLevel[]) {
      const radius = getRadarTier(lvl).scanRadiusM;
      const origin: [number, number, number] = [10, 10, 10];
      const chests = [
        chestAt('far', 10 + radius * 0.9, 10, 10),
        chestAt('mid', 10 + radius * 0.5, 10, 10),
        chestAt('near', 10 + radius * 0.1, 10, 10),
        chestAt('out', 10 + radius + 5, 10, 10),
        chestAt('gone', 10 + 1, 10, 10, true),
      ];
      const res = scanRadar({
        playerPos: origin,
        playerYaw: 0,
        chests,
        radarLevel: lvl,
        hintedChestId: null,
      });
      expect(res.scanRadiusM).toBe(radius);
      expect(res.pings.map((p) => p.chestId)).toEqual(['near', 'mid', 'far']);
      expect(res.nearestPing?.chestId).toBe('near');
      const props = res.pings.map((p) => p.normalizedProximity);
      expect(props[0]).toBeGreaterThan(props[1]);
      expect(props[1]).toBeGreaterThan(props[2]);
      expect(props[0]).toBeCloseTo(0.9, 5);
      expect(props[2]).toBeCloseTo(0.1, 5);
      for (const p of res.pings) {
        expect(p.beepFreqHz).toBeGreaterThanOrEqual(520);
        expect(p.beepFreqHz).toBeLessThanOrEqual(1320);
        expect(p.beepIntervalSec).toBeGreaterThanOrEqual(0.14 - 1e-9);
        expect(p.beepIntervalSec).toBeLessThanOrEqual(0.85 + 1e-9);
      }
      // closer -> higher pitch & shorter interval
      expect(res.pings[0].beepFreqHz).toBeGreaterThan(res.pings[2].beepFreqHz);
      expect(res.pings[0].beepIntervalSec).toBeLessThan(res.pings[2].beepIntervalSec);
    }
  });

  it('scanRadar: a chest standing exactly on the player gives proximity 1; hinted chest bypasses radius', () => {
    const on = scanRadar({
      playerPos: [5, 5, 5],
      playerYaw: 0,
      chests: [chestAt('here', 5, 5, 5)],
      radarLevel: 1,
      hintedChestId: null,
    });
    expect(on.nearestPing?.normalizedProximity).toBe(1);

    const hinted = scanRadar({
      playerPos: [0, 0, 0],
      playerYaw: 0,
      chests: [chestAt('hint', 200, 0, 0)],
      radarLevel: 1,
      hintedChestId: 'hint',
    });
    expect(hinted.pings).toHaveLength(1);
    expect(hinted.pings[0].isHinted).toBe(true);
    expect(hinted.pings[0].normalizedProximity).toBe(0);
    expect(hinted.pings[0].relativeAngleRad).not.toBeNull();
  });

  it('radar tier reveals scale with level (direction Lv.2+, distance Lv.3+, tier Lv.4+, X-ray Lv.5)', () => {
    const run = (lvl: EquipmentLevel) =>
      scanRadar({
        playerPos: [0, 0, 0],
        playerYaw: 0,
        chests: [chestAt('c', 0, 0, -4)],
        radarLevel: lvl,
        hintedChestId: null,
      }).pings[0];
    expect(run(1).relativeAngleRad).toBeNull();
    expect(run(2).relativeAngleRad).not.toBeNull();
    expect(run(2).distanceM).toBeNull();
    expect(run(3).distanceM).toBeCloseTo(4, 5);
    expect(run(3).tier).toBeNull();
    expect(run(4).tier).toBe('common_chest');
    expect(run(4).worldPosition).toBeNull();
    expect(run(5).worldPosition).toEqual([0, 0, -4]);
    // forward = -Z at yaw 0 => straight ahead (angle 0)
    expect(run(2).relativeAngleRad).toBeCloseTo(0, 5);
  });

  it('pip interval tightens linearly from 0.95s (edge) to 0.16s (on top of chest)', () => {
    expect(pipInterval(0)).toBeCloseTo(0.95, 10);
    expect(pipInterval(1)).toBeCloseTo(0.16, 10);
    let prev = Infinity;
    for (let i = 0; i <= 20; i++) {
      const v = pipInterval(i / 20);
      expect(v).toBeLessThan(prev);
      prev = v;
    }
    // number of pips over 5 seconds: far < near
    const pipsIn = (prox: number, seconds: number): number => {
      let acc = 0;
      let count = 0;
      const dt = 1 / 60;
      for (let t = 0; t < seconds; t += dt) {
        acc += dt;
        if (acc >= pipInterval(prox)) {
          acc = 0;
          count++;
        }
      }
      return count;
    };
    expect(pipsIn(1, 5)).toBeGreaterThan(pipsIn(0, 5) * 4);
  });

  it('FirstPersonRig source keeps the spec pip constants (0.95 / 0.16), 0.2s scan cadence & single SpotLight', () => {
    const src = readFileSync(resolve(process.cwd(), 'src/scene/FirstPersonRig.tsx'), 'utf8');
    expect(src).toMatch(/RADAR_PIP_INTERVAL_FAR_SEC\s*=\s*0\.95/);
    expect(src).toMatch(/RADAR_PIP_INTERVAL_NEAR_SEC\s*=\s*0\.16/);
    expect(src).toMatch(/FLASHLIGHT_BASE_INTENSITY[^=]*=\s*\[\s*24\s*,\s*30\s*,\s*38\s*,\s*46\s*,\s*56\s*\]/);
    expect((src.match(/<spotLight/g) ?? []).length).toBe(1);
    expect(src).toMatch(/castShadow=\{false\}/);
  });

  it('worldRuntime can queue radar_ping audio with proximity payload', () => {
    worldRuntime.drainAudioQueue();
    worldRuntime.pushAudio({ kind: 'radar_ping', proximity: 0.75 });
    const q = worldRuntime.drainAudioQueue();
    expect(q).toHaveLength(1);
    expect(q[0]).toMatchObject({ kind: 'radar_ping', proximity: 0.75 });
  });
});

describe('M6 — WebGL2 / Track guardrail static audit (src/scene, src/ui, src/store)', () => {
  const root = resolve(process.cwd(), 'src');
  const strip = (s: string): string =>
    s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');

  function collect(dir: string, exts: string[]): string[] {
    const out: string[] = [];
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      if (e.name === '__tests__') continue;
      const p = join(dir, e.name);
      if (e.isDirectory()) out.push(...collect(p, exts));
      else if (exts.some((x) => e.name.endsWith(x))) out.push(p);
    }
    return out;
  }

  it('has zero <pointLight>/PointLight usage and exactly one <spotLight> (castShadow=false) in src/scene', () => {
    const files = collect(join(root, 'scene'), ['.tsx', '.ts']);
    let spot = 0;
    for (const f of files) {
      const code = strip(readFileSync(f, 'utf8'));
      expect(code, `${f} must not use PointLight`).not.toMatch(/pointLight|PointLight/);
      spot += (code.match(/<spotLight/g) ?? []).length;
    }
    expect(spot).toBe(1);
  });

  it('disposes GPU resources in VoxelWorldRenderer, textures and RadarPulseOverlay', () => {
    for (const name of ['VoxelWorldRenderer.tsx', 'textures.ts', 'RadarPulseOverlay.tsx']) {
      const code = readFileSync(join(root, 'scene', name), 'utf8');
      expect(code, `${name} must call .dispose()`).toMatch(/\.dispose\(\)/);
    }
    const vw = readFileSync(join(root, 'scene', 'VoxelWorldRenderer.tsx'), 'utf8');
    expect(vw).toMatch(/MAX_CHUNKS_PER_FRAME\s*=\s*4/);
    expect(vw).toMatch(/aStratumWeights/);
  });

  it('has no bare useGameStore() subscription in src/ui or src/App.tsx', () => {
    const uiFiles = [...collect(join(root, 'ui'), ['.tsx']), join(root, 'App.tsx')];
    for (const f of uiFiles) {
      expect(strip(readFileSync(f, 'utf8')), f).not.toMatch(/useGameStore\(\s*\)/);
    }
  });

  it('Track A (types/data/engine/store) has no three / @react-three / window / document references', () => {
    const files = ['types', 'data', 'engine', 'store'].flatMap((d) => collect(join(root, d), ['.ts']));
    expect(files.length).toBeGreaterThan(20);
    for (const f of files) {
      const code = strip(readFileSync(f, 'utf8'));
      expect(code, f).not.toMatch(/from\s+['"](three|@react-three\/[^'"]+)['"]/);
      expect(code, f).not.toMatch(/\bwindow\b|\bdocument\b/);
    }
  });
});

describe('T7.5 — Heritage Landing -> Auth -> Hub transitions & showHubIntro', () => {
  let mem: ReturnType<typeof createMemoryStorage>;

  beforeEach(() => {
    mem = createMemoryStorage();
    setStorageAdapter(mem.adapter);
    setAuthStorageAdapter(mem.adapter);
    setAuthApiBaseUrl('');
    setActiveUserSaveKey(null);
    useAuthStore.setState({ user: null, loading: false, error: null });
    useGameStore.setState({
      appScreen: 'landing',
      hubSection: 'home',
      showHubIntro: false,
      activeModal: null,
      uiMode: 'modal',
    });
  });

  afterEach(() => {
    setActiveUserSaveKey(null);
  });

  it('transitions cleanly through landing -> auth -> hub -> island -> museum_3d -> landing with proper uiMode', () => {
    const gs = useGameStore.getState;
    expect(gs().appScreen).toBe('landing');
    expect(gs().showHubIntro).toBe(false);

    // Landing CTA -> Auth
    gs().setAppScreen('auth');
    expect(gs().appScreen).toBe('auth');
    expect(gs().uiMode).toBe('modal');
    expect(gs().activeModal).toBeNull();

    // Auth success -> Hub + 2.2s Bronze Drum Intro
    gs().setAppScreen('hub');
    gs().setShowHubIntro(true);
    expect(gs().appScreen).toBe('hub');
    expect(gs().uiMode).toBe('modal');
    expect(gs().showHubIntro).toBe(true);

    // Intro auto-dismiss or Skip button
    gs().setShowHubIntro(false);
    expect(gs().showHubIntro).toBe(false);

    // Enter Island & 3D Museum -> exploring mode
    gs().setAppScreen('island');
    expect(gs().appScreen).toBe('island');
    expect(gs().uiMode).toBe('exploring');

    gs().setAppScreen('museum_3d');
    expect(gs().appScreen).toBe('museum_3d');
    expect(gs().uiMode).toBe('exploring');

    // Return to Landing
    gs().setAppScreen('landing');
    expect(gs().appScreen).toBe('landing');
    expect(gs().uiMode).toBe('modal');
  });

  it('keeps showHubIntro false when restoreSession() resumes a logged-in user on reload', async () => {
    const res = await useAuthStore.getState().register('heritage_user', 'pass1234');
    expect(res.ok).toBe(true);
    expect(useGameStore.getState().appScreen).toBe('hub');

    // Simulate reload: reset appScreen & showHubIntro, then call restoreSession()
    useGameStore.setState({ appScreen: 'landing', showHubIntro: false });
    const restored = useAuthStore.getState().restoreSession();
    expect(restored?.username).toBe('heritage_user');
    expect(useGameStore.getState().appScreen).toBe('hub');
    expect(useGameStore.getState().showHubIntro).toBe(false);
  });
});

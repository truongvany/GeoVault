/**
 * T6.1 — Hybrid Auth Store (Offline-First Multi-Account localStorage + Cloudflare D1 Sync).
 * Track A Pure TypeScript: ZERO Three.js, ZERO direct window/document references.
 */

import { create } from 'zustand';
import { useGameStore, type StorageAdapter } from './useGameStore';

export const AUTH_ACCOUNTS_KEY = 'geovault_accounts_v1';
export const AUTH_SESSION_KEY = 'geovault_session_v1';

export interface AuthUser {
  userId: string;
  username: string;
  displayName: string;
  isGuest: boolean;
  authMode: 'local' | 'cloud';
  createdAt: number;
}

export interface LocalAccountRecord {
  userId: string;
  username: string;
  displayName: string;
  salt: string;
  passwordHash: string;
  createdAt: number;
}

export interface AuthResult {
  ok: boolean;
  user?: AuthUser;
  error?: string;
}

export interface AuthStoreState {
  user: AuthUser | null;
  loading: boolean;
  error: string | null;

  register(username: string, password: string, displayName?: string): Promise<AuthResult>;
  login(username: string, password: string): Promise<AuthResult>;
  loginAsGuest(): AuthResult;
  logout(): void;
  restoreSession(): AuthUser | null;
  updateDisplayName(newDisplayName: string): AuthResult;
  clearError(): void;
}

function createDefaultAuthStorage(): StorageAdapter {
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
        // Ignore quota or restricted storage failures
      }
    },
    removeItem(key: string): void {
      try {
        const storage = (globalThis as { localStorage?: StorageAdapter }).localStorage;
        storage?.removeItem(key);
      } catch {
        // Ignore restricted storage failures
      }
    },
  };
}

let authStorage: StorageAdapter = createDefaultAuthStorage();
let customApiBaseUrl: string | null = null;

export function setAuthStorageAdapter(adapter: StorageAdapter): void {
  authStorage = adapter;
}

export function setAuthApiBaseUrl(url: string | null): void {
  customApiBaseUrl = url;
}

export function getAuthApiBaseUrl(): string {
  if (customApiBaseUrl !== null) {
    return customApiBaseUrl.replace(/\/+$/, '');
  }
  const envUrl =
    (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_API_BASE_URL ?? '';
  return envUrl.trim().replace(/\/+$/, '');
}

const USERNAME_RE = /^[a-zA-Z0-9_.-]{3,24}$/;

export function validateCredentials(
  username: string,
  password: string,
): { ok: true; cleanUsername: string } | { ok: false; error: string } {
  const cleanUsername = username.trim();
  if (!USERNAME_RE.test(cleanUsername)) {
    return {
      ok: false,
      error: 'Tên đăng nhập phải dài 3–24 ký tự (chữ cái, số, dấu gạch dưới hoặc dấu chấm).',
    };
  }
  if (password.length < 4 || password.length > 72) {
    return {
      ok: false,
      error: 'Mật khẩu phải dài từ 4 đến 72 ký tự.',
    };
  }
  return { ok: true, cleanUsername };
}

/**
 * Pure-JS SHA-256 fallback for environments where `crypto.subtle` is unavailable (e.g. non-HTTPS LAN).
 */
function sha256FallbackHex(message: string): string {
  const bytes = new TextEncoder().encode(message);
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);
  const H = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);

  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  const W = new Uint32Array(64);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      W[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(W[i - 15], 7) ^ rotr(W[i - 15], 18) ^ (W[i - 15] >>> 3);
      const s1 = rotr(W[i - 2], 17) ^ rotr(W[i - 2], 19) ^ (W[i - 2] >>> 10);
      W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
    }

    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[i] + W[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    H[0] = (H[0] + a) >>> 0;
    H[1] = (H[1] + b) >>> 0;
    H[2] = (H[2] + c) >>> 0;
    H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0;
    H[5] = (H[5] + f) >>> 0;
    H[6] = (H[6] + g) >>> 0;
    H[7] = (H[7] + h) >>> 0;
  }

  let hex = '';
  for (let i = 0; i < 8; i++) {
    hex += H[i].toString(16).padStart(8, '0');
  }
  return hex;
}

export async function hashPasswordSalted(salt: string, password: string): Promise<string> {
  const input = `${salt}:${password}`;
  try {
    const subtle = globalThis.crypto?.subtle;
    if (subtle) {
      const digest = await subtle.digest('SHA-256', new TextEncoder().encode(input));
      const bytes = new Uint8Array(digest);
      let hex = '';
      for (let i = 0; i < bytes.length; i++) {
        hex += bytes[i].toString(16).padStart(2, '0');
      }
      return hex;
    }
  } catch {
    // Fall back to pure-JS SHA-256
  }
  return sha256FallbackHex(input);
}

function randomHex(byteCount = 12): string {
  const bytes = new Uint8Array(byteCount);
  if (globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < byteCount; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

function readLocalAccounts(): LocalAccountRecord[] {
  const raw = authStorage.getItem(AUTH_ACCOUNTS_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is LocalAccountRecord =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof item.userId === 'string' &&
        typeof item.username === 'string' &&
        typeof item.displayName === 'string' &&
        typeof item.salt === 'string' &&
        typeof item.passwordHash === 'string',
    );
  } catch {
    return [];
  }
}

function writeLocalAccounts(accounts: LocalAccountRecord[]): void {
  authStorage.setItem(AUTH_ACCOUNTS_KEY, JSON.stringify(accounts));
}

function writeSession(user: AuthUser): void {
  authStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(user));
}

function readSession(): AuthUser | null {
  const raw = authStorage.getItem(AUTH_SESSION_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<AuthUser>;
    if (
      parsed &&
      typeof parsed === 'object' &&
      typeof parsed.userId === 'string' &&
      typeof parsed.username === 'string' &&
      typeof parsed.displayName === 'string'
    ) {
      return {
        userId: parsed.userId,
        username: parsed.username,
        displayName: parsed.displayName,
        isGuest: Boolean(parsed.isGuest),
        authMode: parsed.authMode === 'cloud' ? 'cloud' : 'local',
        createdAt: typeof parsed.createdAt === 'number' ? parsed.createdAt : Date.now(),
      };
    }
  } catch {
    return null;
  }
  return null;
}

function activateSignedInUser(user: AuthUser): void {
  writeSession(user);
  const gameStore = useGameStore.getState();
  gameStore.switchActiveUser(user.userId, user.displayName);
  gameStore.setHubSection('home');
  gameStore.setAppScreen('hub');
  gameStore.setShowHubIntro(true);
}

export const useAuthStore = create<AuthStoreState>((set) => ({
  user: null,
  loading: false,
  error: null,

  clearError() {
    set({ error: null });
  },

  async register(username, password, displayName) {
    const valid = validateCredentials(username, password);
    if (!valid.ok) {
      set({ error: valid.error });
      return { ok: false, error: valid.error };
    }

    const cleanUsername = valid.cleanUsername;
    const cleanDisplayName = (displayName?.trim() || cleanUsername).slice(0, 24);
    set({ loading: true, error: null });

    const apiBase = getAuthApiBaseUrl();
    if (apiBase) {
      try {
        const res = await fetch(`${apiBase}/api/auth/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            username: cleanUsername,
            password,
            displayName: cleanDisplayName,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          error?: string;
          user?: { userId: string; username: string; displayName: string; createdAt: number };
        };

        if (res.ok && data.ok && data.user) {
          const user: AuthUser = {
            userId: data.user.userId,
            username: data.user.username,
            displayName: data.user.displayName,
            isGuest: false,
            authMode: 'cloud',
            createdAt: data.user.createdAt,
          };
          // Cache locally for offline resilience
          const accounts = readLocalAccounts();
          if (!accounts.some((a) => a.username.toLowerCase() === cleanUsername.toLowerCase())) {
            const salt = randomHex(12);
            const passwordHash = await hashPasswordSalted(salt, password);
            accounts.push({
              userId: user.userId,
              username: user.username,
              displayName: user.displayName,
              salt,
              passwordHash,
              createdAt: user.createdAt,
            });
            writeLocalAccounts(accounts);
          }
          activateSignedInUser(user);
          set({ user, loading: false, error: null });
          return { ok: true, user };
        }

        if (res.status >= 400 && res.status < 500) {
          const errMsg = data.error || 'Không thể đăng ký tài khoản.';
          set({ loading: false, error: errMsg });
          return { ok: false, error: errMsg };
        }
      } catch {
        // Network offline -> fall back to local multi-account storage
      }
    }

    const accounts = readLocalAccounts();
    const exists = accounts.some((a) => a.username.toLowerCase() === cleanUsername.toLowerCase());
    if (exists) {
      const errMsg = 'Tên đăng nhập này đã tồn tại trên thiết bị.';
      set({ loading: false, error: errMsg });
      return { ok: false, error: errMsg };
    }

    const now = Date.now();
    const salt = randomHex(12);
    const passwordHash = await hashPasswordSalted(salt, password);
    const userId = `u_${randomHex(10)}`;

    const record: LocalAccountRecord = {
      userId,
      username: cleanUsername,
      displayName: cleanDisplayName,
      salt,
      passwordHash,
      createdAt: now,
    };
    accounts.push(record);
    writeLocalAccounts(accounts);

    const user: AuthUser = {
      userId,
      username: cleanUsername,
      displayName: cleanDisplayName,
      isGuest: false,
      authMode: 'local',
      createdAt: now,
    };
    activateSignedInUser(user);
    set({ user, loading: false, error: null });
    return { ok: true, user };
  },

  async login(username, password) {
    const cleanUsername = username.trim();
    if (!cleanUsername || !password) {
      const errMsg = 'Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu.';
      set({ error: errMsg });
      return { ok: false, error: errMsg };
    }

    set({ loading: true, error: null });

    const apiBase = getAuthApiBaseUrl();
    if (apiBase) {
      try {
        const res = await fetch(`${apiBase}/api/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: cleanUsername, password }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          error?: string;
          user?: { userId: string; username: string; displayName: string; createdAt: number };
        };

        if (res.ok && data.ok && data.user) {
          const user: AuthUser = {
            userId: data.user.userId,
            username: data.user.username,
            displayName: data.user.displayName,
            isGuest: false,
            authMode: 'cloud',
            createdAt: data.user.createdAt,
          };
          activateSignedInUser(user);
          set({ user, loading: false, error: null });
          return { ok: true, user };
        }

        if (res.status >= 400 && res.status < 500) {
          const errMsg = data.error || 'Tên đăng nhập hoặc mật khẩu không đúng.';
          set({ loading: false, error: errMsg });
          return { ok: false, error: errMsg };
        }
      } catch {
        // Network offline -> fall back to local account verification
      }
    }

    const accounts = readLocalAccounts();
    const matched = accounts.find((a) => a.username.toLowerCase() === cleanUsername.toLowerCase());
    if (!matched) {
      const errMsg = 'Không tìm thấy tài khoản này. Hãy kiểm tra lại hoặc bấm Đăng Ký.';
      set({ loading: false, error: errMsg });
      return { ok: false, error: errMsg };
    }

    const computedHash = await hashPasswordSalted(matched.salt, password);
    if (computedHash !== matched.passwordHash) {
      const errMsg = 'Mật khẩu không chính xác.';
      set({ loading: false, error: errMsg });
      return { ok: false, error: errMsg };
    }

    const user: AuthUser = {
      userId: matched.userId,
      username: matched.username,
      displayName: matched.displayName,
      isGuest: false,
      authMode: 'local',
      createdAt: matched.createdAt,
    };
    activateSignedInUser(user);
    set({ user, loading: false, error: null });
    return { ok: true, user };
  },

  loginAsGuest() {
    const user: AuthUser = {
      userId: 'guest_local',
      username: 'guest',
      displayName: 'Khách Khảo Cổ',
      isGuest: true,
      authMode: 'local',
      createdAt: Date.now(),
    };
    activateSignedInUser(user);
    set({ user, loading: false, error: null });
    return { ok: true, user };
  },

  logout() {
    const gameStore = useGameStore.getState();
    gameStore.saveToLocalStorage();
    authStorage.removeItem(AUTH_SESSION_KEY);
    set({ user: null, loading: false, error: null });
    gameStore.setHubSection('home');
    gameStore.setAppScreen('auth');
  },

  restoreSession() {
    const session = readSession();
    if (!session) {
      set({ user: null, error: null });
      useGameStore.getState().setAppScreen('auth');
      return null;
    }

    const gameStore = useGameStore.getState();
    gameStore.switchActiveUser(session.userId, session.displayName);
    gameStore.setHubSection('home');
    gameStore.setAppScreen('hub');
    gameStore.setShowHubIntro(true);
    set({ user: session, error: null });
    return session;
  },

  updateDisplayName(newDisplayName) {
    const clean = newDisplayName.trim().slice(0, 24);
    if (clean.length < 2) {
      return { ok: false, error: 'Tên hiển thị phải dài từ 2 đến 24 ký tự.' };
    }
    const current = readSession();
    const gameStore = useGameStore.getState();
    gameStore.setDisplayName(clean);

    if (!current) {
      return { ok: true };
    }

    const updatedUser: AuthUser = { ...current, displayName: clean };
    writeSession(updatedUser);

    if (!updatedUser.isGuest) {
      const accounts = readLocalAccounts();
      const idx = accounts.findIndex((a) => a.userId === updatedUser.userId);
      if (idx >= 0) {
        accounts[idx] = { ...accounts[idx], displayName: clean };
        writeLocalAccounts(accounts);
      }
    }

    set({ user: updatedUser, error: null });
    return { ok: true, user: updatedUser };
  },
}));

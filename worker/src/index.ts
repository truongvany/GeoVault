/**
 * T5.1 — Cloudflare Worker Entrypoint (Cloud Save, Leaderboard & Co-op Room Router).
 */

import type { ChapterId, MuseumEntry, PlayerProgress } from '../../src/types/game';
import { ExcavationRoomDO, type ChestSharedState } from './ExcavationRoomDO';

export { ExcavationRoomDO };

export interface Env {
  DB: D1Database;
  EXCAVATION_ROOM: DurableObjectNamespace<ExcavationRoomDO>;
  ASSETS?: Fetcher;
  ALLOWED_ORIGIN?: string;
}

const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // Unambiguous (no 0/O/1/I)
const MAX_SAVE_BYTES = 64 * 1024;
const VALID_CHAPTERS = new Set<ChapterId>(['dong_son', 'cham_pa', 'imperial_citadel']);
const AUTH_USERNAME_RE = /^[a-zA-Z0-9_.-]{3,24}$/;

function randomHex(byteCount = 16): string {
  const bytes = new Uint8Array(byteCount);
  crypto.getRandomValues(bytes);
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

function corsHeaders(env: Env, request: Request): Headers {
  const origin = request.headers.get('Origin') ?? '*';
  const allowed = env.ALLOWED_ORIGIN && env.ALLOWED_ORIGIN !== '*' ? env.ALLOWED_ORIGIN : origin;
  const headers = new Headers();
  headers.set('Access-Control-Allow-Origin', allowed);
  headers.set('Access-Control-Allow-Methods', 'GET, PUT, POST, OPTIONS');
  headers.set('Access-Control-Allow-Headers', 'Content-Type, X-Player-Id, X-Player-Token');
  headers.set('Access-Control-Max-Age', '86400');
  return headers;
}

function jsonResponse(
  env: Env,
  request: Request,
  body: unknown,
  status = 200,
  extraHeaders?: Record<string, string>,
): Response {
  const headers = corsHeaders(env, request);
  headers.set('Content-Type', 'application/json; charset=utf-8');
  if (extraHeaders) {
    for (const [k, v] of Object.entries(extraHeaders)) {
      headers.set(k, v);
    }
  }
  return new Response(JSON.stringify(body), { status, headers });
}

async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', data);
  const bytes = new Uint8Array(digest);
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

function generateRoomCode(): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += ROOM_ALPHABET[bytes[i] % ROOM_ALPHABET.length];
  }
  return code;
}

function isValidRoomCode(code: string): boolean {
  if (code.length !== 6) return false;
  for (let i = 0; i < 6; i++) {
    if (!ROOM_ALPHABET.includes(code[i])) return false;
  }
  return true;
}

function summarizeMuseum(museum: Record<string, MuseumEntry> | undefined): {
  entries: Array<{ artifactId: string; entry: MuseumEntry }>;
  artifactCount: number;
  sGradeCount: number;
} {
  if (!museum || typeof museum !== 'object') {
    return { entries: [], artifactCount: 0, sGradeCount: 0 };
  }
  const entries: Array<{ artifactId: string; entry: MuseumEntry }> = [];
  let sGradeCount = 0;
  for (const [artifactId, entry] of Object.entries(museum)) {
    if (!entry || (entry.bestGrade !== 'S' && entry.bestGrade !== 'A' && entry.bestGrade !== 'B')) {
      continue;
    }
    entries.push({ artifactId, entry });
    if (entry.bestGrade === 'S') sGradeCount++;
  }
  return {
    entries: entries.slice(0, 24),
    artifactCount: Math.min(24, entries.length),
    sGradeCount: Math.min(24, sGradeCount),
  };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(env, request) });
    }

    const url = new URL(request.url);
    const { pathname } = url;

    // 1. Health check
    if (pathname === '/api/health' && request.method === 'GET') {
      return jsonResponse(env, request, { ok: true, version: 1, ts: Date.now() });
    }

    // 1b. Hybrid Auth Register POST /api/auth/register
    if (pathname === '/api/auth/register' && request.method === 'POST') {
      let body: { username?: string; password?: string; displayName?: string };
      try {
        body = (await request.json()) as typeof body;
      } catch {
        return jsonResponse(env, request, { error: 'JSON không hợp lệ.' }, 400);
      }

      const username = (body.username ?? '').trim();
      const password = typeof body.password === 'string' ? body.password : '';
      const displayName = ((body.displayName ?? '').trim() || username).slice(0, 24);

      if (!AUTH_USERNAME_RE.test(username)) {
        return jsonResponse(
          env,
          request,
          { error: 'Tên đăng nhập phải dài 3–24 ký tự (chữ cái, số, _, ., -).' },
          400,
        );
      }
      if (password.length < 4 || password.length > 72) {
        return jsonResponse(env, request, { error: 'Mật khẩu phải dài từ 4 đến 72 ký tự.' }, 400);
      }

      const existing = await env.DB.prepare(
        'SELECT user_id FROM accounts WHERE username = ? COLLATE NOCASE',
      )
        .bind(username)
        .first<{ user_id: string }>();

      if (existing) {
        return jsonResponse(env, request, { error: 'Tên đăng nhập này đã được sử dụng.' }, 409);
      }

      const now = Date.now();
      const userId = `u_${randomHex(10)}`;
      const salt = randomHex(12);
      const passwordHash = await sha256Hex(`${salt}:${password}`);

      await env.DB.prepare(
        `INSERT INTO accounts (user_id, username, display_name, password_salt, password_hash, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
        .bind(userId, username, displayName, salt, passwordHash, now, now)
        .run();

      return jsonResponse(
        env,
        request,
        {
          ok: true,
          user: {
            userId,
            username,
            displayName,
            createdAt: now,
          },
        },
        201,
      );
    }

    // 1c. Hybrid Auth Login POST /api/auth/login
    if (pathname === '/api/auth/login' && request.method === 'POST') {
      let body: { username?: string; password?: string };
      try {
        body = (await request.json()) as typeof body;
      } catch {
        return jsonResponse(env, request, { error: 'JSON không hợp lệ.' }, 400);
      }

      const username = (body.username ?? '').trim();
      const password = typeof body.password === 'string' ? body.password : '';
      if (!username || !password) {
        return jsonResponse(
          env,
          request,
          { error: 'Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu.' },
          400,
        );
      }

      const row = await env.DB.prepare(
        'SELECT user_id, username, display_name, password_salt, password_hash, created_at FROM accounts WHERE username = ? COLLATE NOCASE',
      )
        .bind(username)
        .first<{
          user_id: string;
          username: string;
          display_name: string;
          password_salt: string;
          password_hash: string;
          created_at: number;
        }>();

      if (!row) {
        return jsonResponse(
          env,
          request,
          { error: 'Tên đăng nhập hoặc mật khẩu không chính xác.' },
          401,
        );
      }

      const computedHash = await sha256Hex(`${row.password_salt}:${password}`);
      if (computedHash !== row.password_hash) {
        return jsonResponse(
          env,
          request,
          { error: 'Tên đăng nhập hoặc mật khẩu không chính xác.' },
          401,
        );
      }

      return jsonResponse(env, request, {
        ok: true,
        user: {
          userId: row.user_id,
          username: row.username,
          displayName: row.display_name,
          createdAt: row.created_at,
        },
      });
    }

    // 2. Cloud Save GET
    if (pathname === '/api/save' && request.method === 'GET') {
      const playerId = request.headers.get('X-Player-Id')?.trim();
      const token = request.headers.get('X-Player-Token')?.trim();
      if (!playerId || !token || playerId.length > 64 || token.length < 8) {
        return jsonResponse(env, request, { error: 'Thiếu thông tin xác thực người chơi.' }, 401);
      }

      const row = await env.DB.prepare(
        'SELECT auth_token_hash, display_name, progress_json, updated_at, schema_version FROM players WHERE player_id = ?',
      )
        .bind(playerId)
        .first<{
          auth_token_hash: string;
          display_name: string;
          progress_json: string;
          updated_at: number;
          schema_version: number;
        }>();

      if (!row) {
        return jsonResponse(env, request, { error: 'Chưa có bản lưu trên Cloud.' }, 404);
      }

      const tokenHash = await sha256Hex(token);
      if (tokenHash !== row.auth_token_hash) {
        return jsonResponse(env, request, { error: 'Token xác thực không hợp lệ.' }, 403);
      }

      return jsonResponse(env, request, {
        displayName: row.display_name,
        progress: JSON.parse(row.progress_json) as PlayerProgress,
        updatedAt: row.updated_at,
        schemaVersion: row.schema_version,
      });
    }

    // 3. Cloud Save PUT (with optimistic concurrency 409 guard + atomic D1 batch)
    if (pathname === '/api/save' && request.method === 'PUT') {
      const playerId = request.headers.get('X-Player-Id')?.trim();
      const token = request.headers.get('X-Player-Token')?.trim();
      if (!playerId || !token || playerId.length > 64 || token.length < 8) {
        return jsonResponse(env, request, { error: 'Thiếu thông tin xác thực người chơi.' }, 401);
      }

      const rawText = await request.text();
      if (rawText.length > MAX_SAVE_BYTES) {
        return jsonResponse(env, request, { error: 'Dữ liệu lưu vượt quá giới hạn 64 KB.' }, 413);
      }

      let payload: {
        displayName?: string;
        progress?: PlayerProgress;
        clientUpdatedAt?: number;
        schemaVersion?: number;
      };
      try {
        payload = JSON.parse(rawText) as typeof payload;
      } catch {
        return jsonResponse(env, request, { error: 'JSON không hợp lệ.' }, 400);
      }

      if (!payload.progress || typeof payload.progress !== 'object') {
        return jsonResponse(env, request, { error: 'Thiếu progress snapshot.' }, 400);
      }

      const rf = Number(payload.progress.rf);
      const kp = Number(payload.progress.kp);
      if (!Number.isFinite(rf) || rf < 0 || !Number.isFinite(kp) || kp < 0) {
        return jsonResponse(env, request, { error: 'Chỉ số RF/KP không hợp lệ.' }, 400);
      }

      const tokenHash = await sha256Hex(token);
      const existing = await env.DB.prepare(
        'SELECT auth_token_hash, progress_json, updated_at FROM players WHERE player_id = ?',
      )
        .bind(playerId)
        .first<{ auth_token_hash: string; progress_json: string; updated_at: number }>();

      if (existing) {
        if (existing.auth_token_hash !== tokenHash) {
          return jsonResponse(env, request, { error: 'Token xác thực không khớp.' }, 403);
        }
        const clientUpdatedAt = Number(payload.clientUpdatedAt ?? 0);
        if (clientUpdatedAt > 0 && existing.updated_at > clientUpdatedAt) {
          return jsonResponse(
            env,
            request,
            {
              conflict: true,
              serverProgress: JSON.parse(existing.progress_json) as PlayerProgress,
              serverUpdatedAt: existing.updated_at,
            },
            409,
          );
        }
      }

      const now = Date.now();
      const displayName = (payload.displayName || 'Nhà Khảo Cổ').trim().slice(0, 24) || 'Nhà Khảo Cổ';
      const schemaVersion = Number.isInteger(payload.schemaVersion) ? Number(payload.schemaVersion) : 1;
      const museumSummary = summarizeMuseum(payload.progress.museum);
      const progressJson = JSON.stringify(payload.progress);

      const statements: D1PreparedStatement[] = [
        env.DB.prepare(
          `INSERT INTO players (
             player_id, auth_token_hash, display_name, progress_json,
             rf, kp, artifact_count, s_grade_count, schema_version, updated_at, created_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(player_id) DO UPDATE SET
             display_name = excluded.display_name,
             progress_json = excluded.progress_json,
             rf = excluded.rf,
             kp = excluded.kp,
             artifact_count = excluded.artifact_count,
             s_grade_count = excluded.s_grade_count,
             schema_version = excluded.schema_version,
             updated_at = excluded.updated_at`,
        ).bind(
          playerId,
          tokenHash,
          displayName,
          progressJson,
          Math.floor(rf),
          Math.floor(kp),
          museumSummary.artifactCount,
          museumSummary.sGradeCount,
          schemaVersion,
          now,
          now,
        ),
      ];

      for (const { artifactId, entry } of museumSummary.entries) {
        statements.push(
          env.DB.prepare(
            `INSERT INTO museum_entries (player_id, artifact_id, best_grade, discovered_count, first_found_at)
             VALUES (?, ?, ?, ?, ?)
             ON CONFLICT(player_id, artifact_id) DO UPDATE SET
               best_grade = excluded.best_grade,
               discovered_count = excluded.discovered_count`,
          ).bind(
            playerId,
            artifactId,
            entry.bestGrade,
            Math.max(1, Math.floor(entry.discoveredCount || 1)),
            Math.floor(entry.firstFoundAt || now),
          ),
        );
      }

      await env.DB.batch(statements);

      return jsonResponse(env, request, {
        ok: true,
        updatedAt: now,
        artifactCount: museumSummary.artifactCount,
        sGradeCount: museumSummary.sGradeCount,
      });
    }

    // 4. Global Leaderboard GET
    if (pathname === '/api/leaderboard' && request.method === 'GET') {
      const limitParam = Number(url.searchParams.get('limit') ?? '50');
      const limit = Math.max(1, Math.min(100, Number.isFinite(limitParam) ? Math.floor(limitParam) : 50));

      const { results } = await env.DB.prepare(
        `SELECT display_name, artifact_count, s_grade_count, kp, updated_at
         FROM players
         ORDER BY artifact_count DESC, kp DESC, s_grade_count DESC, updated_at ASC
         LIMIT ?`,
      )
        .bind(limit)
        .all<{
          display_name: string;
          artifact_count: number;
          s_grade_count: number;
          kp: number;
          updated_at: number;
        }>();

      const entries = (results ?? []).map((row, idx) => ({
        rank: idx + 1,
        displayName: row.display_name,
        artifactCount: row.artifact_count,
        sGradeCount: row.s_grade_count,
        kp: row.kp,
        updatedAt: row.updated_at,
      }));

      return jsonResponse(env, request, { entries }, 200, {
        'Cache-Control': 'public, max-age=30',
      });
    }

    // 5. Create Co-op Room POST /api/rooms
    if (pathname === '/api/rooms' && request.method === 'POST') {
      let body: {
        chapterId?: ChapterId;
        siteSeed?: number;
        hostId?: string;
        initialChests?: ChestSharedState[];
      };
      try {
        body = (await request.json()) as typeof body;
      } catch {
        return jsonResponse(env, request, { error: 'JSON không hợp lệ.' }, 400);
      }

      const chapterId: ChapterId =
        body.chapterId && VALID_CHAPTERS.has(body.chapterId) ? body.chapterId : 'dong_son';
      const siteSeed =
        typeof body.siteSeed === 'number' && Number.isFinite(body.siteSeed)
          ? Math.floor(Math.abs(body.siteSeed)) || 1001
          : Math.floor(100000 + Math.random() * 899999);
      const hostId = (body.hostId || crypto.randomUUID()).slice(0, 64);

      const roomCode = generateRoomCode();
      const stub = env.EXCAVATION_ROOM.get(env.EXCAVATION_ROOM.idFromName(roomCode));
      const initRes = await stub.fetch('https://room.internal/init', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: roomCode,
          chapterId,
          siteSeed,
          hostId,
          initialChests: body.initialChests,
        }),
      });

      if (!initRes.ok) {
        return jsonResponse(env, request, { error: 'Không thể khởi tạo phòng Co-op.' }, 500);
      }

      return jsonResponse(env, request, {
        roomCode,
        chapterId,
        siteSeed,
      });
    }

    // 6. Co-op Room Info & WebSocket Upgrade: /api/rooms/:code/ws
    const wsMatch = pathname.match(/^\/api\/rooms\/([A-Za-z0-9]{6})\/ws$/);
    if (wsMatch) {
      const code = wsMatch[1].toUpperCase();
      if (!isValidRoomCode(code)) {
        return jsonResponse(env, request, { error: 'Mã phòng 6 ký tự không hợp lệ.' }, 400);
      }
      const stub = env.EXCAVATION_ROOM.get(env.EXCAVATION_ROOM.idFromName(code));
      return stub.fetch(request);
    }

    const infoMatch = pathname.match(/^\/api\/rooms\/([A-Za-z0-9]{6})$/);
    if (infoMatch && request.method === 'GET') {
      const code = infoMatch[1].toUpperCase();
      if (!isValidRoomCode(code)) {
        return jsonResponse(env, request, { error: 'Mã phòng không hợp lệ.' }, 400);
      }
      const stub = env.EXCAVATION_ROOM.get(env.EXCAVATION_ROOM.idFromName(code));
      const infoRes = await stub.fetch('https://room.internal/info');
      const data = await infoRes.json();
      return jsonResponse(env, request, data, infoRes.status);
    }

    if (!pathname.startsWith('/api/') && env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return jsonResponse(env, request, { error: 'Not Found' }, 404);
  },
};

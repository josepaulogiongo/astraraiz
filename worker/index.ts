/**
 * AstraRaiz Edge Worker (Cloudflare Workers + Static Assets + D1 Accounts & Global Rank)
 *
 * Simple model:
 * - POST /api/login { name, pin } -> creates account or logs in; returns { token, save?, score?, scoreText? }
 * - POST /api/save  { name, token, save, score, scoreText, planet?, tier? } -> stores latest save & score
 * - GET  /api/rank?me=name -> returns top 50 leaderboard + caller's rank if outside top 50
 */

export interface FetcherLike {
  fetch(input: Request | string): Promise<Response>;
}

export interface D1StatementLike {
  bind(...values: unknown[]): D1StatementLike;
  first<T = unknown>(): Promise<T | null>;
  all<T = unknown>(): Promise<{ results: T[] }>;
  run(): Promise<unknown>;
}

export interface D1DatabaseLike {
  prepare(sql: string): D1StatementLike;
}

export interface WorkerEnv {
  ASSETS: FetcherLike;
  DB: D1DatabaseLike;
}

export interface PlayerRow {
  name_key: string;
  name: string;
  pin_salt: string;
  pin_hash: string;
  fails: number;
  locked_until: number;
  save: string | null;
  score: number;
  score_text: string;
  planet: string | null;
  tier: number | null;
  updated_at: number;
}

export interface RankRow {
  name_key: string;
  name: string;
  score: number;
  score_text: string;
  planet: string | null;
  tier: number | null;
  updated_at: number;
}

export interface PlayerRepo {
  findByKey(nameKey: string): Promise<PlayerRow | null>;
  create(row: PlayerRow): Promise<void>;
  updateAuthState(nameKey: string, fails: number, lockedUntil: number): Promise<void>;
  updateSave(
    nameKey: string,
    save: string,
    score: number,
    scoreText: string,
    planet: string | null,
    tier: number | null,
    updatedAt: number,
  ): Promise<void>;
  getTopRank(limit: number): Promise<RankRow[]>;
  getRankPosition(nameKey: string): Promise<{ rank: number; row: RankRow } | null>;
}

export function createD1PlayerRepo(db: D1DatabaseLike): PlayerRepo {
  return {
    async findByKey(nameKey) {
      return db
        .prepare(
          'SELECT name_key, name, pin_salt, pin_hash, fails, locked_until, save, score, score_text, planet, tier, updated_at FROM players WHERE name_key = ?',
        )
        .bind(nameKey)
        .first<PlayerRow>();
    },
    async create(row) {
      await db
        .prepare(
          'INSERT INTO players (name_key, name, pin_salt, pin_hash, fails, locked_until, save, score, score_text, planet, tier, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        )
        .bind(
          row.name_key,
          row.name,
          row.pin_salt,
          row.pin_hash,
          row.fails,
          row.locked_until,
          row.save,
          row.score,
          row.score_text,
          row.planet,
          row.tier,
          row.updated_at,
        )
        .run();
    },
    async updateAuthState(nameKey, fails, lockedUntil) {
      await db
        .prepare('UPDATE players SET fails = ?, locked_until = ? WHERE name_key = ?')
        .bind(fails, lockedUntil, nameKey)
        .run();
    },
    async updateSave(nameKey, save, score, scoreText, planet, tier, updatedAt) {
      await db
        .prepare(
          'UPDATE players SET save = ?, score = ?, score_text = ?, planet = ?, tier = ?, updated_at = ? WHERE name_key = ?',
        )
        .bind(save, score, scoreText, planet, tier, updatedAt, nameKey)
        .run();
    },
    async getTopRank(limit) {
      const res = await db
        .prepare(
          'SELECT name_key, name, score, score_text, planet, tier, updated_at FROM players WHERE save IS NOT NULL ORDER BY score DESC, updated_at ASC LIMIT ?',
        )
        .bind(limit)
        .all<RankRow>();
      return res.results ?? [];
    },
    async getRankPosition(nameKey) {
      const row = await db
        .prepare(
          'SELECT name_key, name, score, score_text, planet, tier, updated_at FROM players WHERE name_key = ? AND save IS NOT NULL',
        )
        .bind(nameKey)
        .first<RankRow>();
      if (!row) return null;
      const countRow = await db
        .prepare(
          'SELECT COUNT(*) AS higher FROM players WHERE save IS NOT NULL AND (score > ? OR (score = ? AND updated_at < ?))',
        )
        .bind(row.score, row.score, row.updated_at)
        .first<{ higher: number }>();
      return {
        rank: (countRow?.higher ?? 0) + 1,
        row,
      };
    },
  };
}

const MAX_BODY_BYTES = 64 * 1024;
const MAX_SAVE_CHARS = 58_000;
const PBKDF2_ITERATIONS = 10_000;
const MAX_PIN_FAILS = 8;
const LOCKOUT_MS = 15 * 60 * 1000;
const RANK_LIMIT = 50;

const NAME_REGEX = /^[A-Za-zÀ-ÖØ-öø-ÿ0-9 _-]{3,16}$/;

const CSP_HEADER = [
  "default-src 'self'",
  "script-src 'self' https://static.cloudflareinsights.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self' https://cloudflareinsights.com",
  "media-src 'self'",
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  'upgrade-insecure-requests',
].join('; ');

function normalizeName(raw: unknown): { name: string; nameKey: string } | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim().replace(/\s+/g, ' ');
  if (!NAME_REGEX.test(trimmed)) return null;
  return { name: trimmed, nameKey: trimmed.toLowerCase() };
}

function validatePin(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (trimmed.length < 4 || trimmed.length > 12) return null;
  return trimmed;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(input: string): Uint8Array<ArrayBuffer> {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((input.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function constantTimeBytesEqual(a: Uint8Array<ArrayBuffer>, b: Uint8Array<ArrayBuffer>): boolean {
  if (a.byteLength !== b.byteLength) return false;
  const subtle = crypto.subtle as SubtleCrypto & {
    timingSafeEqual?: (x: BufferSource, y: BufferSource) => boolean;
  };
  if (typeof subtle.timingSafeEqual === 'function') {
    return subtle.timingSafeEqual(a, b);
  }
  let diff = 0;
  for (let i = 0; i < a.byteLength; i += 1) {
    diff |= a[i]! ^ b[i]!;
  }
  return diff === 0;
}

function generateSalt(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return bytesToBase64Url(bytes);
}

async function sha256Base64Url(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return bytesToBase64Url(new Uint8Array(digest));
}

async function derivePinHash(pin: string, saltBase64Url: string): Promise<string> {
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(pin),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const saltBytes = base64UrlToBytes(saltBase64Url);
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      hash: 'SHA-256',
      salt: saltBytes.buffer as ArrayBuffer,
      iterations: PBKDF2_ITERATIONS,
    },
    keyMaterial,
    256,
  );
  return bytesToBase64Url(new Uint8Array(bits));
}

async function deriveSessionToken(pinHash: string): Promise<string> {
  return sha256Base64Url(`tok:${pinHash}`);
}

async function verifyToken(candidateToken: string, pinHash: string): Promise<boolean> {
  if (typeof candidateToken !== 'string' || candidateToken.length < 16 || candidateToken.length > 128) {
    return false;
  }
  const expected = await deriveSessionToken(pinHash);
  return constantTimeBytesEqual(base64UrlToBytes(candidateToken), base64UrlToBytes(expected));
}

async function readBoundedJson(
  request: Request,
): Promise<{ ok: true; data: Record<string, unknown> } | { ok: false; status: number; error: string }> {
  const ct = request.headers.get('content-type') ?? '';
  if (!ct.toLowerCase().includes('application/json')) {
    return { ok: false, status: 415, error: 'INVALID_CONTENT_TYPE' };
  }
  const contentLength = request.headers.get('content-length');
  if (contentLength) {
    const parsedLen = Number(contentLength);
    if (Number.isFinite(parsedLen) && parsedLen > MAX_BODY_BYTES) {
      return { ok: false, status: 413, error: 'PAYLOAD_TOO_LARGE' };
    }
  }
  if (!request.body) {
    return { ok: false, status: 400, error: 'EMPTY_BODY' };
  }
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > MAX_BODY_BYTES) {
        await reader.cancel();
        return { ok: false, status: 413, error: 'PAYLOAD_TOO_LARGE' };
      }
      chunks.push(value);
    }
  } catch {
    return { ok: false, status: 400, error: 'READ_FAILED' };
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    const parsed: unknown = JSON.parse(new TextDecoder().decode(merged));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, status: 400, error: 'INVALID_JSON' };
    }
    return { ok: true, data: parsed as Record<string, unknown> };
  } catch {
    return { ok: false, status: 400, error: 'INVALID_JSON' };
  }
}

function isOriginAllowed(request: Request): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return true;
  try {
    return new URL(origin).host === new URL(request.url).host;
  } catch {
    return false;
  }
}

function applySecurityHeaders(headers: Headers, pathname: string, isApi: boolean, cacheControl?: string): void {
  headers.set('Content-Security-Policy', CSP_HEADER);
  headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('X-Frame-Options', 'DENY');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  headers.set(
    'Permissions-Policy',
    'geolocation=(), microphone=(), payment=(), usb=(), magnetometer=(), gyroscope=()',
  );
  headers.set('Cross-Origin-Opener-Policy', 'same-origin');
  headers.set('Cross-Origin-Resource-Policy', 'same-origin');

  if (isApi) {
    headers.set('Cache-Control', cacheControl ?? 'no-store, max-age=0');
    headers.set('X-Robots-Tag', 'noindex, nofollow');
    return;
  }

  if (pathname === '/sw.js' || pathname === '/registerSW.js') {
    headers.set('Cache-Control', 'no-cache, no-store, must-revalidate');
  } else if (pathname.startsWith('/assets/')) {
    headers.set('Cache-Control', 'public, max-age=31536000, immutable');
  } else if (pathname.startsWith('/icons/')) {
    headers.set('Cache-Control', 'public, max-age=86400');
  } else if (pathname === '/manifest.webmanifest') {
    headers.set('Cache-Control', 'public, max-age=3600');
  } else if (pathname === '/' || pathname.endsWith('.html')) {
    headers.set('Cache-Control', 'no-cache');
  }
}

function jsonResponse(
  body: Record<string, unknown>,
  status = 200,
  cacheControl?: string,
): Response {
  const headers = new Headers({ 'Content-Type': 'application/json; charset=utf-8' });
  applySecurityHeaders(headers, '/api', true, cacheControl);
  return new Response(JSON.stringify(body), { status, headers });
}

export async function handleApiRequest(
  request: Request,
  repo: PlayerRepo,
  url: URL,
  nowMs = Date.now(),
): Promise<Response> {
  const pathname = url.pathname;

  if (pathname === '/api/health') {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return jsonResponse({ ok: false, error: 'METHOD_NOT_ALLOWED' }, 405);
    }
    return jsonResponse({ ok: true, service: 'astraraiz', version: 2 });
  }

  if (pathname === '/api/rank') {
    if (request.method !== 'GET') {
      return jsonResponse({ ok: false, error: 'METHOD_NOT_ALLOWED' }, 405);
    }
    const rows = await repo.getTopRank(RANK_LIMIT);
    const entries = rows.map((r, i) => ({
      rank: i + 1,
      name: r.name,
      score: r.score,
      scoreText: r.score_text,
      planet: r.planet,
      tier: r.tier,
      updatedAt: r.updated_at,
    }));

    const meParam = url.searchParams.get('me');
    let me: (typeof entries)[number] | null = null;
    if (meParam) {
      const normalized = normalizeName(meParam);
      if (normalized) {
        const found = entries.find((e) => e.name.toLowerCase() === normalized.nameKey);
        if (found) {
          me = found;
        } else {
          const pos = await repo.getRankPosition(normalized.nameKey);
          if (pos) {
            me = {
              rank: pos.rank,
              name: pos.row.name,
              score: pos.row.score,
              scoreText: pos.row.score_text,
              planet: pos.row.planet,
              tier: pos.row.tier,
              updatedAt: pos.row.updated_at,
            };
          }
        }
      }
    }

    return jsonResponse({ ok: true, entries, me }, 200, 'public, max-age=15');
  }

  if (request.method !== 'POST') {
    return jsonResponse({ ok: false, error: 'METHOD_NOT_ALLOWED' }, 405);
  }

  if (!isOriginAllowed(request)) {
    return jsonResponse({ ok: false, error: 'FORBIDDEN_ORIGIN' }, 403);
  }

  const parsed = await readBoundedJson(request);
  if (!parsed.ok) {
    return jsonResponse({ ok: false, error: parsed.error }, parsed.status);
  }
  const body = parsed.data;

  // 1. LOGIN OR CREATE ACCOUNT
  if (pathname === '/api/login') {
    const validName = normalizeName(body.name);
    if (!validName) {
      return jsonResponse({ ok: false, error: 'INVALID_NAME' }, 400);
    }
    const pin = validatePin(body.pin);
    if (!pin) {
      return jsonResponse({ ok: false, error: 'INVALID_PIN' }, 400);
    }

    const existing = await repo.findByKey(validName.nameKey);
    if (!existing) {
      const pinSalt = generateSalt();
      const pinHash = await derivePinHash(pin, pinSalt);
      const token = await deriveSessionToken(pinHash);
      await repo.create({
        name_key: validName.nameKey,
        name: validName.name,
        pin_salt: pinSalt,
        pin_hash: pinHash,
        fails: 0,
        locked_until: 0,
        save: null,
        score: 0,
        score_text: '0',
        planet: 'gaia',
        tier: 1,
        updated_at: nowMs,
      });
      return jsonResponse({
        ok: true,
        created: true,
        name: validName.name,
        token,
        save: null,
        score: 0,
        scoreText: '0',
        updatedAt: nowMs,
      });
    }

    if (existing.locked_until > nowMs) {
      return jsonResponse({ ok: false, error: 'LOCKED' }, 429);
    }

    const attemptHash = await derivePinHash(pin, existing.pin_salt);
    const match = constantTimeBytesEqual(
      base64UrlToBytes(attemptHash),
      base64UrlToBytes(existing.pin_hash),
    );
    if (!match) {
      const nextFails = existing.fails + 1;
      const lockedUntil = nextFails >= MAX_PIN_FAILS ? nowMs + LOCKOUT_MS : 0;
      await repo.updateAuthState(existing.name_key, nextFails, lockedUntil);
      return jsonResponse(
        { ok: false, error: lockedUntil > 0 ? 'LOCKED' : 'WRONG_PIN' },
        lockedUntil > 0 ? 429 : 401,
      );
    }

    if (existing.fails > 0 || existing.locked_until > 0) {
      await repo.updateAuthState(existing.name_key, 0, 0);
    }
    const token = await deriveSessionToken(existing.pin_hash);
    return jsonResponse({
      ok: true,
      created: false,
      name: existing.name,
      token,
      save: existing.save,
      score: existing.score,
      scoreText: existing.score_text,
      planet: existing.planet,
      tier: existing.tier,
      updatedAt: existing.updated_at,
    });
  }

  // 2. SAVE PROGRESS & SCORE
  if (pathname === '/api/save') {
    const validName = normalizeName(body.name);
    if (!validName) {
      return jsonResponse({ ok: false, error: 'INVALID_NAME' }, 400);
    }
    const token = typeof body.token === 'string' ? body.token : '';
    const save = typeof body.save === 'string' ? body.save.trim() : '';
    if (!save || save.length > MAX_SAVE_CHARS) {
      return jsonResponse({ ok: false, error: 'INVALID_SAVE' }, 400);
    }

    const existing = await repo.findByKey(validName.nameKey);
    if (!existing) {
      return jsonResponse({ ok: false, error: 'UNAUTHORIZED' }, 401);
    }

    const ok = await verifyToken(token, existing.pin_hash);
    if (!ok) {
      return jsonResponse({ ok: false, error: 'UNAUTHORIZED' }, 401);
    }

    const rawScore = typeof body.score === 'number' && Number.isFinite(body.score) ? body.score : 0;
    const score = Math.max(0, Math.min(1e9, rawScore));
    const scoreText =
      typeof body.scoreText === 'string' && body.scoreText.length <= 32
        ? body.scoreText.trim()
        : '0';
    const planet =
      typeof body.planet === 'string' && body.planet.length <= 24 ? body.planet.trim() : null;
    const tier =
      typeof body.tier === 'number' && Number.isFinite(body.tier)
        ? Math.max(1, Math.min(6, Math.floor(body.tier)))
        : null;

    await repo.updateSave(existing.name_key, save, score, scoreText, planet, tier, nowMs);
    return jsonResponse({ ok: true, updatedAt: nowMs });
  }

  return jsonResponse({ ok: false, error: 'NOT_FOUND' }, 404);
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url);

    if (request.method !== 'GET' && request.method !== 'HEAD' && request.method !== 'POST') {
      return jsonResponse({ ok: false, error: 'METHOD_NOT_ALLOWED' }, 405);
    }

    if (url.pathname.startsWith('/api/')) {
      if (!env.DB) {
        return jsonResponse({ ok: false, error: 'STORAGE_UNAVAILABLE' }, 503);
      }
      return handleApiRequest(request, createD1PlayerRepo(env.DB), url);
    }

    const assetResponse = await env.ASSETS.fetch(request);
    const headers = new Headers(assetResponse.headers);
    applySecurityHeaders(headers, url.pathname, false);

    return new Response(assetResponse.body, {
      status: assetResponse.status,
      statusText: assetResponse.statusText,
      headers,
    });
  },
};

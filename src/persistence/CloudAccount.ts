import { formatDecimal, type GameState } from '../core';
import { compressSave, decompressSave } from './LocalSave';
import { deserializeGameState } from './SaveCodec';
import type { SerializedSave } from './SaveProvider';

const ACCOUNT_STORAGE_KEY = 'astraraiz_account_v1';

export interface AccountSession {
  name: string;
  token: string;
  lastSyncedAt: number | null;
}

export interface RankEntry {
  rank: number;
  name: string;
  score: number;
  scoreText: string;
  planet: string | null;
  tier: number | null;
  updatedAt: number;
}

export type AccountErrorCode =
  | 'OFFLINE'
  | 'INVALID_NAME'
  | 'INVALID_PIN'
  | 'WRONG_PIN'
  | 'LOCKED'
  | 'UNAUTHORIZED'
  | 'RATE_LIMITED'
  | 'SERVER_ERROR';

export interface LoginSuccess {
  ok: true;
  created: boolean;
  session: AccountSession;
  cloudSave: {
    save: SerializedSave;
    state: GameState;
    scoreText: string;
    score: number;
    updatedAt: number;
  } | null;
}

export interface FailureResult {
  ok: false;
  error: AccountErrorCode;
}

export interface RankResponse {
  ok: true;
  entries: RankEntry[];
  me: RankEntry | null;
}

function getStorage(): Storage | null {
  try {
    if (typeof localStorage !== 'undefined') return localStorage;
  } catch {
    return null;
  }
  return null;
}

export function loadAccountSession(): AccountSession | null {
  const ls = getStorage();
  if (!ls) return null;
  try {
    const raw = ls.getItem(ACCOUNT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AccountSession>;
    if (typeof parsed.name === 'string' && typeof parsed.token === 'string' && parsed.name && parsed.token) {
      return {
        name: parsed.name,
        token: parsed.token,
        lastSyncedAt: typeof parsed.lastSyncedAt === 'number' ? parsed.lastSyncedAt : null,
      };
    }
  } catch {
    return null;
  }
  return null;
}

export function saveAccountSession(session: AccountSession): void {
  const ls = getStorage();
  if (!ls) return;
  try {
    ls.setItem(ACCOUNT_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Ignore private mode quota errors
  }
}

export function clearAccountSession(): void {
  const ls = getStorage();
  if (!ls) return;
  try {
    ls.removeItem(ACCOUNT_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export function computeScorePayload(state: GameState): {
  score: number;
  scoreText: string;
  planet: string;
  tier: number;
} {
  const total = state.stats.totalLumenAllTime;
  let score = 0;
  if (total.gt(0)) {
    const logVal = total.log10();
    const num = typeof logVal === 'number' ? logVal : logVal.toNumber();
    score = Number.isFinite(num) && num >= 0 ? num : 0;
  }
  return {
    score,
    scoreText: formatDecimal(total, 'scientific'),
    planet: state.meta.activePlanetId,
    tier: state.run.canopyTier,
  };
}

export function getAccountErrorMessage(code: AccountErrorCode): string {
  switch (code) {
    case 'OFFLINE':
      return 'Sem conexão agora. Seu progresso continua salvo neste aparelho.';
    case 'INVALID_NAME':
      return 'Apelido deve ter de 3 a 16 letras, números, espaço, _ ou -.';
    case 'INVALID_PIN':
      return 'O PIN precisa ter de 4 a 12 caracteres.';
    case 'WRONG_PIN':
      return 'PIN incorreto para esse apelido.';
    case 'LOCKED':
      return 'Muitas tentativas erradas. Tente novamente em 15 minutos.';
    case 'UNAUTHORIZED':
      return 'Sessão inválida. Entre novamente com seu apelido e PIN.';
    case 'RATE_LIMITED':
      return 'Muitas tentativas seguidas. Aguarde um instante.';
    default:
      return 'Erro no servidor. Tente novamente em instantes.';
  }
}

function mapError(raw: unknown, status: number): AccountErrorCode {
  if (raw === 'INVALID_NAME') return 'INVALID_NAME';
  if (raw === 'INVALID_PIN') return 'INVALID_PIN';
  if (raw === 'WRONG_PIN') return 'WRONG_PIN';
  if (raw === 'LOCKED') return 'LOCKED';
  if (raw === 'UNAUTHORIZED' || status === 401) return 'UNAUTHORIZED';
  if (raw === 'RATE_LIMITED' || status === 429) return 'RATE_LIMITED';
  return 'SERVER_ERROR';
}

export async function loginAccount(name: string, pin: string): Promise<LoginSuccess | FailureResult> {
  const cleanName = name.trim();
  const cleanPin = pin.trim();
  if (cleanName.length < 3 || cleanName.length > 16) {
    return { ok: false, error: 'INVALID_NAME' };
  }
  if (cleanPin.length < 4 || cleanPin.length > 12) {
    return { ok: false, error: 'INVALID_PIN' };
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { ok: false, error: 'OFFLINE' };
  }
  try {
    const res = await fetch('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({ name: cleanName, pin: cleanPin }),
    });
    const ct = res.headers.get('content-type') ?? '';
    if (!ct.includes('application/json')) {
      return { ok: false, error: 'OFFLINE' };
    }
    const data = (await res.json()) as Record<string, unknown>;
    if (!res.ok || data.ok !== true || typeof data.token !== 'string' || typeof data.name !== 'string') {
      return { ok: false, error: mapError(data.error, res.status) };
    }

    const session: AccountSession = {
      name: data.name,
      token: data.token,
      lastSyncedAt: typeof data.updatedAt === 'number' ? data.updatedAt : null,
    };
    saveAccountSession(session);

    let cloudSave: LoginSuccess['cloudSave'] = null;
    if (typeof data.save === 'string' && data.save.length > 0) {
      const parsed = decompressSave(data.save);
      if (parsed) {
        cloudSave = {
          save: parsed,
          state: deserializeGameState(parsed),
          score: typeof data.score === 'number' ? data.score : 0,
          scoreText: typeof data.scoreText === 'string' ? data.scoreText : '0',
          updatedAt: typeof data.updatedAt === 'number' ? data.updatedAt : parsed.savedAt,
        };
      }
    }

    return {
      ok: true,
      created: data.created === true,
      session,
      cloudSave,
    };
  } catch {
    return { ok: false, error: 'OFFLINE' };
  }
}

export async function pushCloudAccountSave(
  session: AccountSession,
  state: GameState,
  options: { keepalive?: boolean } = {},
): Promise<{ ok: true; updatedAt: number } | FailureResult> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { ok: false, error: 'OFFLINE' };
  }
  const now = Date.now();
  const payload = {
    name: session.name,
    token: session.token,
    save: compressSave(state, now),
    ...computeScorePayload(state),
  };
  try {
    const res = await fetch('/api/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      keepalive: Boolean(options.keepalive),
      body: JSON.stringify(payload),
    });
    const ct = res.headers.get('content-type') ?? '';
    if (!ct.includes('application/json')) {
      return { ok: false, error: 'OFFLINE' };
    }
    const data = (await res.json()) as Record<string, unknown>;
    if (!res.ok || data.ok !== true) {
      return { ok: false, error: mapError(data.error, res.status) };
    }
    const updatedAt = typeof data.updatedAt === 'number' ? data.updatedAt : now;
    saveAccountSession({ ...session, lastSyncedAt: updatedAt });
    return { ok: true, updatedAt };
  } catch {
    return { ok: false, error: 'OFFLINE' };
  }
}

export async function fetchGlobalRank(playerName?: string): Promise<RankResponse | FailureResult> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { ok: false, error: 'OFFLINE' };
  }
  try {
    const qs = playerName ? `?me=${encodeURIComponent(playerName)}` : '';
    const res = await fetch(`/api/rank${qs}`, {
      method: 'GET',
      credentials: 'same-origin',
    });
    const ct = res.headers.get('content-type') ?? '';
    if (!ct.includes('application/json')) {
      return { ok: false, error: 'OFFLINE' };
    }
    const data = (await res.json()) as Record<string, unknown>;
    if (!res.ok || data.ok !== true || !Array.isArray(data.entries)) {
      return { ok: false, error: mapError(data.error, res.status) };
    }
    return {
      ok: true,
      entries: data.entries as RankEntry[],
      me: (data.me as RankEntry | null) ?? null,
    };
  } catch {
    return { ok: false, error: 'OFFLINE' };
  }
}

import LZString from 'lz-string';
import type { GameState } from '../core';
import { migrateSerializedSave } from './migrations';
import { deserializeGameState, serializeGameState } from './SaveCodec';
import type { SerializedSave } from './SaveProvider';

export const LOCAL_SAVE_KEY = 'astraraiz_save_v2';
const LEGACY_FALLBACK_KEY = 'astraraiz_save_fallback';
const LEGACY_DB_NAME = 'astraraiz_db';
const LEGACY_STORE_NAME = 'saves';
const LEGACY_SLOT_PRIMARY = 'save_primary';
const LEGACY_SLOT_BACKUP = 'save_backup';
const LEGACY_SLOT_META = 'save_meta';
const MAX_DECOMPRESS_CHARS = 200_000;

function getStorage(): Storage | null {
  try {
    if (typeof localStorage !== 'undefined') {
      return localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function safeJsonParse(raw: string): unknown {
  return JSON.parse(raw, (key, value) => {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
      return undefined;
    }
    return value;
  });
}

export function compressSave(state: GameState, savedAt = Date.now()): string {
  const serialized = serializeGameState(state, savedAt);
  return LZString.compressToEncodedURIComponent(JSON.stringify(serialized));
}

export function decompressSave(raw: string): SerializedSave | null {
  const cleaned = raw.trim();
  if (!cleaned || cleaned.length > MAX_DECOMPRESS_CHARS) {
    return null;
  }
  try {
    let json: string | null = null;
    if (cleaned.startsWith('ASTRA1:')) {
      // Legacy ASTRA1:<crc8>:<compressed>
      const body = cleaned.slice(7);
      const colonIdx = body.indexOf(':');
      if (colonIdx !== 8) return null;
      json = LZString.decompressFromEncodedURIComponent(body.slice(9));
    } else if (cleaned.startsWith('{')) {
      json = cleaned;
    } else {
      json = LZString.decompressFromEncodedURIComponent(cleaned);
    }
    if (!json || json.length > MAX_DECOMPRESS_CHARS) {
      return null;
    }
    const parsed = safeJsonParse(json);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return null;
    }
    const save = parsed as SerializedSave;
    if (typeof save.savedAt !== 'number' || !Number.isFinite(save.savedAt)) {
      return null;
    }
    return migrateSerializedSave(save);
  } catch {
    return null;
  }
}

export function saveLocal(state: GameState, savedAt = Date.now()): boolean {
  const ls = getStorage();
  if (!ls) return false;
  try {
    ls.setItem(LOCAL_SAVE_KEY, compressSave(state, savedAt));
    return true;
  } catch {
    return false;
  }
}

export function saveLocalRaw(compressed: string): boolean {
  const ls = getStorage();
  if (!ls) return false;
  try {
    ls.setItem(LOCAL_SAVE_KEY, compressed);
    return true;
  } catch {
    return false;
  }
}

export function loadLocal(): SerializedSave | null {
  const ls = getStorage();
  if (!ls) return null;
  try {
    const raw = ls.getItem(LOCAL_SAVE_KEY);
    if (raw) {
      const parsed = decompressSave(raw);
      if (parsed) return parsed;
    }
    // Check legacy sync fallback if v2 key doesn't exist yet
    const legacyRaw = ls.getItem(LEGACY_FALLBACK_KEY);
    if (legacyRaw) {
      const migrated = decompressSave(legacyRaw);
      if (migrated) {
        const state = deserializeGameState(migrated);
        saveLocal(state, migrated.savedAt);
        ls.removeItem(LEGACY_FALLBACK_KEY);
        return migrated;
      }
    }
  } catch {
    return null;
  }
  return null;
}

export function clearLocalSave(): void {
  const ls = getStorage();
  if (!ls) return;
  try {
    ls.removeItem(LOCAL_SAVE_KEY);
    ls.removeItem(LEGACY_FALLBACK_KEY);
  } catch {
    // Ignore storage errors
  }
}

/**
 * One-time migration from legacy IndexedDB (`astraraiz_db`) to `localStorage`.
 * Reads the newest valid slot if present, deletes the legacy database afterwards.
 */
export async function migrateLegacyIndexedDb(): Promise<SerializedSave | null> {
  if (typeof indexedDB === 'undefined') {
    return null;
  }
  // If we already have a v2 save in localStorage, we can skip opening IDB if we already checked
  const ls = getStorage();
  const migratedFlag = 'astraraiz_idb_migrated_v1';
  try {
    if (ls?.getItem(migratedFlag) === '1') {
      return null;
    }
  } catch {
    // Ignore
  }

  const best = await new Promise<SerializedSave | null>((resolve) => {
    let settled = false;
    const finish = (val: SerializedSave | null) => {
      if (!settled) {
        settled = true;
        resolve(val);
      }
    };

    try {
      const req = indexedDB.open(LEGACY_DB_NAME);
      req.onerror = () => finish(null);
      req.onupgradeneeded = () => {
        // DB didn't exist before — abort creation and clean up
        try {
          req.transaction?.abort();
        } catch {
          // Ignore
        }
        finish(null);
      };
      req.onsuccess = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(LEGACY_STORE_NAME)) {
          db.close();
          finish(null);
          return;
        }
        try {
          const tx = db.transaction(LEGACY_STORE_NAME, 'readonly');
          const store = tx.objectStore(LEGACY_STORE_NAME);
          const metaReq = store.get(LEGACY_SLOT_META);
          const pReq = store.get(LEGACY_SLOT_PRIMARY);
          const bReq = store.get(LEGACY_SLOT_BACKUP);

          tx.oncomplete = () => {
            db.close();
            const meta = metaReq.result as { activeSlot?: string } | undefined;
            const first = meta?.activeSlot === LEGACY_SLOT_BACKUP ? bReq.result : pReq.result;
            const second = meta?.activeSlot === LEGACY_SLOT_BACKUP ? pReq.result : bReq.result;
            const pick = (candidate: unknown): SerializedSave | null => {
              if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {
                return null;
              }
              const s = candidate as SerializedSave;
              if (typeof s.savedAt !== 'number' || !Number.isFinite(s.savedAt)) {
                return null;
              }
              return migrateSerializedSave(s);
            };
            const firstValid = pick(first);
            const secondValid = pick(second);
            if (firstValid && secondValid) {
              finish(secondValid.savedAt > firstValid.savedAt ? secondValid : firstValid);
            } else {
              finish(firstValid ?? secondValid ?? null);
            }
          };
          tx.onerror = () => {
            db.close();
            finish(null);
          };
        } catch {
          db.close();
          finish(null);
        }
      };
    } catch {
      finish(null);
    }
  });

  if (best) {
    const existing = loadLocal();
    if (!existing || best.savedAt > existing.savedAt) {
      saveLocal(deserializeGameState(best), best.savedAt);
    }
  }

  try {
    indexedDB.deleteDatabase(LEGACY_DB_NAME);
  } catch {
    // Ignore
  }
  try {
    ls?.setItem(migratedFlag, '1');
  } catch {
    // Ignore
  }

  return best;
}

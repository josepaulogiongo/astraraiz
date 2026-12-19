import type { GameState } from '../core';
import {
  decodeSaveCode,
  encodeSerializedSave,
  serializeGameState,
  verifySaveChecksum,
} from './SaveCodec';
import type { SaveProvider, SerializedSave } from './SaveProvider';

const DB_NAME = 'astraraiz_db';
const DB_VERSION = 1;
const STORE_NAME = 'saves';

export const SLOT_PRIMARY = 'save_primary';
export const SLOT_BACKUP = 'save_backup';
export const SLOT_META = 'save_meta';
export const LOCAL_STORAGE_FALLBACK_KEY = 'astraraiz_save_fallback';

type SlotName = typeof SLOT_PRIMARY | typeof SLOT_BACKUP;

interface SaveMetaRecord {
  activeSlot: SlotName;
  updatedAt: number;
}

export interface KeyValueSaveStorage {
  get<T = unknown>(key: string): Promise<T | null>;
  set(key: string, value: unknown): Promise<void>;
  delete(key: string): Promise<void>;
}

export function createMemorySaveStorage(): KeyValueSaveStorage & {
  dump: () => Map<string, unknown>;
} {
  const map = new Map<string, unknown>();
  return {
    async get<T = unknown>(key: string): Promise<T | null> {
      return map.has(key) ? (map.get(key) as T) : null;
    },
    async set(key: string, value: unknown): Promise<void> {
      map.set(key, value);
    },
    async delete(key: string): Promise<void> {
      map.delete(key);
    },
    dump() {
      return map;
    },
  };
}

class BrowserIndexedDbStorage implements KeyValueSaveStorage {
  private dbPromise: Promise<IDBDatabase> | null = null;

  private open(): Promise<IDBDatabase> {
    if (this.dbPromise) {
      return this.dbPromise;
    }
    this.dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('IndexedDB unavailable'));
        return;
      }
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
    });
    return this.dbPromise;
  }

  async get<T = unknown>(key: string): Promise<T | null> {
    const db = await this.open();
    return new Promise<T | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(key);
      req.onsuccess = () => resolve((req.result as T | undefined) ?? null);
      req.onerror = () => reject(req.error ?? new Error('IndexedDB get failed'));
    });
  }

  async set(key: string, value: unknown): Promise<void> {
    const db = await this.open();
    return new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(value, key);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error ?? new Error('IndexedDB set failed'));
    });
  }

  async delete(key: string): Promise<void> {
    const db = await this.open();
    return new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.delete(key);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error ?? new Error('IndexedDB delete failed'));
    });
  }
}

export interface SyncFallbackStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function getBrowserLocalStorage(): SyncFallbackStorage | null {
  try {
    if (typeof localStorage !== 'undefined') {
      return localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function isValidSaveRecord(candidate: unknown): candidate is SerializedSave {
  if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {
    return false;
  }
  const save = candidate as SerializedSave;
  return (
    typeof save.savedAt === 'number' &&
    Number.isFinite(save.savedAt) &&
    verifySaveChecksum(save)
  );
}

export class IndexedDbSaveProvider implements SaveProvider {
  readonly id = 'indexeddb';
  private readonly storage: KeyValueSaveStorage;
  private readonly fallback: SyncFallbackStorage | null;

  constructor(
    storage?: KeyValueSaveStorage,
    fallback?: SyncFallbackStorage | null,
  ) {
    this.storage = storage ?? new BrowserIndexedDbStorage();
    this.fallback = fallback === undefined ? getBrowserLocalStorage() : fallback;
  }

  async load(): Promise<SerializedSave | null> {
    let bestIdb: SerializedSave | null = null;

    try {
      const meta = await this.storage.get<SaveMetaRecord>(SLOT_META);
      const firstSlot: SlotName =
        meta?.activeSlot === SLOT_BACKUP ? SLOT_BACKUP : SLOT_PRIMARY;
      const secondSlot: SlotName =
        firstSlot === SLOT_PRIMARY ? SLOT_BACKUP : SLOT_PRIMARY;

      const primaryCandidate = await this.storage.get<unknown>(firstSlot);
      if (isValidSaveRecord(primaryCandidate)) {
        bestIdb = primaryCandidate;
      } else {
        const backupCandidate = await this.storage.get<unknown>(secondSlot);
        if (isValidSaveRecord(backupCandidate)) {
          bestIdb = backupCandidate;
        }
      }
    } catch {
      // IndexedDB unavailable or errored: fall back to synchronous mirror.
    }

    let bestFallback: SerializedSave | null = null;
    if (this.fallback) {
      try {
        const raw = this.fallback.getItem(LOCAL_STORAGE_FALLBACK_KEY);
        if (raw) {
          const decoded = decodeSaveCode(raw);
          if (decoded.ok) {
            bestFallback = decoded.save;
          }
        }
      } catch {
        // Ignore storage read errors.
      }
    }

    if (bestIdb && bestFallback) {
      return bestFallback.savedAt > bestIdb.savedAt ? bestFallback : bestIdb;
    }
    return bestIdb ?? bestFallback ?? null;
  }

  async save(data: SerializedSave): Promise<void> {
    const encodedFallback = encodeSerializedSave(data);

    // 1. Update synchronous mirror first for crash/pagehide safety.
    if (this.fallback) {
      try {
        this.fallback.setItem(LOCAL_STORAGE_FALLBACK_KEY, encodedFallback);
      } catch {
        // Quota exceeded or disabled: continue with IndexedDB.
      }
    }

    // 2. Write to the INACTIVE slot first, then atomically flip activeSlot metadata.
    const meta = await this.storage.get<SaveMetaRecord>(SLOT_META).catch(() => null);
    const currentSlot: SlotName =
      meta?.activeSlot === SLOT_BACKUP ? SLOT_BACKUP : SLOT_PRIMARY;
    const targetSlot: SlotName =
      currentSlot === SLOT_PRIMARY ? SLOT_BACKUP : SLOT_PRIMARY;

    await this.storage.set(targetSlot, data);
    await this.storage.set(SLOT_META, {
      activeSlot: targetSlot,
      updatedAt: data.savedAt,
    } satisfies SaveMetaRecord);
  }

  async clear(): Promise<void> {
    if (this.fallback) {
      try {
        this.fallback.removeItem(LOCAL_STORAGE_FALLBACK_KEY);
      } catch {
        // Ignore
      }
    }
    try {
      await Promise.all([
        this.storage.delete(SLOT_PRIMARY),
        this.storage.delete(SLOT_BACKUP),
        this.storage.delete(SLOT_META),
      ]);
    } catch {
      // Ignore unavailable IndexedDB.
    }
  }
}

export function saveSyncFallback(state: GameState, savedAt = Date.now()): void {
  const ls = getBrowserLocalStorage();
  if (!ls) {
    return;
  }
  try {
    const serialized = serializeGameState(state, savedAt);
    ls.setItem(LOCAL_STORAGE_FALLBACK_KEY, encodeSerializedSave(serialized));
  } catch {
    // Ignore quota or privacy mode restrictions.
  }
}

export const defaultSaveProvider = new IndexedDbSaveProvider();

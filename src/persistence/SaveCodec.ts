import LZString from 'lz-string';
import {
  createEmptyPlanetRecords,
  Decimal,
  safeDecimal,
  TOTAL_ROOT_NODES_COUNT,
  type BuffTarget,
  type GameState,
  type PlanetId,
} from '../core';
import { migrateSerializedSave } from './migrations';
import { SAVE_SCHEMA_VERSION, type SerializedPlanetRecord, type SerializedSave } from './SaveProvider';

export const SAVE_CODE_PREFIX = 'ASTRA1:';

// Standard IEEE 802.3 CRC32 table (pure deterministic, works in Node & browser).
const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let j = 0; j < 8; j += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

export function computeCrc32Hex(input: string): string {
  let crc = 0xffffffff;
  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i);
    crc = CRC32_TABLE[(crc ^ code) & 0xff]! ^ (crc >>> 8);
  }
  return ((crc ^ 0xffffffff) >>> 0).toString(16).padStart(8, '0');
}

function computeInternalChecksum(save: SerializedSave): string {
  const payload: SerializedSave = { ...save, checksum: '' };
  return computeCrc32Hex(JSON.stringify(payload));
}

export function verifySaveChecksum(save: SerializedSave): boolean {
  if (!save || typeof save.checksum !== 'string' || save.checksum.length !== 8) {
    return false;
  }
  const expected = computeInternalChecksum(save);
  return expected === save.checksum;
}

export function serializeGameState(
  state: GameState,
  savedAt = Date.now(),
): SerializedSave {
  const roots: Record<number, { unlocked: boolean; level: number }> = {};
  for (let i = 1; i <= TOTAL_ROOT_NODES_COUNT; i += 1) {
    const node = state.run.roots[i];
    roots[i] = {
      unlocked: i === 1 ? true : Boolean(node?.unlocked),
      level: node ? Math.max(i === 1 ? 1 : 0, Math.floor(node.level)) : i === 1 ? 1 : 0,
    };
  }

  const unsigned: SerializedSave = {
    schemaVersion: SAVE_SCHEMA_VERSION,
    savedAt,
    checksum: '',
    settings: { ...state.settings },
    stats: {
      startedAt: state.stats.startedAt,
      totalPlayTimeSec: state.stats.totalPlayTimeSec,
      totalLumenAllTime: safeDecimal(state.stats.totalLumenAllTime).toString(),
      totalPollinations: state.stats.totalPollinations,
      eventsCaught: state.stats.eventsCaught,
      symphoniesTriggered: state.stats.symphoniesTriggered,
      completedAt: state.stats.completedAt,
      highestRootUnlocked: state.stats.highestRootUnlocked,
      highestCanopyTier: state.stats.highestCanopyTier,
      maxHarmonicStreakSec: state.stats.maxHarmonicStreakSec,
      totalBarriersBroken: state.stats.totalBarriersBroken,
      totalManualPulses: state.stats.totalManualPulses,
      sporesCaught: state.stats.sporesCaught,
      cometsCaught: state.stats.cometsCaught,
      resonanceNodesCaught: state.stats.resonanceNodesCaught,
      peakSapRate: safeDecimal(state.stats.peakSapRate).toString(),
      totalStellarSeeds: state.stats.totalStellarSeeds,
      guardianActivations: { ...state.stats.guardianActivations },
    },
    meta: {
      activePlanetId: state.meta.activePlanetId,
      completedPlanets: [...state.meta.completedPlanets],
      coreFragments: state.meta.coreFragments,
      cosmicEssence: safeDecimal(state.meta.cosmicEssence).toString(),
      cosmicUpgrades: { ...state.meta.cosmicUpgrades },
      planetRecords: Object.fromEntries(
        (['gaia', 'cristalia', 'ignis', 'vespera', 'eter'] as PlanetId[]).map((pid) => {
          const rec = state.meta.planetRecords[pid];
          return [
            pid,
            {
              completed: Boolean(rec?.completed),
              completions: rec?.completions ?? 0,
              bestLumenPerSec: safeDecimal(rec?.bestLumenPerSec ?? 0).toString(),
              bestCompletionSec: rec?.bestCompletionSec ?? null,
              pollenEarned: safeDecimal(rec?.pollenEarned ?? 0).toString(),
            } satisfies SerializedPlanetRecord,
          ];
        }),
      ),
      stellarBridgeCharge: state.meta.stellarBridgeCharge,
      pollen: safeDecimal(state.meta.pollen).toString(),
      pollenLifetime: safeDecimal(state.meta.pollenLifetime).toString(),
      mutations: { ...state.meta.mutations },
      guardians: Object.fromEntries(
        Object.entries(state.meta.guardians).map(([k, v]) => [k, { ...v }]),
      ),
      assignedGuardians: {
        roots: { ...state.meta.assignedGuardians.roots },
        trunk: [...state.meta.assignedGuardians.trunk],
        canopy: [...state.meta.assignedGuardians.canopy],
      },
      achievements: [...state.meta.achievements],
      journalUnlocked: [...state.meta.journalUnlocked],
      everBrokenSoilBarriers: [...state.meta.everBrokenSoilBarriers],
      everBrokenSkyBarriers: [...state.meta.everBrokenSkyBarriers],
      autoBuyerMode: state.meta.autoBuyerMode,
      autoBreakBarriersEnabled: state.meta.autoBreakBarriersEnabled,
      autoPollinateEnabled: state.meta.autoPollinateEnabled,
      autoPollinateMultiplier: state.meta.autoPollinateMultiplier,
      activeChallenge: state.meta.activeChallenge,
      completedChallenges: [...state.meta.completedChallenges],
      endlessModeUnlocked: state.meta.endlessModeUnlocked,
      transcendenceCycle: state.meta.transcendenceCycle,
    },
    run: {
      lumen: safeDecimal(state.run.lumen).toString(),
      lumenRunTotal: safeDecimal(state.run.lumenRunTotal).toString(),
      rawSapBuffer: safeDecimal(state.run.rawSapBuffer).toString(),
      canopySapBuffer: safeDecimal(state.run.canopySapBuffer).toString(),
      starDew: safeDecimal(state.run.starDew).toString(),
      roots,
      trunkLevel: state.run.trunkLevel,
      canopyLevel: state.run.canopyLevel,
      canopyTier: state.run.canopyTier,
      brokenSoilBarriers: [...state.run.brokenSoilBarriers],
      brokenSkyBarriers: [...state.run.brokenSkyBarriers],
      activeBuffs: state.run.activeBuffs.map((b) => ({
        id: b.id,
        source: b.source,
        target: b.target,
        multiplier: b.multiplier,
        endsAt: b.endsAt,
      })),
      harmonicResonanceStreakSec: state.run.harmonicResonanceStreakSec,
      recentGuardianActivations: state.run.recentGuardianActivations.map((r) => ({ ...r })),
      activeEvent: null,
      nextEventSpawnAt: state.run.nextEventSpawnAt,
      autoBuyerAccumulatorSec: state.run.autoBuyerAccumulatorSec,
      runPlayTimeSec: state.run.runPlayTimeSec,
      usedActiveGuardianInRun: state.run.usedActiveGuardianInRun,
    },
  };

  return {
    ...unsigned,
    checksum: computeInternalChecksum(unsigned),
  };
}

function parseDec(str: string): Decimal {
  try {
    return safeDecimal(new Decimal(str));
  } catch {
    return safeDecimal(0);
  }
}

export function deserializeGameState(raw: SerializedSave): GameState {
  const safe = migrateSerializedSave(raw);
  const roots: GameState['run']['roots'] = {};
  for (let i = 1; i <= TOTAL_ROOT_NODES_COUNT; i += 1) {
    const entry = safe.run.roots[i];
    roots[i] = {
      id: i,
      unlocked: i === 1 ? true : Boolean(entry?.unlocked),
      level: entry ? entry.level : i === 1 ? 1 : 0,
    };
  }

  return {
    lastTickAt: safe.savedAt,
    settings: { ...safe.settings },
    stats: {
      startedAt: safe.stats.startedAt,
      totalPlayTimeSec: safe.stats.totalPlayTimeSec,
      totalLumenAllTime: parseDec(safe.stats.totalLumenAllTime),
      totalPollinations: safe.stats.totalPollinations,
      eventsCaught: safe.stats.eventsCaught,
      symphoniesTriggered: safe.stats.symphoniesTriggered,
      completedAt: safe.stats.completedAt,
      highestRootUnlocked: safe.stats.highestRootUnlocked,
      highestCanopyTier: safe.stats.highestCanopyTier,
      maxHarmonicStreakSec: safe.stats.maxHarmonicStreakSec,
      totalBarriersBroken: safe.stats.totalBarriersBroken,
      totalManualPulses: safe.stats.totalManualPulses,
      sporesCaught: safe.stats.sporesCaught,
      cometsCaught: safe.stats.cometsCaught,
      resonanceNodesCaught: safe.stats.resonanceNodesCaught,
      peakSapRate: parseDec(safe.stats.peakSapRate ?? '0'),
      totalStellarSeeds: safe.stats.totalStellarSeeds ?? 0,
      guardianActivations: { ...(safe.stats.guardianActivations ?? {}) },
    },
    meta: {
      activePlanetId: safe.meta.activePlanetId,
      completedPlanets: [...safe.meta.completedPlanets],
      coreFragments: safe.meta.coreFragments,
      cosmicEssence: parseDec(safe.meta.cosmicEssence),
      cosmicUpgrades: { ...(safe.meta.cosmicUpgrades ?? {}) },
      planetRecords: (() => {
        const records = createEmptyPlanetRecords();
        const src = safe.meta.planetRecords ?? {};
        for (const pid of ['gaia', 'cristalia', 'ignis', 'vespera', 'eter'] as PlanetId[]) {
          const entry = src[pid];
          if (entry) {
            records[pid] = {
              completed: Boolean(entry.completed),
              completions: entry.completions,
              bestLumenPerSec: parseDec(entry.bestLumenPerSec),
              bestCompletionSec: entry.bestCompletionSec,
              pollenEarned: parseDec(entry.pollenEarned),
            };
          }
        }
        return records;
      })(),
      stellarBridgeCharge: safe.meta.stellarBridgeCharge ?? 0,
      pollen: parseDec(safe.meta.pollen),
      pollenLifetime: parseDec(safe.meta.pollenLifetime),
      mutations: { ...safe.meta.mutations },
      guardians: Object.fromEntries(
        Object.entries(safe.meta.guardians).map(([k, v]) => [k, { ...v }]),
      ),
      assignedGuardians: {
        roots: { ...safe.meta.assignedGuardians.roots },
        trunk: [...safe.meta.assignedGuardians.trunk],
        canopy: [...safe.meta.assignedGuardians.canopy],
      },
      achievements: [...safe.meta.achievements],
      journalUnlocked: [...safe.meta.journalUnlocked],
      everBrokenSoilBarriers: [...safe.meta.everBrokenSoilBarriers],
      everBrokenSkyBarriers: [...safe.meta.everBrokenSkyBarriers],
      autoBuyerMode: safe.meta.autoBuyerMode,
      autoBreakBarriersEnabled: safe.meta.autoBreakBarriersEnabled,
      autoPollinateEnabled: safe.meta.autoPollinateEnabled ?? false,
      autoPollinateMultiplier: safe.meta.autoPollinateMultiplier ?? 2,
      activeChallenge: safe.meta.activeChallenge ?? 'none',
      completedChallenges: [...(safe.meta.completedChallenges ?? [])],
      endlessModeUnlocked: safe.meta.endlessModeUnlocked,
      transcendenceCycle: safe.meta.transcendenceCycle,
    },
    run: {
      lumen: parseDec(safe.run.lumen),
      lumenRunTotal: parseDec(safe.run.lumenRunTotal),
      rawSapBuffer: parseDec(safe.run.rawSapBuffer),
      canopySapBuffer: parseDec(safe.run.canopySapBuffer),
      starDew: parseDec(safe.run.starDew),
      roots,
      trunkLevel: safe.run.trunkLevel,
      canopyLevel: safe.run.canopyLevel,
      canopyTier: safe.run.canopyTier,
      brokenSoilBarriers: [...safe.run.brokenSoilBarriers],
      brokenSkyBarriers: [...safe.run.brokenSkyBarriers],
      activeBuffs: safe.run.activeBuffs.map((b) => ({
        id: b.id,
        source: b.source,
        target: (b.target ?? 'global') as BuffTarget,
        multiplier: b.multiplier,
        endsAt: b.endsAt,
      })),
      harmonicResonanceStreakSec: safe.run.harmonicResonanceStreakSec,
      recentGuardianActivations: safe.run.recentGuardianActivations.map((r) => ({ ...r })),
      activeEvent: null,
      nextEventSpawnAt: safe.run.nextEventSpawnAt,
      autoBuyerAccumulatorSec: safe.run.autoBuyerAccumulatorSec,
      runPlayTimeSec: safe.run.runPlayTimeSec ?? 0,
      usedActiveGuardianInRun: safe.run.usedActiveGuardianInRun ?? false,
    },
  };
}

export type DecodeSaveError =
  | 'EMPTY_INPUT'
  | 'INVALID_PREFIX'
  | 'CHECKSUM_MISMATCH'
  | 'DECOMPRESS_FAILED'
  | 'INVALID_JSON';

export type DecodeSaveResult =
  | { ok: true; save: SerializedSave; state: GameState }
  | { ok: false; error: DecodeSaveError };

export function encodeSerializedSave(save: SerializedSave): string {
  const signed: SerializedSave = verifySaveChecksum(save)
    ? save
    : { ...save, checksum: computeInternalChecksum(save) };
  const compressed = LZString.compressToEncodedURIComponent(JSON.stringify(signed));
  const outerCrc = computeCrc32Hex(compressed);
  return `${SAVE_CODE_PREFIX}${outerCrc}:${compressed}`;
}

export function encodeSaveCode(state: GameState, savedAt = Date.now()): string {
  const save = serializeGameState(state, savedAt);
  return encodeSerializedSave(save);
}

const MAX_IMPORT_CHARS = 200_000;

function safeJsonParse(raw: string): unknown {
  return JSON.parse(raw, (key, value) => {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
      return undefined;
    }
    return value;
  });
}

export function importSaveJson(rawJson: string): DecodeSaveResult {
  const trimmed = rawJson.trim();
  if (!trimmed) {
    return { ok: false, error: 'EMPTY_INPUT' };
  }
  if (trimmed.length > MAX_IMPORT_CHARS) {
    return { ok: false, error: 'INVALID_JSON' };
  }
  let parsed: unknown;
  try {
    parsed = safeJsonParse(trimmed);
  } catch {
    return { ok: false, error: 'INVALID_JSON' };
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'INVALID_JSON' };
  }
  const candidate = parsed as SerializedSave;
  // If checksum is present, verify integrity strictly; legacy saves without checksum migrate safely.
  if (typeof candidate.checksum === 'string' && candidate.checksum.length > 0) {
    if (!verifySaveChecksum(candidate)) {
      return { ok: false, error: 'CHECKSUM_MISMATCH' };
    }
  }
  const migrated = migrateSerializedSave(candidate);
  const signed: SerializedSave = {
    ...migrated,
    checksum: computeInternalChecksum(migrated),
  };
  return {
    ok: true,
    save: signed,
    state: deserializeGameState(signed),
  };
}

export function decodeSaveCode(rawInput: string): DecodeSaveResult {
  const cleaned = rawInput.replace(/\s+/g, '');
  if (!cleaned) {
    return { ok: false, error: 'EMPTY_INPUT' };
  }

  // Allow pasting raw JSON directly as well for user convenience.
  if (cleaned.startsWith('{')) {
    return importSaveJson(rawInput);
  }

  if (!cleaned.startsWith(SAVE_CODE_PREFIX)) {
    return { ok: false, error: 'INVALID_PREFIX' };
  }

  const body = cleaned.slice(SAVE_CODE_PREFIX.length);
  const colonIdx = body.indexOf(':');
  if (colonIdx !== 8) {
    return { ok: false, error: 'INVALID_PREFIX' };
  }

  const outerCrc = body.slice(0, 8);
  const compressed = body.slice(9);
  if (!compressed) {
    return { ok: false, error: 'DECOMPRESS_FAILED' };
  }

  if (computeCrc32Hex(compressed) !== outerCrc) {
    return { ok: false, error: 'CHECKSUM_MISMATCH' };
  }

  const json = LZString.decompressFromEncodedURIComponent(compressed);
  if (!json) {
    return { ok: false, error: 'DECOMPRESS_FAILED' };
  }

  return importSaveJson(json);
}

export function exportSaveJson(state: GameState, savedAt = Date.now()): string {
  const save = serializeGameState(state, savedAt);
  return JSON.stringify(save, null, 2);
}

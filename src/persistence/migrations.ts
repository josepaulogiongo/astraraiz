import {
  createInitialGameState,
  Decimal,
  safeDecimal,
  TOTAL_ROOT_NODES_COUNT,
  type AutoBuyerMode,
  type BuffTarget,
  type EndlessChallengeId,
  type GuardianActivationRecord,
  type NotationMode,
  type PlanetId,
  type Sector,
} from '../core';
import { SAVE_SCHEMA_VERSION, type SerializedPlanetRecord, type SerializedSave } from './SaveProvider';

const VALID_PLANETS = new Set<PlanetId>(['gaia', 'cristalia', 'ignis', 'vespera', 'eter']);
const VALID_CHALLENGES = new Set<EndlessChallengeId>([
  'none',
  'speedrun_planet',
  'no_active_guardians',
  'strict_harmony',
]);
const VALID_NOTATIONS = new Set<NotationMode>(['short', 'scientific', 'engineering']);
const VALID_AUTO_BUYER = new Set<AutoBuyerMode>(['off', 'bottleneck', 'cheapest']);
const VALID_SECTORS = new Set<Sector>(['roots', 'trunk', 'canopy']);
const VALID_BUFF_TARGETS = new Set<BuffTarget>([
  'roots',
  'trunk',
  'canopy',
  'lumen',
  'global',
  'barrier_discount',
  'root_cost_discount',
  'trunk_cost_discount',
  'canopy_cost_discount',
  'trunk_vortex',
  'crit_override',
  'symphony',
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function asFiniteNumber(value: unknown, fallback: number, min?: number, max?: number): number {
  const num = typeof value === 'number' && Number.isFinite(value) ? value : fallback;
  let result = num;
  if (min !== undefined && result < min) result = min;
  if (max !== undefined && result > max) result = max;
  return result;
}

function asInt(value: unknown, fallback: number, min?: number, max?: number): number {
  return Math.floor(asFiniteNumber(value, fallback, min, max));
}

function asBool(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function asDecimalString(value: unknown, fallback = '0'): string {
  if (typeof value === 'string' && value.trim().length > 0) {
    try {
      const parsed = safeDecimal(new Decimal(value));
      return parsed.toString();
    } catch {
      return fallback;
    }
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return safeDecimal(new Decimal(value)).toString();
  }
  return fallback;
}

function asStringArray(value: unknown, fallback: string[] = []): string[] {
  if (!Array.isArray(value)) {
    return [...fallback];
  }
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of value) {
    if (typeof item === 'string' && item.length > 0 && !seen.has(item)) {
      seen.add(item);
      out.push(item);
    }
  }
  return out;
}

function asNumberArray(value: unknown, min = 1, max = 100): number[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const seen = new Set<number>();
  const out: number[] = [];
  for (const item of value) {
    if (typeof item === 'number' && Number.isFinite(item)) {
      const n = Math.floor(item);
      if (n >= min && n <= max && !seen.has(n)) {
        seen.add(n);
        out.push(n);
      }
    }
  }
  return out.sort((a, b) => a - b);
}

export function createDefaultSerializedSave(nowMs = 0): SerializedSave {
  const initial = createInitialGameState(nowMs);
  const roots: Record<number, { unlocked: boolean; level: number }> = {};
  for (let i = 1; i <= TOTAL_ROOT_NODES_COUNT; i += 1) {
    const node = initial.run.roots[i]!;
    roots[i] = { unlocked: node.unlocked, level: node.level };
  }

  return {
    schemaVersion: SAVE_SCHEMA_VERSION,
    savedAt: nowMs,
    checksum: '',
    settings: { ...initial.settings },
    stats: {
      startedAt: initial.stats.startedAt,
      totalPlayTimeSec: initial.stats.totalPlayTimeSec,
      totalLumenAllTime: initial.stats.totalLumenAllTime.toString(),
      totalPollinations: initial.stats.totalPollinations,
      eventsCaught: initial.stats.eventsCaught,
      symphoniesTriggered: initial.stats.symphoniesTriggered,
      completedAt: initial.stats.completedAt,
      highestRootUnlocked: initial.stats.highestRootUnlocked,
      highestCanopyTier: initial.stats.highestCanopyTier,
      maxHarmonicStreakSec: initial.stats.maxHarmonicStreakSec,
      totalBarriersBroken: initial.stats.totalBarriersBroken,
      totalManualPulses: initial.stats.totalManualPulses,
      sporesCaught: initial.stats.sporesCaught,
      cometsCaught: initial.stats.cometsCaught,
      resonanceNodesCaught: initial.stats.resonanceNodesCaught,
      peakSapRate: '0',
      totalStellarSeeds: 0,
      guardianActivations: {},
    },
    meta: {
      activePlanetId: initial.meta.activePlanetId,
      completedPlanets: [...initial.meta.completedPlanets],
      coreFragments: initial.meta.coreFragments,
      cosmicEssence: initial.meta.cosmicEssence.toString(),
      cosmicUpgrades: {},
      planetRecords: Object.fromEntries(
        (['gaia', 'cristalia', 'ignis', 'vespera', 'eter'] as PlanetId[]).map((pid) => [
          pid,
          {
            completed: false,
            completions: 0,
            bestLumenPerSec: '0',
            bestCompletionSec: null,
            pollenEarned: '0',
          } satisfies SerializedPlanetRecord,
        ]),
      ),
      stellarBridgeCharge: 0,
      pollen: initial.meta.pollen.toString(),
      pollenLifetime: initial.meta.pollenLifetime.toString(),
      mutations: {},
      guardians: {},
      assignedGuardians: {
        roots: { 1: null, 2: null, 3: null, 4: null, 5: null, 6: null },
        trunk: [null],
        canopy: [null],
      },
      achievements: [],
      journalUnlocked: [...initial.meta.journalUnlocked],
      everBrokenSoilBarriers: [],
      everBrokenSkyBarriers: [],
      autoBuyerMode: 'off',
      autoBreakBarriersEnabled: true,
      autoPollinateEnabled: false,
      autoPollinateMultiplier: 2,
      activeChallenge: 'none',
      completedChallenges: [],
      endlessModeUnlocked: false,
      transcendenceCycle: 0,
    },
    run: {
      lumen: initial.run.lumen.toString(),
      lumenRunTotal: initial.run.lumenRunTotal.toString(),
      rawSapBuffer: initial.run.rawSapBuffer.toString(),
      canopySapBuffer: initial.run.canopySapBuffer.toString(),
      starDew: initial.run.starDew.toString(),
      roots,
      trunkLevel: initial.run.trunkLevel,
      canopyLevel: initial.run.canopyLevel,
      canopyTier: initial.run.canopyTier,
      brokenSoilBarriers: [],
      brokenSkyBarriers: [],
      activeBuffs: [],
      harmonicResonanceStreakSec: 0,
      recentGuardianActivations: [],
      activeEvent: null,
      nextEventSpawnAt: initial.run.nextEventSpawnAt,
      autoBuyerAccumulatorSec: 0,
      runPlayTimeSec: 0,
      usedActiveGuardianInRun: false,
    },
  };
}

export function migrateSerializedSave(raw: unknown): SerializedSave {
  const base = createDefaultSerializedSave(0);
  if (!isRecord(raw)) {
    return base;
  }

  const savedAt = asFiniteNumber(raw.savedAt, Date.now(), 0);
  const checksum = typeof raw.checksum === 'string' ? raw.checksum : '';

  const sRaw = isRecord(raw.settings) ? raw.settings : {};
  const notationRaw = sRaw.notation as NotationMode;
  const settings: SerializedSave['settings'] = {
    locale: sRaw.locale === 'en-US' ? 'en-US' : 'pt-BR',
    notation: VALID_NOTATIONS.has(notationRaw) ? notationRaw : base.settings.notation,
    sfxVolume: asFiniteNumber(sRaw.sfxVolume, base.settings.sfxVolume, 0, 1),
    ambientVolume: asFiniteNumber(sRaw.ambientVolume, base.settings.ambientVolume, 0, 1),
    muted: asBool(sRaw.muted, base.settings.muted),
    reducedMotion: asBool(sRaw.reducedMotion, base.settings.reducedMotion),
    batterySaver: asBool(sRaw.batterySaver, base.settings.batterySaver),
  };

  const stRaw = isRecord(raw.stats) ? raw.stats : {};
  const stats: SerializedSave['stats'] = {
    startedAt: asFiniteNumber(stRaw.startedAt, savedAt, 0),
    totalPlayTimeSec: asFiniteNumber(stRaw.totalPlayTimeSec, 0, 0),
    totalLumenAllTime: asDecimalString(stRaw.totalLumenAllTime, '0'),
    totalPollinations: asInt(stRaw.totalPollinations, 0, 0),
    eventsCaught: asInt(stRaw.eventsCaught, 0, 0),
    symphoniesTriggered: asInt(stRaw.symphoniesTriggered, 0, 0),
    completedAt:
      typeof stRaw.completedAt === 'number' && Number.isFinite(stRaw.completedAt)
        ? stRaw.completedAt
        : null,
    highestRootUnlocked: asInt(stRaw.highestRootUnlocked, 1, 1, TOTAL_ROOT_NODES_COUNT),
    highestCanopyTier: asInt(stRaw.highestCanopyTier, 1, 1, 6),
    maxHarmonicStreakSec: asFiniteNumber(stRaw.maxHarmonicStreakSec, 0, 0),
    totalBarriersBroken: asInt(stRaw.totalBarriersBroken, 0, 0),
    totalManualPulses: asInt(stRaw.totalManualPulses, 0, 0),
    sporesCaught: asInt(stRaw.sporesCaught, 0, 0),
    cometsCaught: asInt(stRaw.cometsCaught, 0, 0),
    resonanceNodesCaught: asInt(stRaw.resonanceNodesCaught, 0, 0),
    peakSapRate: asDecimalString(stRaw.peakSapRate, '0'),
    totalStellarSeeds: asInt(stRaw.totalStellarSeeds, 0, 0),
    guardianActivations: (() => {
      const map: Record<string, number> = {};
      if (isRecord(stRaw.guardianActivations)) {
        for (const [k, v] of Object.entries(stRaw.guardianActivations)) {
          if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
            map[k] = Math.floor(v);
          }
        }
      }
      return map;
    })(),
  };

  const mRaw = isRecord(raw.meta) ? raw.meta : {};
  const activePlanetRaw = mRaw.activePlanetId as PlanetId;
  const completedPlanets = Array.isArray(mRaw.completedPlanets)
    ? Array.from(
        new Set(mRaw.completedPlanets.filter((p): p is PlanetId => VALID_PLANETS.has(p as PlanetId))),
      )
    : [];

  const mutations: Record<string, number> = {};
  if (isRecord(mRaw.mutations)) {
    for (const [k, v] of Object.entries(mRaw.mutations)) {
      if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
        mutations[k] = Math.floor(v);
      }
    }
  }

  const guardians: Record<string, { unlocked: boolean; level: number; cooldownEndAt: number }> = {};
  if (isRecord(mRaw.guardians)) {
    for (const [k, v] of Object.entries(mRaw.guardians)) {
      if (isRecord(v)) {
        guardians[k] = {
          unlocked: asBool(v.unlocked, false),
          level: asInt(v.level, 1, 1),
          cooldownEndAt: asFiniteNumber(v.cooldownEndAt, 0, 0),
        };
      }
    }
  }

  const agRaw = isRecord(mRaw.assignedGuardians) ? mRaw.assignedGuardians : {};
  const rootSlotsRaw = isRecord(agRaw.roots) ? agRaw.roots : {};
  const rootSlots: Record<number, string | null> = {};
  for (let b = 1; b <= 6; b += 1) {
    const val = rootSlotsRaw[String(b)];
    rootSlots[b] = typeof val === 'string' && val.length > 0 ? val : null;
  }

  const normalizeSlotArray = (arr: unknown): (string | null)[] => {
    if (!Array.isArray(arr) || arr.length === 0) {
      return [null];
    }
    return arr.slice(0, 4).map((item) => (typeof item === 'string' && item.length > 0 ? item : null));
  };

  const rRaw = isRecord(raw.run) ? raw.run : {};
  const brokenSoilBarriers = asNumberArray(rRaw.brokenSoilBarriers, 1, 5);
  const brokenSkyBarriers = asNumberArray(rRaw.brokenSkyBarriers, 1, 5);
  const everBrokenSoilBarriers = Array.from(
    new Set([...asNumberArray(mRaw.everBrokenSoilBarriers, 1, 5), ...brokenSoilBarriers]),
  ).sort((a, b) => a - b);
  const everBrokenSkyBarriers = Array.from(
    new Set([...asNumberArray(mRaw.everBrokenSkyBarriers, 1, 5), ...brokenSkyBarriers]),
  ).sort((a, b) => a - b);

  const journalRaw = asStringArray(mRaw.journalUnlocked, ['entry_awakening']);
  if (!journalRaw.includes('entry_awakening')) {
    journalRaw.unshift('entry_awakening');
  }

  const autoBuyerRaw = mRaw.autoBuyerMode as AutoBuyerMode;

  const roots: Record<number, { unlocked: boolean; level: number }> = {};
  const rootsRaw = isRecord(rRaw.roots) ? rRaw.roots : {};
  let highestUnlockedInRun = 1;
  for (let i = 1; i <= TOTAL_ROOT_NODES_COUNT; i += 1) {
    const entry = rootsRaw[String(i)];
    if (isRecord(entry)) {
      const unlocked = i === 1 ? true : asBool(entry.unlocked, false);
      const level = unlocked ? asInt(entry.level, 1, 1) : asInt(entry.level, 0, 0);
      roots[i] = { unlocked, level };
      if (unlocked && i > highestUnlockedInRun) {
        highestUnlockedInRun = i;
      }
    } else {
      roots[i] = { unlocked: i === 1, level: i === 1 ? 1 : 0 };
    }
  }

  const canopyTier = asInt(rRaw.canopyTier, 1, 1, 6);
  stats.highestRootUnlocked = Math.max(stats.highestRootUnlocked, highestUnlockedInRun);
  stats.highestCanopyTier = Math.max(stats.highestCanopyTier, canopyTier);

  const activeBuffs: SerializedSave['run']['activeBuffs'] = [];
  if (Array.isArray(rRaw.activeBuffs)) {
    for (const item of rRaw.activeBuffs) {
      if (
        isRecord(item) &&
        typeof item.id === 'string' &&
        typeof item.source === 'string' &&
        typeof item.multiplier === 'number' &&
        Number.isFinite(item.multiplier) &&
        typeof item.endsAt === 'number' &&
        Number.isFinite(item.endsAt)
      ) {
        const targetRaw = item.target as BuffTarget | undefined;
        activeBuffs.push({
          id: item.id,
          source: item.source,
          target: targetRaw && VALID_BUFF_TARGETS.has(targetRaw) ? targetRaw : 'global',
          multiplier: item.multiplier,
          endsAt: item.endsAt,
        });
      }
    }
  }

  const recentGuardianActivations: GuardianActivationRecord[] = [];
  if (Array.isArray(rRaw.recentGuardianActivations)) {
    for (const item of rRaw.recentGuardianActivations) {
      if (
        isRecord(item) &&
        typeof item.guardianId === 'string' &&
        VALID_SECTORS.has(item.sector as Sector) &&
        typeof item.activatedAt === 'number' &&
        Number.isFinite(item.activatedAt)
      ) {
        recentGuardianActivations.push({
          guardianId: item.guardianId,
          sector: item.sector as Sector,
          activatedAt: item.activatedAt,
        });
      }
    }
  }

  return {
    schemaVersion: SAVE_SCHEMA_VERSION,
    savedAt,
    checksum,
    settings,
    stats,
    meta: {
      activePlanetId: VALID_PLANETS.has(activePlanetRaw) ? activePlanetRaw : 'gaia',
      completedPlanets,
      coreFragments: asInt(mRaw.coreFragments, 0, 0, 5),
      cosmicEssence: asDecimalString(mRaw.cosmicEssence, '0'),
      cosmicUpgrades: (() => {
        const out: Record<string, number> = {};
        if (isRecord(mRaw.cosmicUpgrades)) {
          for (const [k, v] of Object.entries(mRaw.cosmicUpgrades)) {
            if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
              out[k] = Math.floor(v);
            }
          }
        }
        return out;
      })(),
      planetRecords: (() => {
        const out: Partial<Record<PlanetId, SerializedPlanetRecord>> = {};
        const prRaw = isRecord(mRaw.planetRecords) ? mRaw.planetRecords : {};
        for (const pid of VALID_PLANETS) {
          const entry = prRaw[pid];
          if (isRecord(entry)) {
            out[pid] = {
              completed: asBool(entry.completed, completedPlanets.includes(pid)),
              completions: asInt(entry.completions, completedPlanets.includes(pid) ? 1 : 0, 0),
              bestLumenPerSec: asDecimalString(entry.bestLumenPerSec, '0'),
              bestCompletionSec:
                typeof entry.bestCompletionSec === 'number' && Number.isFinite(entry.bestCompletionSec)
                  ? Math.max(0, entry.bestCompletionSec)
                  : null,
              pollenEarned: asDecimalString(entry.pollenEarned, '0'),
            };
          } else {
            out[pid] = {
              completed: completedPlanets.includes(pid),
              completions: completedPlanets.includes(pid) ? 1 : 0,
              bestLumenPerSec: '0',
              bestCompletionSec: null,
              pollenEarned: '0',
            };
          }
        }
        return out;
      })(),
      stellarBridgeCharge: asFiniteNumber(mRaw.stellarBridgeCharge, 0, 0, 100),
      pollen: asDecimalString(mRaw.pollen, '0'),
      pollenLifetime: asDecimalString(mRaw.pollenLifetime, '0'),
      mutations,
      guardians,
      assignedGuardians: {
        roots: rootSlots,
        trunk: normalizeSlotArray(agRaw.trunk),
        canopy: normalizeSlotArray(agRaw.canopy),
      },
      achievements: asStringArray(mRaw.achievements),
      journalUnlocked: journalRaw,
      everBrokenSoilBarriers,
      everBrokenSkyBarriers,
      autoBuyerMode: VALID_AUTO_BUYER.has(autoBuyerRaw) ? autoBuyerRaw : 'off',
      autoBreakBarriersEnabled: asBool(mRaw.autoBreakBarriersEnabled, true),
      autoPollinateEnabled: asBool(mRaw.autoPollinateEnabled, false),
      autoPollinateMultiplier: asFiniteNumber(mRaw.autoPollinateMultiplier, 2, 1, 100),
      activeChallenge: VALID_CHALLENGES.has(mRaw.activeChallenge as EndlessChallengeId)
        ? (mRaw.activeChallenge as EndlessChallengeId)
        : 'none',
      completedChallenges: Array.isArray(mRaw.completedChallenges)
        ? Array.from(
            new Set(
              mRaw.completedChallenges.filter(
                (c): c is EndlessChallengeId =>
                  typeof c === 'string' &&
                  c !== 'none' &&
                  VALID_CHALLENGES.has(c as EndlessChallengeId),
              ),
            ),
          )
        : [],
      endlessModeUnlocked: asBool(mRaw.endlessModeUnlocked, false),
      transcendenceCycle: asInt(mRaw.transcendenceCycle, 0, 0),
    },
    run: {
      lumen: asDecimalString(rRaw.lumen, '0'),
      lumenRunTotal: asDecimalString(rRaw.lumenRunTotal, '0'),
      rawSapBuffer: asDecimalString(rRaw.rawSapBuffer, '0'),
      canopySapBuffer: asDecimalString(rRaw.canopySapBuffer, '0'),
      starDew: asDecimalString(rRaw.starDew, '0'),
      roots,
      trunkLevel: asInt(rRaw.trunkLevel, 1, 1),
      canopyLevel: asInt(rRaw.canopyLevel, 1, 1),
      canopyTier,
      brokenSoilBarriers,
      brokenSkyBarriers,
      activeBuffs,
      harmonicResonanceStreakSec: asFiniteNumber(rRaw.harmonicResonanceStreakSec, 0, 0),
      recentGuardianActivations,
      activeEvent: null,
      nextEventSpawnAt: asFiniteNumber(rRaw.nextEventSpawnAt, savedAt + 150_000, 0),
      autoBuyerAccumulatorSec: asFiniteNumber(rRaw.autoBuyerAccumulatorSec, 0, 0, 10),
      runPlayTimeSec: asFiniteNumber(rRaw.runPlayTimeSec, 0, 0),
      usedActiveGuardianInRun: asBool(rRaw.usedActiveGuardianInRun, false),
    },
  };
}

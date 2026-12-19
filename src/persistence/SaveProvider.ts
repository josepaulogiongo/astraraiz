import type {
  ActiveBuff,
  ActiveWorldEvent,
  AutoBuyerMode,
  BuffTarget,
  EndlessChallengeId,
  GuardianActivationRecord,
  NotationMode,
  PlanetId,
  Sector,
} from '../core';

export interface SerializedPlanetRecord {
  completed: boolean;
  completions: number;
  bestLumenPerSec: string;
  bestCompletionSec: number | null;
  pollenEarned: string;
}

export const SAVE_SCHEMA_VERSION = 1;

export interface SerializedSave {
  schemaVersion: number;
  savedAt: number;
  checksum: string;
  settings: {
    locale: 'pt-BR' | 'en-US';
    notation: NotationMode;
    sfxVolume: number;
    ambientVolume: number;
    muted: boolean;
    reducedMotion: boolean;
    batterySaver: boolean;
  };
  stats: {
    startedAt: number;
    totalPlayTimeSec: number;
    totalLumenAllTime: string;
    totalPollinations: number;
    eventsCaught: number;
    symphoniesTriggered: number;
    completedAt: number | null;
    highestRootUnlocked: number;
    highestCanopyTier: number;
    maxHarmonicStreakSec: number;
    totalBarriersBroken: number;
    totalManualPulses: number;
    sporesCaught: number;
    cometsCaught: number;
    resonanceNodesCaught: number;
    peakSapRate?: string;
    totalStellarSeeds?: number;
    guardianActivations?: Record<string, number>;
  };
  meta: {
    activePlanetId: PlanetId;
    completedPlanets: PlanetId[];
    coreFragments: number;
    cosmicEssence: string;
    cosmicUpgrades?: Record<string, number>;
    planetRecords?: Partial<Record<PlanetId, SerializedPlanetRecord>>;
    stellarBridgeCharge?: number;
    pollen: string;
    pollenLifetime: string;
    mutations: Record<string, number>;
    guardians: Record<string, { unlocked: boolean; level: number; cooldownEndAt: number }>;
    assignedGuardians: {
      roots: Record<number, string | null>;
      trunk: (string | null)[];
      canopy: (string | null)[];
    };
    achievements: string[];
    journalUnlocked: string[];
    everBrokenSoilBarriers: number[];
    everBrokenSkyBarriers: number[];
    autoBuyerMode: AutoBuyerMode;
    autoBreakBarriersEnabled: boolean;
    autoPollinateEnabled?: boolean;
    autoPollinateMultiplier?: number;
    activeChallenge?: EndlessChallengeId;
    completedChallenges?: EndlessChallengeId[];
    endlessModeUnlocked: boolean;
    transcendenceCycle: number;
  };
  run: {
    lumen: string;
    lumenRunTotal: string;
    rawSapBuffer: string;
    canopySapBuffer: string;
    starDew: string;
    roots: Record<number, { unlocked: boolean; level: number }>;
    trunkLevel: number;
    canopyLevel: number;
    canopyTier: number;
    brokenSoilBarriers: number[];
    brokenSkyBarriers: number[];
    activeBuffs: Array<{
      id: string;
      source: string;
      target?: BuffTarget;
      multiplier: number;
      endsAt: number;
    }>;
    harmonicResonanceStreakSec: number;
    recentGuardianActivations: GuardianActivationRecord[];
    activeEvent: ActiveWorldEvent | null;
    nextEventSpawnAt: number;
    autoBuyerAccumulatorSec: number;
    runPlayTimeSec?: number;
    usedActiveGuardianInRun?: boolean;
  };
}

export interface SaveProvider {
  readonly id: string;
  load(): Promise<SerializedSave | null>;
  save(data: SerializedSave): Promise<void>;
  clear(): Promise<void>;
}

export type ValidBuffTarget = BuffTarget;
export type ValidSector = Sector;
export type ValidActiveBuff = ActiveBuff;

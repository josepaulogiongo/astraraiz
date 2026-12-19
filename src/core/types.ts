import { type Decimal, type NumberNotation, ZERO } from './decimal';

export type PlanetId = 'gaia' | 'cristalia' | 'ignis' | 'vespera' | 'eter';

export type EndlessChallengeId =
  | 'none'
  | 'speedrun_planet'
  | 'no_active_guardians'
  | 'strict_harmony';

export interface PlanetRecord {
  completed: boolean;
  completions: number;
  bestLumenPerSec: Decimal;
  bestCompletionSec: number | null;
  pollenEarned: Decimal;
}

export type NotationMode = NumberNotation;

export type BuyMode = 'x1' | 'x10' | 'x100' | 'nextMilestone' | 'max';

export type AutoBuyerMode = 'off' | 'bottleneck' | 'cheapest';

export type Sector = 'roots' | 'trunk' | 'canopy';

export type GuardianSector = Sector | 'flexible' | 'global';

export type BuffTarget =
  | 'roots'
  | 'trunk'
  | 'canopy'
  | 'lumen'
  | 'global'
  | 'barrier_discount'
  | 'root_cost_discount'
  | 'trunk_cost_discount'
  | 'canopy_cost_discount'
  | 'trunk_vortex'
  | 'crit_override'
  | 'symphony';

export type WorldEventKind =
  | 'bioluminescent_spore'
  | 'dew_comet'
  | 'resonance_node';

export interface ActiveWorldEvent {
  id: string;
  kind: WorldEventKind;
  worldX: number;
  worldY: number;
  vx: number;
  vy: number;
  radius: number;
  tapsRequired: number;
  tapsDone: number;
  spawnedAt: number;
  expiresAt: number;
}

export interface GuardianActivationRecord {
  guardianId: string;
  sector: Sector;
  activatedAt: number;
}

export interface SymphonyStatus {
  tier: 0 | 2 | 3;
  multiplier: number;
  endsAt: number;
  sectorsInWindow: Sector[];
  windowRemainingMs: number;
}

export interface BarrierRequirementCheck {
  id: string;
  labelKey: string;
  params: Record<string, string | number>;
  met: boolean;
}

export interface BarrierEvaluation {
  kind: 'soil' | 'sky';
  id: 1 | 2 | 3 | 4 | 5;
  broken: boolean;
  canBreak: boolean;
  discountApplied: boolean;
  lumenCost: Decimal;
  starDewCost: Decimal;
  canAffordLumen: boolean;
  canAffordStarDew: boolean;
  requirements: BarrierRequirementCheck[];
}

export interface RootNodeState {
  id: number;
  unlocked: boolean;
  level: number;
}

export interface ActiveBuff {
  id: string;
  source: string;
  target: BuffTarget;
  multiplier: number;
  endsAt: number;
}

export interface GuardianState {
  unlocked: boolean;
  level: number;
  cooldownEndAt: number;
}

export interface GameSettings {
  locale: 'pt-BR' | 'en-US';
  notation: NotationMode;
  sfxVolume: number;
  ambientVolume: number;
  muted: boolean;
  reducedMotion: boolean;
  batterySaver: boolean;
}

export interface GameStats {
  startedAt: number;
  totalPlayTimeSec: number;
  totalLumenAllTime: Decimal;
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
  peakSapRate: Decimal;
  totalStellarSeeds: number;
  guardianActivations: Record<string, number>;
}

export interface MetaState {
  activePlanetId: PlanetId;
  completedPlanets: PlanetId[];
  coreFragments: number;
  cosmicEssence: Decimal;
  cosmicUpgrades: Record<string, number>;
  planetRecords: Record<PlanetId, PlanetRecord>;
  stellarBridgeCharge: number;
  pollen: Decimal;
  pollenLifetime: Decimal;
  mutations: Record<string, number>;
  guardians: Record<string, GuardianState>;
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
  autoPollinateEnabled: boolean;
  autoPollinateMultiplier: number;
  activeChallenge: EndlessChallengeId;
  completedChallenges: EndlessChallengeId[];
  endlessModeUnlocked: boolean;
  transcendenceCycle: number;
}

export interface RunState {
  lumen: Decimal;
  lumenRunTotal: Decimal;
  rawSapBuffer: Decimal;
  canopySapBuffer: Decimal;
  starDew: Decimal;
  roots: Record<number, RootNodeState>;
  trunkLevel: number;
  canopyLevel: number;
  canopyTier: number;
  brokenSoilBarriers: number[];
  brokenSkyBarriers: number[];
  activeBuffs: ActiveBuff[];
  harmonicResonanceStreakSec: number;
  recentGuardianActivations: GuardianActivationRecord[];
  activeEvent: ActiveWorldEvent | null;
  nextEventSpawnAt: number;
  autoBuyerAccumulatorSec: number;
  runPlayTimeSec: number;
  usedActiveGuardianInRun: boolean;
}

export interface GameState {
  lastTickAt: number;
  settings: GameSettings;
  stats: GameStats;
  meta: MetaState;
  run: RunState;
}

export interface FlowSnapshot {
  rootRate: Decimal;
  trunkRate: Decimal;
  canopyRate: Decimal;
  effectiveRate: Decimal;
  lumenValue: Decimal;
  bottleneck: Sector;
  delta: number;
  isHarmonicResonance: boolean;
  harmonicMultiplier: Decimal;
  subBufferCap: Decimal;
  canopyBufferCap: Decimal;
}

export interface BulkPurchasePreview {
  count: number;
  totalCost: Decimal;
  nextSingleCost: Decimal;
  targetLevel: number;
  canAfford: boolean;
}

export interface OfflineProgressReport {
  elapsedSec: number;
  clampedSec: number;
  maxOfflineSec: number;
  effectiveRate: Decimal;
  drainedSubSap: Decimal;
  drainedCanopySap: Decimal;
  convertedSap: Decimal;
  lumenGained: Decimal;
  starDewGained: Decimal;
  offlineEfficiency: number;
  bottleneck: Sector;
  wasHarmonicResonance: boolean;
}

export interface ActionResult {
  ok: boolean;
  reason?: string;
  state: GameState;
  purchasedCount?: number;
  costPaid?: Decimal;
  amountProduced?: Decimal;
  starDewGained?: Decimal;
  pollenGained?: Decimal;
  symphonyTier?: 0 | 2 | 3;
  eventCaught?: boolean;
  eventKind?: WorldEventKind;
  tapsDone?: number;
  tapsRequired?: number;
  cosmicEssenceGained?: Decimal;
  fragmentAwarded?: boolean;
  planetCompleted?: PlanetId;
  transcendenceCycle?: number;
  challengeCompleted?: EndlessChallengeId;
}

export const TOTAL_ROOT_NODES_COUNT = 30;
export const DEFAULT_FIRST_EVENT_DELAY_MS = 150_000;

export function createEmptyPlanetRecords(): Record<PlanetId, PlanetRecord> {
  const mk = (): PlanetRecord => ({
    completed: false,
    completions: 0,
    bestLumenPerSec: ZERO,
    bestCompletionSec: null,
    pollenEarned: ZERO,
  });
  return {
    gaia: mk(),
    cristalia: mk(),
    ignis: mk(),
    vespera: mk(),
    eter: mk(),
  };
}

export function createInitialGameState(nowMs = 0): GameState {
  const roots: Record<number, RootNodeState> = {};
  for (let i = 1; i <= TOTAL_ROOT_NODES_COUNT; i += 1) {
    roots[i] = {
      id: i,
      unlocked: i === 1,
      level: i === 1 ? 1 : 0,
    };
  }

  return {
    lastTickAt: nowMs,
    settings: {
      locale: 'pt-BR',
      notation: 'short',
      sfxVolume: 0.7,
      ambientVolume: 0.3,
      muted: false,
      reducedMotion: false,
      batterySaver: false,
    },
    stats: {
      startedAt: nowMs,
      totalPlayTimeSec: 0,
      totalLumenAllTime: ZERO,
      totalPollinations: 0,
      eventsCaught: 0,
      symphoniesTriggered: 0,
      completedAt: null,
      highestRootUnlocked: 1,
      highestCanopyTier: 1,
      maxHarmonicStreakSec: 0,
      totalBarriersBroken: 0,
      totalManualPulses: 0,
      sporesCaught: 0,
      cometsCaught: 0,
      resonanceNodesCaught: 0,
      peakSapRate: ZERO,
      totalStellarSeeds: 0,
      guardianActivations: {},
    },
    meta: {
      activePlanetId: 'gaia',
      completedPlanets: [],
      coreFragments: 0,
      cosmicEssence: ZERO,
      cosmicUpgrades: {},
      planetRecords: createEmptyPlanetRecords(),
      stellarBridgeCharge: 0,
      pollen: ZERO,
      pollenLifetime: ZERO,
      mutations: {},
      guardians: {},
      assignedGuardians: {
        roots: { 1: null, 2: null, 3: null, 4: null, 5: null, 6: null },
        trunk: [null],
        canopy: [null],
      },
      achievements: [],
      journalUnlocked: ['entry_awakening'],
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
      lumen: ZERO,
      lumenRunTotal: ZERO,
      rawSapBuffer: ZERO,
      canopySapBuffer: ZERO,
      starDew: ZERO,
      roots,
      trunkLevel: 1,
      canopyLevel: 1,
      canopyTier: 1,
      brokenSoilBarriers: [],
      brokenSkyBarriers: [],
      activeBuffs: [],
      harmonicResonanceStreakSec: 0,
      recentGuardianActivations: [],
      activeEvent: null,
      nextEventSpawnAt: nowMs + DEFAULT_FIRST_EVENT_DELAY_MS,
      autoBuyerAccumulatorSec: 0,
      runPlayTimeSec: 0,
      usedActiveGuardianInRun: false,
    },
  };
}

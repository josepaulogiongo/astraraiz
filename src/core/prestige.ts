import { d, Decimal, maxDecimal, safeDecimal, ZERO } from './decimal';
import {
  calculatePollenGain,
  getPollenPassiveMultiplier,
  POLLEN_BASE_REWARD,
  POLLEN_EXPONENT,
  POLLEN_MIN_LUMEN,
  TOTAL_ROOT_NODES,
} from './formulas';
import { getGuardianPrestigeMultiplier } from './guardians';
import {
  getMutationPollenMultiplier,
  getStartingLumen,
  getStartingUnlockedRootCount,
} from './mutations';
import {
  getCosmicPollenMultiplier,
  getActivePlanetModifiers,
} from './planets';
import {
  DEFAULT_FIRST_EVENT_DELAY_MS,
  type ActionResult,
  type GameState,
  type RootNodeState,
} from './types';

export interface PollinationPreview {
  canPollinate: boolean;
  pollenGain: Decimal;
  minRewardAtThreshold: Decimal;
  nextPollenLumenTarget: Decimal;
  progressToNextPollen: number;
  currentPassiveMult: Decimal;
  projectedPassiveMult: Decimal;
  startingRoots: number;
  startingLumen: Decimal;
  totalPollenMultiplier: Decimal;
}

export function getTotalPollenMultiplier(state: GameState): Decimal {
  const mutMult = getMutationPollenMultiplier(state);
  const guardianMult = getGuardianPrestigeMultiplier(state);
  const cosmicMult = getCosmicPollenMultiplier(state);
  const planetMult = d(getActivePlanetModifiers(state).pollenMult);
  return safeDecimal(mutMult.mul(guardianMult).mul(cosmicMult).mul(planetMult));
}

export function previewPollination(state: GameState): PollinationPreview {
  const totalPollenMultiplier = getTotalPollenMultiplier(state);
  const pollenGain = calculatePollenGain(state.run.lumenRunTotal, totalPollenMultiplier);
  const minThreshold = d(POLLEN_MIN_LUMEN);
  const minRewardAtThreshold = safeDecimal(
    maxDecimal(d(1), d(POLLEN_BASE_REWARD).mul(totalPollenMultiplier).floor()),
  );

  const effScale = maxDecimal(
    d(1e-9),
    safeDecimal(totalPollenMultiplier.mul(POLLEN_BASE_REWARD)),
  );

  let prevThreshold = ZERO;
  let nextPollenLumenTarget = minThreshold;

  if (pollenGain.gt(0)) {
    const nextCount = pollenGain.add(1);
    prevThreshold = maxDecimal(
      minThreshold,
      safeDecimal(pollenGain.div(effScale).pow(1 / POLLEN_EXPONENT).mul(minThreshold)),
    );
    nextPollenLumenTarget = maxDecimal(
      minThreshold,
      safeDecimal(nextCount.div(effScale).pow(1 / POLLEN_EXPONENT).mul(minThreshold)),
    );
  }

  let progressToNextPollen = 0;
  const span = maxDecimal(ZERO, safeDecimal(nextPollenLumenTarget.sub(prevThreshold)));
  if (span.gt(0)) {
    const raw = maxDecimal(ZERO, safeDecimal(state.run.lumenRunTotal.sub(prevThreshold)))
      .div(span)
      .toNumber();
    progressToNextPollen = Number.isFinite(raw) ? Math.max(0, Math.min(1, raw)) : 0;
  }

  const currentPassiveMult = getPollenPassiveMultiplier(state.meta.pollenLifetime);
  const projectedPassiveMult = getPollenPassiveMultiplier(
    safeDecimal(state.meta.pollenLifetime.add(pollenGain)),
  );

  return {
    canPollinate: pollenGain.gte(1),
    pollenGain,
    minRewardAtThreshold,
    nextPollenLumenTarget,
    progressToNextPollen,
    currentPassiveMult,
    projectedPassiveMult,
    startingRoots: getStartingUnlockedRootCount(state),
    startingLumen: getStartingLumen(state),
    totalPollenMultiplier,
  };
}

export function pollinate(state: GameState, nowMs = state.lastTickAt): ActionResult {
  const preview = previewPollination(state);
  if (!preview.canPollinate) {
    return {
      ok: false,
      reason: 'INSUFFICIENT_LUMEN_FOR_POLLEN',
      state,
    };
  }

  const startingRoots = preview.startingRoots;
  const startingLumen = preview.startingLumen;
  const roots: Record<number, RootNodeState> = {};
  for (let i = 1; i <= TOTAL_ROOT_NODES; i += 1) {
    const unlocked = i <= startingRoots;
    roots[i] = {
      id: i,
      unlocked,
      level: unlocked ? 1 : 0,
    };
  }

  // Keep all Guardians unlocked and their levels; reset cooldowns.
  const nextGuardians: GameState['meta']['guardians'] = {};
  for (const [id, gState] of Object.entries(state.meta.guardians)) {
    nextGuardians[id] = {
      ...gState,
      cooldownEndAt: 0,
    };
  }

  // Keep Biome 1, Trunk and Canopy assignments; unassign deep-biome root slots not yet unlocked.
  const maxStartingBiome = Math.floor((startingRoots - 1) / 5) + 1;
  const nextRootAssignments: Record<number, string | null> = { ...state.meta.assignedGuardians.roots };
  for (let biomeId = maxStartingBiome + 1; biomeId <= 6; biomeId += 1) {
    nextRootAssignments[biomeId] = null;
  }

  // Record broken barriers permanently so auto-break mutation can handle them later.
  const everSoil = Array.from(
    new Set([...state.meta.everBrokenSoilBarriers, ...state.run.brokenSoilBarriers]),
  ).sort((a, b) => a - b);
  const everSky = Array.from(
    new Set([...state.meta.everBrokenSkyBarriers, ...state.run.brokenSkyBarriers]),
  ).sort((a, b) => a - b);

  const activePlanet = state.meta.activePlanetId;
  const prevPlanetRec = state.meta.planetRecords[activePlanet];
  const nextPlanetRecords = {
    ...state.meta.planetRecords,
    [activePlanet]: {
      ...prevPlanetRec,
      pollenEarned: safeDecimal(prevPlanetRec.pollenEarned.add(preview.pollenGain)),
    },
  };

  const nextState: GameState = {
    ...state,
    lastTickAt: nowMs,
    stats: {
      ...state.stats,
      totalPollinations: state.stats.totalPollinations + 1,
      highestRootUnlocked: Math.max(state.stats.highestRootUnlocked, startingRoots),
    },
    meta: {
      ...state.meta,
      pollen: safeDecimal(state.meta.pollen.add(preview.pollenGain)),
      pollenLifetime: safeDecimal(state.meta.pollenLifetime.add(preview.pollenGain)),
      planetRecords: nextPlanetRecords,
      guardians: nextGuardians,
      assignedGuardians: {
        ...state.meta.assignedGuardians,
        roots: nextRootAssignments,
      },
      everBrokenSoilBarriers: everSoil,
      everBrokenSkyBarriers: everSky,
    },
    run: {
      lumen: startingLumen,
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

  return {
    ok: true,
    pollenGained: preview.pollenGain,
    state: nextState,
  };
}

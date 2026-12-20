import { getSoilBarrierForRoot, SKY_BARRIERS, SOIL_BARRIERS } from '../data/barriers';
import { GUARDIANS } from '../data/guardians';
import { getNextPlanetId, getPlanetDefinition } from '../data/planets';
import {
  getEffectiveRootUnlockCost,
  previewRootUpgrade,
} from './actions';
import { evaluateSkyBarrier, evaluateSoilBarrier } from './barriers';
import {
  d,
  formatDecimal,
  maxDecimal,
  safeDecimal,
  ZERO,
  type Decimal,
  type NumberNotation,
} from './decimal';
import {
  getCanopyConversionRate,
  getEffectiveRootProduction,
  getTrunkThroughput,
  TOTAL_CANOPY_TIERS,
  TOTAL_ROOT_NODES,
} from './formulas';
import { canTriggerTrueEnding, previewPlanetaryAwakening } from './planets';
import { previewPollination } from './prestige';
import type { BuyMode, GameState } from './types';

/**
 * Safely formats a multiplicative bonus (e.g., 1.4x -> "+40%", 12.5x -> "×12,5",
 * 1e40x -> "×1,00e40") without ever overflowing JS Number precision to Infinity%.
 */
export function formatMultiplierBonus(
  mult: Decimal,
  notation: NumberNotation = 'short',
): string {
  const safe = maxDecimal(d(1), safeDecimal(mult, d(1)));
  if (safe.lt(10)) {
    const pct = Math.max(0, Math.round(safe.sub(1).mul(100).toNumber()));
    return `+${pct}%`;
  }
  return `×${formatDecimal(safe, notation)}`;
}

/**
 * Pure-Decimal preview of rate delta when upgrading a root by `delta` levels.
 */
export function previewRootRateGain(
  state: GameState,
  rootId: number,
  delta: number,
): Decimal {
  const node = state.run.roots[rootId];
  if (!node || !node.unlocked || delta <= 0) {
    return ZERO;
  }
  const current = getEffectiveRootProduction(state, rootId, true);
  const next = getEffectiveRootProduction(state, rootId, true, node.level + delta);
  return maxDecimal(ZERO, safeDecimal(next.sub(current)));
}

/**
 * Pure-Decimal preview of trunk throughput delta when upgrading trunk by `delta` levels.
 */
export function previewTrunkRateGain(state: GameState, delta: number): Decimal {
  if (delta <= 0) {
    return ZERO;
  }
  const current = getTrunkThroughput(state, true);
  const next = getTrunkThroughput(
    { ...state, run: { ...state.run, trunkLevel: state.run.trunkLevel + delta } },
    true,
  );
  return maxDecimal(ZERO, safeDecimal(next.sub(current)));
}

/**
 * Pure-Decimal preview of canopy conversion rate delta when upgrading canopy by `delta` levels.
 */
export function previewCanopyRateGain(state: GameState, delta: number): Decimal {
  if (delta <= 0) {
    return ZERO;
  }
  const current = getCanopyConversionRate(state, true);
  const next = getCanopyConversionRate(
    { ...state, run: { ...state.run, canopyLevel: state.run.canopyLevel + delta } },
    true,
  );
  return maxDecimal(ZERO, safeDecimal(next.sub(current)));
}

/**
 * Picks the smartest unlocked root using pure Decimal sap-per-Lumen ROI (safe past 1e308!),
 * falling back to the deepest unlocked root when saving up.
 */
export function pickSmartRootId(state: GameState, mode: BuyMode): number {
  let deepestUnlocked = 1;
  let bestAffordableId: number | null = null;
  let bestScore = ZERO;

  for (let id = 1; id <= TOTAL_ROOT_NODES; id += 1) {
    const node = state.run.roots[id];
    if (!node || !node.unlocked) continue;
    deepestUnlocked = id;

    const prev = previewRootUpgrade(state, id, mode);
    if (!prev.canAfford || prev.count <= 0) continue;

    const gain = previewRootRateGain(state, id, prev.count);
    const cost = prev.totalCost.gt(0) ? prev.totalCost : prev.nextSingleCost;
    if (cost.lte(0)) continue;

    const score = safeDecimal(gain.div(cost));
    if (bestAffordableId === null || score.gte(bestScore)) {
      bestScore = score;
      bestAffordableId = id;
    }
  }

  return bestAffordableId ?? deepestUnlocked;
}

export function countUnlockedRoots(state: GameState): number {
  let count = 0;
  for (let id = 1; id <= TOTAL_ROOT_NODES; id += 1) {
    if (state.run.roots[id]?.unlocked) {
      count += 1;
    }
  }
  return count;
}

export function findNextLockedRootId(state: GameState): number | null {
  for (let id = 1; id <= TOTAL_ROOT_NODES; id += 1) {
    if (!state.run.roots[id]?.unlocked) {
      return id;
    }
  }
  return null;
}

export type PlayerGoalKind =
  | 'ending'
  | 'planet_awaken'
  | 'sky_barrier'
  | 'soil_barrier'
  | 'unlock_root'
  | 'pollinate'
  | 'guardian'
  | 'progress_root'
  | 'progress_sky'
  | 'progress_soil'
  | 'progress_pollinate'
  | 'progress_planet';

export interface PlayerGoal {
  kind: PlayerGoalKind;
  actionable: boolean;
  progress: number; // 0..1
  targetTab: 'tree' | 'roots' | 'guardians' | 'mutations' | 'planets';
  id?: number;
  amount?: Decimal;
  targetAmount?: Decimal;
  planetTargetNameKey?: string;
}

function ratioDecimal(current: Decimal, target: Decimal): number {
  if (target.lte(0)) return 1;
  if (current.gte(target)) return 1;
  if (current.lte(0)) return 0;
  // Use smooth log progress for huge orders of magnitude (> 1000x gap) so progress bar always feels alive
  if (target.div(maxDecimal(d(1), current)).gt(1000)) {
    const curLog = Math.max(0, current.add(1).log10().toNumber());
    const tarLog = Math.max(1, target.add(1).log10().toNumber());
    return Math.max(0.02, Math.min(0.99, curLog / tarLog));
  }
  const r = current.div(target).toNumber();
  return Number.isFinite(r) ? Math.max(0, Math.min(1, r)) : 0;
}

/**
 * Computes the single clearest next milestone for the player (either an actionable one-tap CTA
 * or a calm progress hint toward the immediate next milestone).
 */
export function getNextPlayerGoal(state: GameState, nowMs: number): PlayerGoal {
  // 1. Actionable milestones (highest excitement first)
  if (canTriggerTrueEnding(state)) {
    return { kind: 'ending', actionable: true, progress: 1, targetTab: 'planets' };
  }

  const awakening = previewPlanetaryAwakening(state);
  if (awakening.canAwaken) {
    const nextId = getNextPlanetId(state.meta.activePlanetId) ?? state.meta.activePlanetId;
    return {
      kind: 'planet_awaken',
      actionable: true,
      progress: 1,
      targetTab: 'planets',
      amount: awakening.cosGain,
      planetTargetNameKey: getPlanetDefinition(nextId).nameKey,
    };
  }

  const readySky =
    state.run.canopyTier < TOTAL_CANOPY_TIERS
      ? SKY_BARRIERS.find((b) => {
          if (b.gatesCanopyTier !== state.run.canopyTier + 1) return false;
          const ev = evaluateSkyBarrier(state, b.id, nowMs);
          return !ev.broken && ev.canBreak;
        })
      : undefined;
  if (readySky) {
    return {
      kind: 'sky_barrier',
      actionable: true,
      progress: 1,
      targetTab: 'tree',
      id: readySky.id,
    };
  }

  const readySoil = SOIL_BARRIERS.find((b) => {
    const ev = evaluateSoilBarrier(state, b.id, nowMs);
    return !ev.broken && ev.canBreak;
  });
  if (readySoil) {
    return {
      kind: 'soil_barrier',
      actionable: true,
      progress: 1,
      targetTab: 'roots',
      id: readySoil.id,
    };
  }

  const nextLockedRootId = findNextLockedRootId(state);
  const blockingSoil = nextLockedRootId ? getSoilBarrierForRoot(nextLockedRootId) : undefined;
  const soilBlocked =
    blockingSoil !== undefined && !state.run.brokenSoilBarriers.includes(blockingSoil.id);
  const nextRootCost = nextLockedRootId ? getEffectiveRootUnlockCost(state, nextLockedRootId) : null;

  if (
    nextLockedRootId !== null &&
    nextRootCost !== null &&
    !soilBlocked &&
    Boolean(state.run.roots[nextLockedRootId - 1]?.unlocked) &&
    state.run.lumen.gte(nextRootCost)
  ) {
    return {
      kind: 'unlock_root',
      actionable: true,
      progress: 1,
      targetTab: 'roots',
      id: nextLockedRootId,
      amount: nextRootCost,
    };
  }

  const pollPreview = previewPollination(state);
  if (pollPreview.canPollinate) {
    return {
      kind: 'pollinate',
      actionable: true,
      progress: 1,
      targetTab: 'mutations',
      amount: pollPreview.pollenGain,
    };
  }

  // Affordable new Guardian? Surface it cleanly!
  const affordableGuardian = GUARDIANS.find((g) => {
    if (state.meta.guardians[g.id]?.unlocked) return false;
    const planetsOk =
      !g.requiresCompletedPlanets ||
      state.meta.completedPlanets.length >= g.requiresCompletedPlanets;
    return planetsOk && state.run.lumen.gte(g.unlockCostLumen);
  });
  if (affordableGuardian) {
    return {
      kind: 'guardian',
      actionable: true,
      progress: 1,
      targetTab: 'guardians',
      amount: d(affordableGuardian.unlockCostLumen),
    };
  }

  // 2. Non-actionable progress hints (calm next-objective guidance!)
  if (nextLockedRootId !== null && nextRootCost !== null && !soilBlocked) {
    return {
      kind: 'progress_root',
      actionable: false,
      progress: ratioDecimal(state.run.lumen, nextRootCost),
      targetTab: 'roots',
      id: nextLockedRootId,
      amount: state.run.lumen,
      targetAmount: nextRootCost,
    };
  }

  if (soilBlocked && blockingSoil) {
    const ev = evaluateSoilBarrier(state, blockingSoil.id, nowMs);
    const nextSky =
      state.run.canopyTier < TOTAL_CANOPY_TIERS
        ? SKY_BARRIERS.find((b) => b.gatesCanopyTier === state.run.canopyTier + 1)
        : undefined;
    if (nextSky) {
      const skyEv = evaluateSkyBarrier(state, nextSky.id, nowMs);
      if (skyEv.lumenCost.lt(ev.lumenCost)) {
        return {
          kind: 'progress_sky',
          actionable: false,
          progress: ratioDecimal(state.run.lumen, skyEv.lumenCost),
          targetTab: 'tree',
          id: nextSky.id,
          amount: state.run.lumen,
          targetAmount: skyEv.lumenCost,
        };
      }
    }
    return {
      kind: 'progress_soil',
      actionable: false,
      progress: ratioDecimal(state.run.lumen, ev.lumenCost),
      targetTab: 'roots',
      id: blockingSoil.id,
      amount: state.run.lumen,
      targetAmount: ev.lumenCost,
    };
  }

  // All 30 roots unlocked -> guide toward Sky Barrier or Planet Awakening!
  const nextSky =
    state.run.canopyTier < TOTAL_CANOPY_TIERS
      ? SKY_BARRIERS.find((b) => b.gatesCanopyTier === state.run.canopyTier + 1)
      : undefined;
  if (nextSky) {
    const skyEv = evaluateSkyBarrier(state, nextSky.id, nowMs);
    return {
      kind: 'progress_sky',
      actionable: false,
      progress: ratioDecimal(state.run.lumen, skyEv.lumenCost),
      targetTab: 'tree',
      id: nextSky.id,
      amount: state.run.lumen,
      targetAmount: skyEv.lumenCost,
    };
  }

  // Otherwise guide toward Planet Awakening!
  const metCount = [
    awakening.rootReady,
    awakening.canopyReady,
    awakening.lumenReady,
    awakening.starDewReady,
  ].filter(Boolean).length;
  return {
    kind: 'progress_planet',
    actionable: false,
    progress: Math.max(
      metCount / 4,
      ratioDecimal(state.run.lumen, awakening.lumenCost) * 0.95,
    ),
    targetTab: 'planets',
    amount: state.run.lumen,
    targetAmount: awakening.lumenCost,
  };
}

import {
  getMutationDefinition,
  getMutationsByBranch,
  type MutationBranch,
  type MutationId,
} from '../data/mutations';
import { d, Decimal, maxDecimal, ONE, safeDecimal, ZERO } from './decimal';
import {
  type ActionResult,
  type AutoBuyerMode,
  type GameState,
  type Sector,
} from './types';

export function getMutationLevel(state: GameState, mutationId: string): number {
  const raw = state.meta.mutations[mutationId];
  if (!Number.isFinite(raw) || !raw || raw <= 0) {
    return 0;
  }
  return Math.floor(raw);
}

export function getTotalMutationLevels(state: GameState): number {
  let total = 0;
  for (const value of Object.values(state.meta.mutations)) {
    if (Number.isFinite(value) && value > 0) {
      total += Math.floor(value);
    }
  }
  return total;
}

export function getUnlockedMutationCountInBranch(
  state: GameState,
  branch: MutationBranch,
): number {
  return getMutationsByBranch(branch).filter((m) => getMutationLevel(state, m.id) > 0).length;
}

export function getMutationCost(mutationId: MutationId, currentLevel: number): Decimal {
  const def = getMutationDefinition(mutationId);
  if (!def) {
    return d(Infinity);
  }
  const safeLvl = Math.max(0, Math.floor(currentLevel));
  if (safeLvl >= def.maxLevel) {
    return ZERO;
  }
  if (def.costRatio <= 1) {
    return d(def.baseCost);
  }
  return safeDecimal(d(def.baseCost).mul(Decimal.pow(def.costRatio, safeLvl)).ceil());
}

export function areMutationPrerequisitesMet(
  state: GameState,
  mutationId: MutationId,
): boolean {
  const def = getMutationDefinition(mutationId);
  if (!def) {
    return false;
  }
  return def.requires.every((reqId) => getMutationLevel(state, reqId) >= 1);
}

export function canBuyMutation(state: GameState, mutationId: MutationId): boolean {
  const def = getMutationDefinition(mutationId);
  if (!def) {
    return false;
  }
  const level = getMutationLevel(state, mutationId);
  if (level >= def.maxLevel) {
    return false;
  }
  if (!areMutationPrerequisitesMet(state, mutationId)) {
    return false;
  }
  const cost = getMutationCost(mutationId, level);
  return state.meta.pollen.gte(cost);
}

export function getUnlockedRootsCount(state: GameState): number {
  let count = 0;
  for (let i = 1; i <= 30; i += 1) {
    if (state.run.roots[i]?.unlocked) {
      count += 1;
    }
  }
  return count;
}

// ================= EFFECT GETTERS =================

export function getMutationRootMultiplier(state: GameState): Decimal {
  const vitality = getMutationLevel(state, 'root_vitality');
  const deepSynergy = getMutationLevel(state, 'root_deep_synergy');
  let mult = ONE;
  if (vitality > 0) {
    mult = mult.mul(1 + 0.5 * vitality);
  }
  if (deepSynergy > 0) {
    const unlockedRoots = getUnlockedRootsCount(state);
    mult = mult.mul(1 + 0.1 * deepSynergy * unlockedRoots);
  }
  return safeDecimal(mult);
}

export function getMutationRootMilestoneMultiplier(
  state: GameState,
  level: number,
): Decimal {
  if (level < 10) {
    return ONE;
  }
  const power = getMutationLevel(state, 'root_milestone_power');
  if (power <= 0) {
    return ONE;
  }
  return d(1 + 0.15 * power);
}

export function getMutationTrunkMultiplier(state: GameState): Decimal {
  const pressure = getMutationLevel(state, 'xylem_pressure');
  const surge = getMutationLevel(state, 'xylem_buffer_surge');
  let mult = ONE;
  if (pressure > 0) {
    mult = mult.mul(1 + 0.5 * pressure);
  }
  if (surge > 0) {
    mult = mult.mul(1 + 0.25 * surge);
  }
  return safeDecimal(mult);
}

export function getMutationBufferCapMultiplier(state: GameState): Decimal {
  const surge = getMutationLevel(state, 'xylem_buffer_surge');
  if (surge <= 0) {
    return ONE;
  }
  return Decimal.pow(2, surge);
}

export function getMutationCanopyRateMultiplier(state: GameState): Decimal {
  const luminance = getMutationLevel(state, 'canopy_luminance');
  if (luminance <= 0) {
    return ONE;
  }
  return d(1 + 0.5 * luminance);
}

export function getMutationCanopyValueMultiplier(state: GameState): Decimal {
  const luminance = getMutationLevel(state, 'canopy_luminance');
  if (luminance <= 0) {
    return ONE;
  }
  return d(1 + 0.25 * luminance);
}

export function getMutationStarDewMultiplier(state: GameState): Decimal {
  const surge = getMutationLevel(state, 'canopy_dew_surge');
  if (surge <= 0) {
    return ONE;
  }
  return d(1 + 0.4 * surge);
}

export function getMutationBaseStarDewPerSec(state: GameState): Decimal {
  const surge = getMutationLevel(state, 'canopy_dew_surge');
  if (surge <= 0) {
    return ZERO;
  }
  return d(0.02 * surge);
}

export function getMutationHarmonicBonusAdd(state: GameState): number {
  let add = 0;
  if (getMutationLevel(state, 'harmonic_boost_1') > 0) {
    add += 0.3;
  }
  if (getMutationLevel(state, 'harmonic_boost_2') > 0) {
    add += 0.5;
  }
  return add;
}

export function getMutationHarmonicToleranceAdd(state: GameState): number {
  return 0.03 * getMutationLevel(state, 'harmonic_tolerance');
}

export function getMutationCostDiscount(state: GameState, sector: Sector): number {
  if (sector === 'roots') {
    return 0.05 * getMutationLevel(state, 'root_cost_reduction');
  }
  if (sector === 'trunk') {
    return 0.05 * getMutationLevel(state, 'xylem_cost_reduction');
  }
  return 0.05 * getMutationLevel(state, 'canopy_cost_reduction');
}

export function getMutationPollenMultiplier(state: GameState): Decimal {
  const harvest = getMutationLevel(state, 'pollen_harvest');
  if (harvest <= 0) {
    return ONE;
  }
  return d(1 + 0.3 * harvest);
}

export function getMutationCritChanceAdd(state: GameState): number {
  return 0.08 * getMutationLevel(state, 'canopy_crit_bloom');
}

export function getMutationCooldownSpeedAdd(state: GameState): number {
  return 0.12 * getMutationLevel(state, 'guardian_cooldown_mastery');
}

export function getMutationEventSpawnSpeedMult(state: GameState): number {
  return 1 + 0.25 * getMutationLevel(state, 'event_magnet');
}

export function getMutationEventRewardMult(state: GameState): number {
  return 1 + 0.5 * getMutationLevel(state, 'event_magnet');
}

export function hasSymphonyButtonMutation(state: GameState): boolean {
  return getMutationLevel(state, 'symphony_button') >= 1;
}

export function getAutoBuyerIntervalSec(state: GameState): number | null {
  const level = getMutationLevel(state, 'auto_buyer');
  if (level <= 0) {
    return null;
  }
  if (level === 1) {
    return 1.5;
  }
  if (level === 2) {
    return 0.75;
  }
  return 0.35;
}

export function hasAutoUnlockRoots(state: GameState): boolean {
  return getMutationLevel(state, 'auto_buyer') >= 3;
}

export function hasAutoBreakBarriersMutation(state: GameState): boolean {
  return getMutationLevel(state, 'auto_break_barriers') >= 1;
}

export function getStartingUnlockedRootCount(state: GameState): number {
  if (getMutationLevel(state, 'root_headstart_5') >= 1) {
    return 5;
  }
  if (getMutationLevel(state, 'root_headstart_3') >= 1) {
    return 3;
  }
  return 1;
}

export function getStartingLumen(state: GameState): Decimal {
  const level = getMutationLevel(state, 'root_starting_lumen');
  if (level <= 0) {
    return ZERO;
  }
  return safeDecimal(d(500).mul(Decimal.pow(10, level - 1)));
}

// ================= ACTIONS =================

export function buyMutation(state: GameState, mutationId: MutationId): ActionResult {
  const def = getMutationDefinition(mutationId);
  if (!def) {
    return { ok: false, reason: 'INVALID_MUTATION', state };
  }
  const currentLevel = getMutationLevel(state, mutationId);
  if (currentLevel >= def.maxLevel) {
    return { ok: false, reason: 'MAX_LEVEL', state };
  }
  if (!areMutationPrerequisitesMet(state, mutationId)) {
    return { ok: false, reason: 'PREREQUISITES_NOT_MET', state };
  }
  const cost = getMutationCost(mutationId, currentLevel);
  if (state.meta.pollen.lt(cost)) {
    return { ok: false, reason: 'INSUFFICIENT_POLLEN', state };
  }

  const nextLevel = currentLevel + 1;
  let nextAssigned = state.meta.assignedGuardians;

  // Ensure extra guardian slot arrays are expanded when unlocked.
  if (mutationId === 'trunk_slot_2' && nextAssigned.trunk.length < 2) {
    const trunk = [...nextAssigned.trunk];
    while (trunk.length < 2) {
      trunk.push(null);
    }
    nextAssigned = { ...nextAssigned, trunk };
  } else if (mutationId === 'canopy_slot_2' && nextAssigned.canopy.length < 2) {
    const canopy = [...nextAssigned.canopy];
    while (canopy.length < 2) {
      canopy.push(null);
    }
    nextAssigned = { ...nextAssigned, canopy };
  } else if (mutationId === 'canopy_slot_3' && nextAssigned.canopy.length < 3) {
    const canopy = [...nextAssigned.canopy];
    while (canopy.length < 3) {
      canopy.push(null);
    }
    nextAssigned = { ...nextAssigned, canopy };
  }

  const nextAutoBuyerMode: AutoBuyerMode =
    mutationId === 'auto_buyer' && currentLevel === 0 && state.meta.autoBuyerMode === 'off'
      ? 'bottleneck'
      : state.meta.autoBuyerMode;

  return {
    ok: true,
    costPaid: cost,
    purchasedCount: 1,
    state: {
      ...state,
      meta: {
        ...state.meta,
        pollen: maxDecimal(ZERO, safeDecimal(state.meta.pollen.sub(cost))),
        mutations: {
          ...state.meta.mutations,
          [mutationId]: nextLevel,
        },
        assignedGuardians: nextAssigned,
        autoBuyerMode: nextAutoBuyerMode,
      },
    },
  };
}

export function setAutoBuyerMode(state: GameState, mode: AutoBuyerMode): GameState {
  if (state.meta.autoBuyerMode === mode) {
    return state;
  }
  return {
    ...state,
    meta: {
      ...state.meta,
      autoBuyerMode: mode,
    },
  };
}

export function setAutoBreakBarriersEnabled(
  state: GameState,
  enabled: boolean,
): GameState {
  if (state.meta.autoBreakBarriersEnabled === enabled) {
    return state;
  }
  return {
    ...state,
    meta: {
      ...state.meta,
      autoBreakBarriersEnabled: enabled,
    },
  };
}

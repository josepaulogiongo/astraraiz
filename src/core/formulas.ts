import {
  CONDUIT_STAGE_EXP_PER_10,
  CONDUIT_STAGE_START_LEVEL,
  ROOT_STAGE_EXP_PER_10,
  ROOT_STAGE_START_LEVEL,
} from '../data/balance';
import {
  d,
  Decimal,
  maxDecimal,
  minDecimal,
  ONE,
  safeDecimal,
  ZERO,
} from './decimal';
import {
  getAssignedGuardianEntries,
  getGuardianCanopyLumenMultiplier,
  getGuardianCritMultiplier,
  getGuardianHarmonicBonusAdd,
  getGuardianOfflineEfficiencyBonus,
  getGuardianRootMultiplier,
  getGuardianStarDewMultiplier,
  getGuardianTrunkMultiplier,
} from './guardians';
import {
  getMutationBaseStarDewPerSec,
  getMutationBufferCapMultiplier,
  getMutationCanopyRateMultiplier,
  getMutationCanopyValueMultiplier,
  getMutationHarmonicBonusAdd,
  getMutationHarmonicToleranceAdd,
  getMutationRootMilestoneMultiplier,
  getMutationRootMultiplier,
  getMutationStarDewMultiplier,
  getMutationTrunkMultiplier,
} from './mutations';
import {
  getActivePlanetModifiers,
  getCosmicConduitMultiplier,
  getCosmicGlobalMultiplier,
  getCosmicRootMultiplier,
  getPassiveStellarFlowMultiplier,
  getTranscendenceMultiplier,
} from './planets';
import {
  type BuffTarget,
  type BulkPurchasePreview,
  type BuyMode,
  type FlowSnapshot,
  type GameState,
  type PlanetId,
  type Sector,
} from './types';

export const TOTAL_ROOT_NODES = 30;
export const NODES_PER_BIOME = 5;
export const TOTAL_BIOMES = 6;
export const TOTAL_CANOPY_TIERS = 6;

export const ROOT_UNLOCK_BASE = 15;
export const ROOT_UNLOCK_STEP = 12;
export const BIOME_COST_JUMP = 4;

export const ROOT_UPGRADE_BASE = 10;
export const ROOT_COST_RATIO = 1.135;

export const ROOT_PROD_BASE = 2;
export const ROOT_PROD_STEP = 7.2;
export const BIOME_PROD_JUMP = 8;

export const TRUNK_COST_BASE = 12;
export const TRUNK_COST_RATIO = 1.15;
export const TRUNK_BASE_FLOW = 3.0;
export const TRUNK_EXP_PER_10 = 1.075;

export const CANOPY_COST_BASE = 12;
export const CANOPY_COST_RATIO = 1.15;
export const CANOPY_BASE_FLOW = 3.0;
export const CANOPY_EXP_PER_10 = 1.075;

export const BUFFER_SOFT_CAP_SECONDS = 3600;
export const MIN_BUFFER_CAP = 100;

export const MAX_COST_DISCOUNT = 0.5;

export const BASE_HARMONIC_TOLERANCE = 0.15;
export const IGNIS_HARMONIC_TOLERANCE = 0.1;
export const BASE_HARMONIC_BONUS = 0.2;
export const IGNIS_HARMONIC_MULTIPLIER = 3;

export const BASE_OFFLINE_CAP_SEC = 12 * 3600;
export const MAX_OFFLINE_CAP_SEC = 72 * 3600;
export const BASE_OFFLINE_EFFICIENCY = 0.85;
export const MIN_OFFLINE_EFFICIENCY = 0.1;
export const MAX_OFFLINE_EFFICIENCY = 1.25;

export const POLLEN_MIN_LUMEN = 5e8;
export const POLLEN_BASE_REWARD = 5;
export const POLLEN_EXPONENT = 0.34;
export const POLLEN_PASSIVE_PER_UNIT = 0.08;
export const POLLEN_PASSIVE_SOFTCAP = 1_000;
export const POLLEN_PASSIVE_SOFTCAP_EXP = 0.62;

export const COSMIC_MIN_POLLEN = 1e4;
export const COSMIC_EXPONENT = 0.45;

export const ACHIEVEMENT_BONUS_BASE = 1.03;

export function getBiomeIndex(rootId: number): number {
  const clampedId = Math.max(1, Math.min(TOTAL_ROOT_NODES, Math.floor(rootId)));
  return Math.floor((clampedId - 1) / NODES_PER_BIOME);
}

export function clampDiscount(discount: number): number {
  if (!Number.isFinite(discount)) {
    return 0;
  }
  return Math.max(0, Math.min(MAX_COST_DISCOUNT, discount));
}

export function getMilestoneMultiplier(level: number): Decimal {
  if (!Number.isFinite(level) || level < 10) {
    return ONE;
  }

  let mult = ONE;
  if (level >= 10) {
    mult = mult.mul(2);
  }
  if (level >= 25) {
    mult = mult.mul(2);
  }
  if (level >= 50) {
    mult = mult.mul(3);
  }
  if (level >= 100) {
    mult = mult.mul(4);
    const extraHundreds = Math.floor(level / 100) - 1;
    if (extraHundreds > 0) {
      mult = mult.mul(Decimal.pow(3, extraHundreds));
    }
  }

  return mult;
}

export function getNextMilestoneLevel(level: number): number {
  const safeLevel = Math.max(0, Math.floor(level));
  if (safeLevel < 10) {
    return 10;
  }
  if (safeLevel < 25) {
    return 25;
  }
  if (safeLevel < 50) {
    return 50;
  }
  if (safeLevel < 100) {
    return 100;
  }
  return (Math.floor(safeLevel / 100) + 1) * 100;
}

export function getPreviousMilestoneLevel(level: number): number {
  const safeLevel = Math.max(0, Math.floor(level));
  if (safeLevel < 10) {
    return 0;
  }
  if (safeLevel < 25) {
    return 10;
  }
  if (safeLevel < 50) {
    return 25;
  }
  if (safeLevel < 100) {
    return 50;
  }
  return Math.floor(safeLevel / 100) * 100;
}

export function getMilestoneProgress(level: number): {
  previous: number;
  next: number;
  ratio: number;
} {
  const previous = getPreviousMilestoneLevel(level);
  const next = getNextMilestoneLevel(level);
  const span = next - previous;
  const ratio = span > 0 ? Math.max(0, Math.min(1, (level - previous) / span)) : 1;
  return { previous, next, ratio };
}

export function getRootUnlockCost(rootId: number, costDiscount = 0): Decimal {
  const id = Math.max(1, Math.floor(rootId));
  const biomeIdx = getBiomeIndex(id);
  const discountFactor = 1 - clampDiscount(costDiscount);
  return d(ROOT_UNLOCK_BASE)
    .mul(Decimal.pow(ROOT_UNLOCK_STEP, id - 1))
    .mul(Decimal.pow(BIOME_COST_JUMP, biomeIdx))
    .mul(discountFactor);
}

export function getRootBaseUpgradeCost(rootId: number): Decimal {
  const id = Math.max(1, Math.floor(rootId));
  const biomeIdx = getBiomeIndex(id);
  return d(ROOT_UPGRADE_BASE)
    .mul(Decimal.pow(ROOT_UNLOCK_STEP, id - 1))
    .mul(Decimal.pow(BIOME_COST_JUMP, biomeIdx));
}

export function getRootUpgradeCost(
  rootId: number,
  level: number,
  costDiscount = 0,
  costRatioOverride?: number,
): Decimal {
  const safeLevel = Math.max(1, Math.floor(level));
  const discountFactor = 1 - clampDiscount(costDiscount);
  const ratio = costRatioOverride ?? ROOT_COST_RATIO;
  return getRootBaseUpgradeCost(rootId)
    .mul(Decimal.pow(ratio, safeLevel - 1))
    .mul(discountFactor);
}

export function getTrunkUpgradeCost(
  level: number,
  costDiscount = 0,
  costRatioOverride?: number,
): Decimal {
  const safeLevel = Math.max(1, Math.floor(level));
  const discountFactor = 1 - clampDiscount(costDiscount);
  const ratio = costRatioOverride ?? TRUNK_COST_RATIO;
  return d(TRUNK_COST_BASE)
    .mul(Decimal.pow(ratio, safeLevel - 1))
    .mul(discountFactor);
}

export function getCanopyUpgradeCost(
  level: number,
  costDiscount = 0,
  costRatioOverride?: number,
): Decimal {
  const safeLevel = Math.max(1, Math.floor(level));
  const discountFactor = 1 - clampDiscount(costDiscount);
  const ratio = costRatioOverride ?? CANOPY_COST_RATIO;
  return d(CANOPY_COST_BASE)
    .mul(Decimal.pow(ratio, safeLevel - 1))
    .mul(discountFactor);
}

export function getConduitStageMultiplier(level: number): Decimal {
  const safeLevel = Math.max(0, Math.floor(level));
  if (safeLevel <= CONDUIT_STAGE_START_LEVEL) {
    return ONE;
  }
  return safeDecimal(
    Decimal.pow(CONDUIT_STAGE_EXP_PER_10, (safeLevel - CONDUIT_STAGE_START_LEVEL) / 10),
  );
}

export function getRootStageMultiplier(level: number): Decimal {
  const safeLevel = Math.max(0, Math.floor(level));
  if (safeLevel <= ROOT_STAGE_START_LEVEL) {
    return ONE;
  }
  return safeDecimal(
    Decimal.pow(ROOT_STAGE_EXP_PER_10, (safeLevel - ROOT_STAGE_START_LEVEL) / 10),
  );
}

export function getCanopyTierCost(targetTier: number): Decimal {
  const tier = Math.max(2, Math.min(TOTAL_CANOPY_TIERS, Math.floor(targetTier)));
  return Decimal.pow(10, (tier - 1) * 4).mul(50);
}

export function getGeometricSeriesCost(
  firstCost: Decimal,
  ratio: number,
  count: number,
): Decimal {
  if (count <= 0) {
    return ZERO;
  }
  const safeCost = safeDecimal(firstCost);
  if (safeCost.lte(0)) {
    return ZERO;
  }
  if (count === 1) {
    return safeCost;
  }
  if (ratio === 1) {
    return safeCost.mul(count);
  }
  return safeCost.mul(Decimal.pow(ratio, count).sub(1).div(ratio - 1));
}

export function getMaxAffordableCount(
  budget: Decimal,
  firstCost: Decimal,
  ratio: number,
  maxCount = 1_000_000,
): number {
  const safeBudget = safeDecimal(budget);
  const safeCost = safeDecimal(firstCost);

  if (safeBudget.lte(0) || safeCost.lte(0) || maxCount <= 0) {
    return 0;
  }
  if (safeBudget.lt(safeCost)) {
    return 0;
  }
  if (ratio <= 1) {
    const raw = safeBudget.div(safeCost).floor();
    return raw.gte(maxCount) ? maxCount : Math.max(0, raw.toNumber());
  }

  // O(1) closed-form inverse geometric series using Decimal log math (safe past 1e308).
  const ratioMinusOne = d(ratio - 1);
  const inner = safeBudget.mul(ratioMinusOne).div(safeCost).add(1);
  const lnInner = inner.ln();
  const lnRatio = d(ratio).ln();
  const estimateDec = lnInner.div(lnRatio).floor();

  let count: number;
  if (!estimateDec.isFinite() || estimateDec.isNan() || estimateDec.lte(0)) {
    return 0;
  }
  if (estimateDec.gte(maxCount)) {
    count = maxCount;
  } else {
    count = Math.floor(estimateDec.toNumber());
  }

  // Small bounded boundary correction against floating-point rounding.
  for (let i = 0; i < 2; i += 1) {
    if (count < maxCount) {
      const nextCost = getGeometricSeriesCost(safeCost, ratio, count + 1);
      if (safeBudget.gte(nextCost)) {
        count += 1;
        continue;
      }
    }
    break;
  }

  for (let i = 0; i < 2; i += 1) {
    if (count > 0) {
      const currentCost = getGeometricSeriesCost(safeCost, ratio, count);
      if (safeBudget.lt(currentCost)) {
        count -= 1;
        continue;
      }
    }
    break;
  }

  return count;
}

export function previewBulkPurchase(
  mode: BuyMode,
  currentLevel: number,
  firstCost: Decimal,
  ratio: number,
  budget: Decimal,
): BulkPurchasePreview {
  const safeCost = safeDecimal(firstCost);
  const safeBudget = safeDecimal(budget);

  if (mode === 'max') {
    const count = getMaxAffordableCount(safeBudget, safeCost, ratio);
    if (count <= 0) {
      return {
        count: 0,
        totalCost: ZERO,
        nextSingleCost: safeCost,
        targetLevel: currentLevel,
        canAfford: false,
      };
    }
    return {
      count,
      totalCost: getGeometricSeriesCost(safeCost, ratio, count),
      nextSingleCost: safeCost,
      targetLevel: currentLevel + count,
      canAfford: true,
    };
  }

  let count = 1;
  if (mode === 'x10') {
    count = 10;
  } else if (mode === 'x100') {
    count = 100;
  } else if (mode === 'nextMilestone') {
    count = Math.max(1, getNextMilestoneLevel(currentLevel) - currentLevel);
  }

  const totalCost = getGeometricSeriesCost(safeCost, ratio, count);
  return {
    count,
    totalCost,
    nextSingleCost: safeCost,
    targetLevel: currentLevel + count,
    canAfford: safeBudget.gte(totalCost),
  };
}

export function getRootBaseProduction(rootId: number): Decimal {
  const id = Math.max(1, Math.floor(rootId));
  const biomeIdx = getBiomeIndex(id);
  return d(ROOT_PROD_BASE)
    .mul(Decimal.pow(ROOT_PROD_STEP, id - 1))
    .mul(Decimal.pow(BIOME_PROD_JUMP, biomeIdx));
}

export function getRootProduction(
  rootId: number,
  level: number,
  biomeMult: Decimal = ONE,
  globalMult: Decimal = ONE,
): Decimal {
  if (level <= 0) {
    return ZERO;
  }
  return getRootBaseProduction(rootId)
    .mul(level)
    .mul(getRootStageMultiplier(level))
    .mul(getMilestoneMultiplier(level))
    .mul(biomeMult)
    .mul(globalMult);
}

export function getBuffMultiplier(
  state: GameState,
  target: BuffTarget,
  includeActiveBuffs: boolean,
): Decimal {
  if (!includeActiveBuffs || state.run.activeBuffs.length === 0) {
    return ONE;
  }

  let mult = ONE;
  for (const buff of state.run.activeBuffs) {
    if (buff.target === target && Number.isFinite(buff.multiplier) && buff.multiplier > 0) {
      mult = mult.mul(buff.multiplier);
    }
  }
  return mult;
}

export function getPollenPassiveMultiplier(pollenLifetime: Decimal): Decimal {
  const safePollen = maxDecimal(ZERO, safeDecimal(pollenLifetime));
  if (safePollen.lte(POLLEN_PASSIVE_SOFTCAP)) {
    return ONE.add(safePollen.mul(POLLEN_PASSIVE_PER_UNIT));
  }
  // Smooth continuous taper past 1,000 lifetime Pollen so early Pollen feels super rewarding (+8%/POL)
  // while late-game Planets 2–5 remain balanced and never collapse into runaway singularities.
  const capBonus = d(POLLEN_PASSIVE_SOFTCAP * POLLEN_PASSIVE_PER_UNIT);
  const ratio = safePollen.div(POLLEN_PASSIVE_SOFTCAP);
  return safeDecimal(ONE.add(capBonus.mul(ratio.pow(POLLEN_PASSIVE_SOFTCAP_EXP))));
}

export function getGlobalMultiplier(
  state: GameState,
  includeActiveBuffs = true,
): Decimal {
  const pollenMult = getPollenPassiveMultiplier(state.meta.pollenLifetime);
  const achievementMult = Decimal.pow(
    ACHIEVEMENT_BONUS_BASE,
    state.meta.achievements.length,
  );
  const buffMult = getBuffMultiplier(state, 'global', includeActiveBuffs);
  const symphonyMult = getBuffMultiplier(state, 'symphony', includeActiveBuffs);
  const stellarFlowMult = getPassiveStellarFlowMultiplier(state);
  const cosmicGlobalMult = getCosmicGlobalMultiplier(state);
  const transcendenceMult = getTranscendenceMultiplier(state);
  const challengeMult = state.meta.completedChallenges.includes('speedrun_planet') ? d(1.5) : ONE;
  return safeDecimal(
    pollenMult
      .mul(achievementMult)
      .mul(buffMult)
      .mul(symphonyMult)
      .mul(stellarFlowMult)
      .mul(cosmicGlobalMult)
      .mul(transcendenceMult)
      .mul(challengeMult),
  );
}

function getRootSharedBiomeMultiplier(
  state: GameState,
  includeActiveBuffs: boolean,
): Decimal {
  const rootsBuff = getBuffMultiplier(state, 'roots', includeActiveBuffs);
  const planetMods = getActivePlanetModifiers(state);
  const planetRootMult = d(planetMods.rootMult);
  const orbitalRootMult = state.run.canopyTier >= 5 ? d(2) : ONE;
  const mutationRootMult = getMutationRootMultiplier(state);
  const cosmicRootMult = getCosmicRootMultiplier(state);
  return rootsBuff
    .mul(planetRootMult)
    .mul(orbitalRootMult)
    .mul(mutationRootMult)
    .mul(cosmicRootMult);
}

export function getEffectiveRootProduction(
  state: GameState,
  rootId: number,
  includeActiveBuffs = true,
  levelOverride?: number,
): Decimal {
  const node = state.run.roots[rootId];
  const level = levelOverride ?? (node && node.unlocked ? node.level : 0);
  if (level <= 0) {
    return ZERO;
  }
  const globalMult = getGlobalMultiplier(state, includeActiveBuffs);
  const baseBiomeMult = getRootSharedBiomeMultiplier(state, includeActiveBuffs);
  const biomeId = getBiomeIndex(rootId) + 1;
  const guardianRootMult = getGuardianRootMultiplier(state, biomeId);
  const milestoneBoost = getMutationRootMilestoneMultiplier(state, level);
  return safeDecimal(
    getRootProduction(
      rootId,
      level,
      baseBiomeMult.mul(guardianRootMult).mul(milestoneBoost),
      globalMult,
    ),
  );
}

export function getTotalRootsProduction(
  state: GameState,
  includeActiveBuffs = true,
): Decimal {
  const globalMult = getGlobalMultiplier(state, includeActiveBuffs);
  const baseBiomeMult = getRootSharedBiomeMultiplier(state, includeActiveBuffs);

  let total = ZERO;
  for (let id = 1; id <= TOTAL_ROOT_NODES; id += 1) {
    const node = state.run.roots[id];
    if (!node || !node.unlocked || node.level <= 0) {
      continue;
    }
    const biomeId = getBiomeIndex(id) + 1;
    const guardianRootMult = getGuardianRootMultiplier(state, biomeId);
    const milestoneBoost = getMutationRootMilestoneMultiplier(state, node.level);
    total = total.add(
      getRootProduction(
        id,
        node.level,
        baseBiomeMult.mul(guardianRootMult).mul(milestoneBoost),
        globalMult,
      ),
    );
  }

  return safeDecimal(total);
}

export function getTrunkThroughput(
  state: GameState,
  includeActiveBuffs = true,
): Decimal {
  const level = Math.max(0, Math.floor(state.run.trunkLevel));
  if (level <= 0) {
    return ZERO;
  }

  const globalMult = getGlobalMultiplier(state, includeActiveBuffs);
  const trunkBuff = getBuffMultiplier(state, 'trunk', includeActiveBuffs);
  const guardianTrunkMult = getGuardianTrunkMultiplier(state);
  const mutationTrunkMult = getMutationTrunkMultiplier(state);
  const cosmicConduitMult = getCosmicConduitMultiplier(state);
  const stageMult = getConduitStageMultiplier(level);
  const planetMods = getActivePlanetModifiers(state);
  const planetTrunkDiv = d(planetMods.trunkDiv);

  // Micélio Batedor + Nautilus Osmótico synergy: doubles trunk throughput while both active.
  let synergyMult = ONE;
  if (includeActiveBuffs && state.run.activeBuffs.length > 0) {
    const hasMicelio = state.run.activeBuffs.some((b) => b.source === 'micelio_batedor');
    const hasNautilus = state.run.activeBuffs.some((b) => b.source === 'nautilus_osmotico');
    if (hasMicelio && hasNautilus) {
      synergyMult = d(2);
    }
  }

  return safeDecimal(
    d(TRUNK_BASE_FLOW)
      .mul(level)
      .mul(Decimal.pow(TRUNK_EXP_PER_10, level / 10))
      .mul(stageMult)
      .mul(getMilestoneMultiplier(level))
      .mul(trunkBuff)
      .mul(guardianTrunkMult)
      .mul(mutationTrunkMult)
      .mul(cosmicConduitMult)
      .mul(synergyMult)
      .mul(globalMult)
      .div(planetTrunkDiv),
  );
}

export function getCanopyAltitudeMultiplier(tier: number): Decimal {
  const safeTier = Math.max(1, Math.min(TOTAL_CANOPY_TIERS, Math.floor(tier)));
  return Decimal.pow(4, safeTier - 1);
}

export function getCanopyValueMultiplier(tier: number): Decimal {
  const safeTier = Math.max(1, Math.min(TOTAL_CANOPY_TIERS, Math.floor(tier)));
  return Decimal.pow(1.5, safeTier - 1);
}

export function getCanopyConversionRate(
  state: GameState,
  includeActiveBuffs = true,
): Decimal {
  const level = Math.max(0, Math.floor(state.run.canopyLevel));
  if (level <= 0) {
    return ZERO;
  }

  const globalMult = getGlobalMultiplier(state, includeActiveBuffs);
  const canopyBuff = getBuffMultiplier(state, 'canopy', includeActiveBuffs);
  const altitudeMult = getCanopyAltitudeMultiplier(state.run.canopyTier);
  const mutationCanopyRateMult = getMutationCanopyRateMultiplier(state);
  const cosmicConduitMult = getCosmicConduitMultiplier(state);
  const stageMult = getConduitStageMultiplier(level);
  const planetMods = getActivePlanetModifiers(state);
  const planetCanopyMult = d(planetMods.canopyMult);
  // Canopy Tier 3 (Estratosfera): +15% photosynthesis multiplier per assigned Guardian.
  const stratosphereMult =
    state.run.canopyTier >= 3
      ? d(1 + getAssignedGuardianEntries(state).length * 0.15)
      : ONE;

  return safeDecimal(
    d(CANOPY_BASE_FLOW)
      .mul(level)
      .mul(Decimal.pow(CANOPY_EXP_PER_10, level / 10))
      .mul(stageMult)
      .mul(getMilestoneMultiplier(level))
      .mul(altitudeMult)
      .mul(stratosphereMult)
      .mul(canopyBuff)
      .mul(mutationCanopyRateMult)
      .mul(cosmicConduitMult)
      .mul(planetCanopyMult)
      .mul(globalMult),
  );
}

export function getHarmonicTolerance(planetId: PlanetId): number {
  return planetId === 'ignis' ? IGNIS_HARMONIC_TOLERANCE : BASE_HARMONIC_TOLERANCE;
}

export function detectBottleneck(
  rootRate: Decimal,
  trunkRate: Decimal,
  canopyRate: Decimal,
): Sector {
  // Deterministic tie-break order: roots -> trunk -> canopy.
  if (rootRate.lte(trunkRate) && rootRate.lte(canopyRate)) {
    return 'roots';
  }
  if (trunkRate.lte(canopyRate)) {
    return 'trunk';
  }
  return 'canopy';
}

export function evaluateFlow(
  state: GameState,
  includeActiveBuffs = true,
): FlowSnapshot {
  const rootRate = getTotalRootsProduction(state, includeActiveBuffs);
  let trunkRate = getTrunkThroughput(state, includeActiveBuffs);
  const canopyRate = getCanopyConversionRate(state, includeActiveBuffs);

  // Válvula Abissal active (*Vórtice Ascendente*): matches trunk throughput to rootRate * 1.5.
  if (includeActiveBuffs && state.run.activeBuffs.length > 0) {
    const vortex = state.run.activeBuffs.find((b) => b.target === 'trunk_vortex');
    if (vortex) {
      trunkRate = maxDecimal(trunkRate, safeDecimal(rootRate.mul(vortex.multiplier)));
    }
  }

  const effectiveRate = minDecimal(minDecimal(rootRate, trunkRate), canopyRate);
  const maxRate = maxDecimal(maxDecimal(rootRate, trunkRate), canopyRate);

  let delta = 1;
  if (maxRate.gt(0)) {
    const rawDelta = maxRate.sub(effectiveRate).div(maxRate).toNumber();
    delta = Number.isFinite(rawDelta) ? Math.max(0, Math.min(1, rawDelta)) : 1;
  }

  const planetMods = getActivePlanetModifiers(state);
  const tolerance = planetMods.harmonicTolerance + getMutationHarmonicToleranceAdd(state);
  const isHarmonicResonance = effectiveRate.gt(0) && delta <= tolerance;

  const guardianHarmonicAdd = getGuardianHarmonicBonusAdd(state);
  const mutationHarmonicAdd = getMutationHarmonicBonusAdd(state);
  const challengeHarmonicAdd = state.meta.completedChallenges.includes('strict_harmony') ? 0.5 : 0;
  const harmonicMultiplier = isHarmonicResonance
    ? planetMods.harmonicMultOverride !== null
      ? d(planetMods.harmonicMultOverride + guardianHarmonicAdd + mutationHarmonicAdd + challengeHarmonicAdd)
      : d(1 + BASE_HARMONIC_BONUS + guardianHarmonicAdd + mutationHarmonicAdd + challengeHarmonicAdd)
    : ONE;

  const lumenBuff = getBuffMultiplier(state, 'lumen', includeActiveBuffs);
  const guardianCanopyLumen = getGuardianCanopyLumenMultiplier(state);
  const mutationCanopyValue = getMutationCanopyValueMultiplier(state);
  const critMult = getGuardianCritMultiplier(state, includeActiveBuffs);
  const stellarCrownMult = state.run.canopyTier >= 6 ? d(2.5) : ONE;
  const lumenValue = safeDecimal(
    getCanopyValueMultiplier(state.run.canopyTier)
      .mul(harmonicMultiplier)
      .mul(lumenBuff)
      .mul(guardianCanopyLumen)
      .mul(mutationCanopyValue)
      .mul(critMult)
      .mul(stellarCrownMult),
  );

  const bottleneck = detectBottleneck(rootRate, trunkRate, canopyRate);
  const bufferCapMult = getMutationBufferCapMultiplier(state);
  const subBufferCap = maxDecimal(
    rootRate.mul(BUFFER_SOFT_CAP_SECONDS).mul(bufferCapMult),
    d(MIN_BUFFER_CAP).mul(bufferCapMult),
  );
  const canopyBufferCap = maxDecimal(
    trunkRate.mul(BUFFER_SOFT_CAP_SECONDS).mul(bufferCapMult),
    d(MIN_BUFFER_CAP).mul(bufferCapMult),
  );

  return {
    rootRate,
    trunkRate,
    canopyRate,
    effectiveRate,
    lumenValue,
    bottleneck,
    delta,
    isHarmonicResonance,
    harmonicMultiplier,
    subBufferCap,
    canopyBufferCap,
  };
}

export function getPassiveStarDewRate(state: GameState): Decimal {
  const mutBase = getMutationBaseStarDewPerSec(state);
  if (state.run.canopyTier < 2 && mutBase.lte(0)) {
    return ZERO;
  }
  const tierBase =
    state.run.canopyTier >= 2
      ? Decimal.pow(2.5, state.run.canopyTier - 2)
          .mul(0.1)
          .mul(state.run.canopyTier >= 4 ? d(2) : ONE)
      : ZERO;
  const guardianDewMult = getGuardianStarDewMultiplier(state);
  const mutationDewMult = getMutationStarDewMultiplier(state);
  const planetDewMult = d(getActivePlanetModifiers(state).starDewMult);
  return safeDecimal(
    tierBase.add(mutBase).mul(guardianDewMult).mul(mutationDewMult).mul(planetDewMult),
  );
}

export function getOfflineEfficiency(state: GameState): number {
  const mutLevel = state.meta.mutations['offline_efficiency'] ?? 0;
  const guardianBonus = getGuardianOfflineEfficiencyBonus(state);
  const eff = BASE_OFFLINE_EFFICIENCY + mutLevel * 0.05 + guardianBonus;
  return Math.max(MIN_OFFLINE_EFFICIENCY, Math.min(MAX_OFFLINE_EFFICIENCY, eff));
}

export function getMaxOfflineSeconds(state: GameState): number {
  const mutLevel = state.meta.mutations['offline_cap'] ?? 0;
  const bonusHours = mutLevel * 12;
  return Math.min(MAX_OFFLINE_CAP_SEC, BASE_OFFLINE_CAP_SEC + bonusHours * 3600);
}

export function calculatePollenGain(
  lumenRunTotal: Decimal,
  pollenMult: Decimal = ONE,
): Decimal {
  const safeLumen = safeDecimal(lumenRunTotal);
  const minThreshold = d(POLLEN_MIN_LUMEN);
  if (safeLumen.lt(minThreshold)) {
    return ZERO;
  }
  const safeMult = maxDecimal(ZERO, safeDecimal(pollenMult));
  return safeDecimal(
    safeLumen
      .div(minThreshold)
      .pow(POLLEN_EXPONENT)
      .mul(POLLEN_BASE_REWARD)
      .mul(safeMult)
      .floor(),
  );
}

export function calculateCosmicEssenceGain(
  planetTotalPollen: Decimal,
  planetMult: Decimal = ONE,
  cosMult: Decimal = ONE,
): Decimal {
  const safePollen = safeDecimal(planetTotalPollen);
  const minThreshold = d(COSMIC_MIN_POLLEN);
  if (safePollen.lt(minThreshold)) {
    return ZERO;
  }
  const safePlanetMult = maxDecimal(ZERO, safeDecimal(planetMult));
  const safeCosMult = maxDecimal(ZERO, safeDecimal(cosMult));
  return safeDecimal(
    safePollen
      .div(minThreshold)
      .pow(COSMIC_EXPONENT)
      .mul(safePlanetMult)
      .mul(safeCosMult)
      .floor(),
  );
}

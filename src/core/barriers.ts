import {
  getSkyBarrierById,
  getSoilBarrierById,
  SKY_BARRIERS,
  SOIL_BARRIERS,
} from '../data/barriers';
import { getPlanetDefinition } from '../data/planets';
import { d, formatDecimal, maxDecimal, safeDecimal, ZERO } from './decimal';
import { evaluateFlow } from './formulas';
import { getSoilBarrierDiscount, getSymphonyStatus } from './guardians';
import {
  type ActionResult,
  type BarrierEvaluation,
  type BarrierRequirementCheck,
  type GameState,
} from './types';

function countTotalMutations(state: GameState): number {
  let total = 0;
  for (const value of Object.values(state.meta.mutations)) {
    if (Number.isFinite(value) && value > 0) {
      total += value;
    }
  }
  return total;
}

export function evaluateSoilBarrier(
  state: GameState,
  barrierId: number,
  nowMs = state.lastTickAt,
): BarrierEvaluation {
  const def = getSoilBarrierById(barrierId);
  if (!def) {
    throw new Error(`Unknown soil barrier id: ${barrierId}`);
  }

  const broken = state.run.brokenSoilBarriers.includes(def.id);
  const discount = getSoilBarrierDiscount(state);
  const discountFactor = 1 - discount;
  const discountApplied = discount > 0;

  const planet = getPlanetDefinition(state.meta.activePlanetId);
  const barrierScale = d(planet.barrierCostScale);
  const dewScale = planet.starDewCostScale;
  const lumenCost = d(def.lumenCost).mul(barrierScale).mul(discountFactor);
  const starDewCost = d(def.starDewCost).mul(dewScale).mul(discountFactor).ceil();
  const canAffordLumen = state.run.lumen.gte(lumenCost);
  const canAffordStarDew = state.run.starDew.gte(starDewCost);

  const flow = evaluateFlow(state, true);
  const symphony = getSymphonyStatus(state, nowMs);
  const mutationsCount = countTotalMutations(state);
  const notation = state.settings.notation;
  const requirements: BarrierRequirementCheck[] = [];

  // Requirement 1: Previous biome's last root node must be unlocked.
  requirements.push({
    id: 'root_unlocked',
    labelKey: 'barriers.reqRootUnlocked',
    params: { rootId: def.requiredRootUnlocked },
    met: Boolean(state.run.roots[def.requiredRootUnlocked]?.unlocked),
  });

  if (def.minRootRate !== undefined) {
    const target = d(def.minRootRate).mul(discountFactor);
    requirements.push({
      id: 'root_rate',
      labelKey: 'barriers.reqRootRate',
      params: { value: formatDecimal(target, notation) },
      met: flow.rootRate.gte(target),
    });
  }

  if (def.minResonanceStreakSec !== undefined && def.altEffectiveRate !== undefined) {
    const streakTarget = Math.round(def.minResonanceStreakSec * discountFactor);
    const rateTarget = d(def.altEffectiveRate).mul(discountFactor);
    requirements.push({
      id: 'resonance_or_rate',
      labelKey: 'barriers.reqResonanceOrRate',
      params: { sec: streakTarget, value: formatDecimal(rateTarget, notation) },
      met:
        state.run.harmonicResonanceStreakSec >= streakTarget ||
        flow.effectiveRate.gte(rateTarget),
    });
  }

  if (def.minTrunkLevel !== undefined && def.altTrunkRate !== undefined) {
    const levelTarget = Math.max(1, Math.round(def.minTrunkLevel * discountFactor));
    const rateTarget = d(def.altTrunkRate).mul(discountFactor);
    requirements.push({
      id: 'trunk_pressure',
      labelKey: 'barriers.reqTrunkPressure',
      params: { level: levelTarget, value: formatDecimal(rateTarget, notation) },
      met: state.run.trunkLevel >= levelTarget || flow.trunkRate.gte(rateTarget),
    });
  }

  if (def.requiresSymphonyOrRate !== undefined) {
    const rateTarget = d(def.requiresSymphonyOrRate).mul(discountFactor);
    requirements.push({
      id: 'symphony_or_rate',
      labelKey: 'barriers.reqSymphonyOrRate',
      params: { value: formatDecimal(rateTarget, notation) },
      met: symphony.tier >= 2 || flow.effectiveRate.gte(rateTarget),
    });
  }

  if (def.minMutations !== undefined && def.altEffectiveRate !== undefined) {
    const rateTarget = d(def.altEffectiveRate).mul(discountFactor);
    requirements.push({
      id: 'mutations_or_rate',
      labelKey: 'barriers.reqMutationsOrRate',
      params: { count: def.minMutations, value: formatDecimal(rateTarget, notation) },
      met: mutationsCount >= def.minMutations || flow.effectiveRate.gte(rateTarget),
    });
  }

  const allReqsMet = requirements.every((req) => req.met);
  return {
    kind: 'soil',
    id: def.id,
    broken,
    canBreak: !broken && allReqsMet && canAffordLumen && canAffordStarDew,
    discountApplied,
    lumenCost,
    starDewCost,
    canAffordLumen,
    canAffordStarDew,
    requirements,
  };
}

export function evaluateSkyBarrier(
  state: GameState,
  barrierId: number,
  nowMs = state.lastTickAt,
): BarrierEvaluation {
  const def = getSkyBarrierById(barrierId);
  if (!def) {
    throw new Error(`Unknown sky barrier id: ${barrierId}`);
  }

  const broken =
    state.run.brokenSkyBarriers.includes(def.id) ||
    state.run.canopyTier >= def.gatesCanopyTier;
  const planet = getPlanetDefinition(state.meta.activePlanetId);
  const barrierScale = d(planet.barrierCostScale);
  const dewScale = planet.starDewCostScale;
  const lumenCost = d(def.lumenCost).mul(barrierScale);
  const starDewCost = d(def.starDewCost).mul(dewScale);
  const canAffordLumen = state.run.lumen.gte(lumenCost);
  const canAffordStarDew = state.run.starDew.gte(starDewCost);

  const flow = evaluateFlow(state, true);
  const lumenPerSec = safeDecimal(flow.effectiveRate.mul(flow.lumenValue));
  const symphony = getSymphonyStatus(state, nowMs);
  const mutationsCount = countTotalMutations(state);
  const notation = state.settings.notation;
  const requirements: BarrierRequirementCheck[] = [];

  if (def.minLumenPerSec !== undefined) {
    const target = d(def.minLumenPerSec);
    requirements.push({
      id: 'lumen_rate',
      labelKey: 'barriers.reqLumenRate',
      params: { value: formatDecimal(target, notation) },
      met: lumenPerSec.gte(target),
    });
  }

  if (def.minTrunkRate !== undefined && def.minStarDew !== undefined) {
    const trunkTarget = d(def.minTrunkRate);
    const dewTarget = d(def.minStarDew);
    requirements.push({
      id: 'trunk_and_dew',
      labelKey: 'barriers.reqCanopyDew',
      params: { trunk: formatDecimal(trunkTarget, notation), dew: formatDecimal(dewTarget, notation) },
      met: flow.trunkRate.gte(trunkTarget) && state.run.starDew.gte(dewTarget),
    });
  }

  if (def.requiresSymphonyOrLumenRate !== undefined) {
    const target = d(def.requiresSymphonyOrLumenRate);
    requirements.push({
      id: 'symphony_or_lumen',
      labelKey: 'barriers.reqPeakOrSymphony',
      params: { value: formatDecimal(target, notation) },
      met: symphony.tier >= 2 || lumenPerSec.gte(target),
    });
  }

  if (
    def.minMutations !== undefined &&
    def.minCanopyLevel !== undefined &&
    def.altLumenPerSec !== undefined
  ) {
    const target = d(def.altLumenPerSec);
    requirements.push({
      id: 'radiation',
      labelKey: 'barriers.reqRadiation',
      params: {
        mut: def.minMutations,
        level: def.minCanopyLevel,
        value: formatDecimal(target, notation),
      },
      met:
        mutationsCount >= def.minMutations ||
        state.run.canopyLevel >= def.minCanopyLevel ||
        lumenPerSec.gte(target),
    });
  }

  if (def.requiresHarmonicAndRate !== undefined && def.altEffectiveRate !== undefined) {
    const rateTarget = d(def.requiresHarmonicAndRate);
    const altTarget = d(def.altEffectiveRate);
    requirements.push({
      id: 'balanced_flow',
      labelKey: 'barriers.reqBalancedFlow',
      params: {
        rate: formatDecimal(rateTarget, notation),
        altRate: formatDecimal(altTarget, notation),
      },
      met:
        (flow.isHarmonicResonance && flow.effectiveRate.gte(rateTarget)) ||
        flow.effectiveRate.gte(altTarget),
    });
  }

  const allReqsMet = requirements.every((req) => req.met);
  return {
    kind: 'sky',
    id: def.id,
    broken,
    canBreak: !broken && allReqsMet && canAffordLumen && canAffordStarDew,
    discountApplied: false,
    lumenCost,
    starDewCost,
    canAffordLumen,
    canAffordStarDew,
    requirements,
  };
}

export function breakSoilBarrier(
  state: GameState,
  barrierId: number,
  nowMs = state.lastTickAt,
): ActionResult {
  const def = getSoilBarrierById(barrierId);
  if (!def) {
    return { ok: false, reason: 'INVALID_BARRIER', state };
  }
  const evaluation = evaluateSoilBarrier(state, barrierId, nowMs);
  if (evaluation.broken) {
    return { ok: false, reason: 'ALREADY_BROKEN', state };
  }
  if (!evaluation.requirements.every((r) => r.met)) {
    return { ok: false, reason: 'REQUIREMENTS_NOT_MET', state };
  }
  if (!evaluation.canAffordLumen) {
    return { ok: false, reason: 'INSUFFICIENT_LUMEN', state };
  }
  if (!evaluation.canAffordStarDew) {
    return { ok: false, reason: 'INSUFFICIENT_STAR_DEW', state };
  }

  const everSoil = Array.from(
    new Set([...state.meta.everBrokenSoilBarriers, def.id]),
  ).sort((a, b) => a - b);

  return {
    ok: true,
    costPaid: evaluation.lumenCost,
    state: {
      ...state,
      stats: {
        ...state.stats,
        totalBarriersBroken: state.stats.totalBarriersBroken + 1,
      },
      meta: {
        ...state.meta,
        everBrokenSoilBarriers: everSoil,
      },
      run: {
        ...state.run,
        lumen: maxDecimal(ZERO, safeDecimal(state.run.lumen.sub(evaluation.lumenCost))),
        starDew: maxDecimal(ZERO, safeDecimal(state.run.starDew.sub(evaluation.starDewCost))),
        brokenSoilBarriers: [...state.run.brokenSoilBarriers, def.id],
      },
    },
  };
}

export function breakSkyBarrier(
  state: GameState,
  barrierId: number,
  nowMs = state.lastTickAt,
): ActionResult {
  const def = getSkyBarrierById(barrierId);
  if (!def) {
    return { ok: false, reason: 'INVALID_BARRIER', state };
  }
  if (def.id > 1 && !state.run.brokenSkyBarriers.includes(def.id - 1) && state.run.canopyTier < def.id) {
    return { ok: false, reason: 'PREVIOUS_BARRIER_LOCKED', state };
  }
  const evaluation = evaluateSkyBarrier(state, barrierId, nowMs);
  if (evaluation.broken) {
    return { ok: false, reason: 'ALREADY_BROKEN', state };
  }
  if (!evaluation.requirements.every((r) => r.met)) {
    return { ok: false, reason: 'REQUIREMENTS_NOT_MET', state };
  }
  if (!evaluation.canAffordLumen) {
    return { ok: false, reason: 'INSUFFICIENT_LUMEN', state };
  }
  if (!evaluation.canAffordStarDew) {
    return { ok: false, reason: 'INSUFFICIENT_STAR_DEW', state };
  }

  const nextTier = Math.max(state.run.canopyTier, def.gatesCanopyTier);
  const everSky = Array.from(
    new Set([...state.meta.everBrokenSkyBarriers, def.id]),
  ).sort((a, b) => a - b);

  return {
    ok: true,
    costPaid: evaluation.lumenCost,
    state: {
      ...state,
      stats: {
        ...state.stats,
        highestCanopyTier: Math.max(state.stats.highestCanopyTier, nextTier),
        totalBarriersBroken: state.stats.totalBarriersBroken + 1,
      },
      meta: {
        ...state.meta,
        everBrokenSkyBarriers: everSky,
      },
      run: {
        ...state.run,
        lumen: maxDecimal(ZERO, safeDecimal(state.run.lumen.sub(evaluation.lumenCost))),
        starDew: maxDecimal(ZERO, safeDecimal(state.run.starDew.sub(evaluation.starDewCost))),
        brokenSkyBarriers: [...state.run.brokenSkyBarriers, def.id],
        canopyTier: nextTier,
      },
    },
  };
}

export function getAllBarrierEvaluations(
  state: GameState,
  nowMs = state.lastTickAt,
): { soil: BarrierEvaluation[]; sky: BarrierEvaluation[] } {
  return {
    soil: SOIL_BARRIERS.map((b) => evaluateSoilBarrier(state, b.id, nowMs)),
    sky: SKY_BARRIERS.map((b) => evaluateSkyBarrier(state, b.id, nowMs)),
  };
}

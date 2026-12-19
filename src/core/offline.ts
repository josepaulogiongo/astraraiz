import {
  d,
  type Decimal,
  maxDecimal,
  minDecimal,
  safeDecimal,
  ZERO,
} from './decimal';
import {
  evaluateFlow,
  getMaxOfflineSeconds,
  getOfflineEfficiency,
  getPassiveStarDewRate,
} from './formulas';
import { getStellarBridgeChargeRatePerSec } from './planets';
import { applySoftCap } from './simulation';
import { type GameState, type OfflineProgressReport } from './types';

interface CanopyIntervalResult {
  converted: Decimal;
  nextB2: Decimal;
  drained: Decimal;
}

function solveCanopyInterval(
  b2: Decimal,
  inflow: Decimal,
  canopyRate: Decimal,
  duration: Decimal,
  cap: Decimal,
): CanopyIntervalResult {
  if (duration.lte(0)) {
    return {
      converted: ZERO,
      nextB2: maxDecimal(ZERO, safeDecimal(b2)),
      drained: ZERO,
    };
  }

  const safeB2 = maxDecimal(ZERO, safeDecimal(b2));
  const safeInflow = maxDecimal(ZERO, safeDecimal(inflow));
  const safeCanopy = maxDecimal(ZERO, safeDecimal(canopyRate));

  if (safeInflow.gte(safeCanopy)) {
    const converted = safeDecimal(safeCanopy.mul(duration));
    const surplusAdded = safeDecimal(safeInflow.sub(safeCanopy).mul(duration));
    const nextB2 = applySoftCap(safeB2, safeB2.add(surplusAdded), cap);
    return {
      converted,
      nextB2,
      drained: ZERO,
    };
  }

  const drainRate = safeCanopy.sub(safeInflow);
  const tDrain = drainRate.gt(0)
    ? minDecimal(duration, safeB2.div(drainRate))
    : ZERO;
  const drained = safeDecimal(drainRate.mul(tDrain));
  const converted = safeDecimal(safeInflow.mul(duration).add(drained));
  const nextB2 = maxDecimal(ZERO, safeDecimal(safeB2.sub(drained)));

  return {
    converted,
    nextB2,
    drained,
  };
}

export interface OfflineCalculationResult {
  state: GameState;
  report: OfflineProgressReport;
}

export function calculateOfflineProgress(
  state: GameState,
  elapsedSec: number,
  nowMs?: number,
  overrideMaxOfflineSec?: number,
  overrideEfficiency?: number,
): OfflineCalculationResult {
  const maxOfflineSec =
    overrideMaxOfflineSec !== undefined && Number.isFinite(overrideMaxOfflineSec)
      ? Math.max(0, overrideMaxOfflineSec)
      : getMaxOfflineSeconds(state);
  const efficiency =
    overrideEfficiency !== undefined && Number.isFinite(overrideEfficiency)
      ? Math.max(0, overrideEfficiency)
      : getOfflineEfficiency(state);

  const flow = evaluateFlow(state, false);

  if (!Number.isFinite(elapsedSec) || elapsedSec <= 0) {
    return {
      state,
      report: {
        elapsedSec: Number.isFinite(elapsedSec) ? Math.max(0, elapsedSec) : 0,
        clampedSec: 0,
        maxOfflineSec,
        effectiveRate: flow.effectiveRate,
        drainedSubSap: ZERO,
        drainedCanopySap: ZERO,
        convertedSap: ZERO,
        lumenGained: ZERO,
        starDewGained: ZERO,
        offlineEfficiency: efficiency,
        bottleneck: flow.bottleneck,
        wasHarmonicResonance: flow.isHarmonicResonance,
      },
    };
  }

  const clampedSec = Math.min(elapsedSec, maxOfflineSec);
  const totalDuration = d(clampedSec);

  const P = flow.rootRate;
  const K = flow.trunkRate;
  const C = flow.canopyRate;
  const B1 = maxDecimal(ZERO, safeDecimal(state.run.rawSapBuffer));
  const B2 = maxDecimal(ZERO, safeDecimal(state.run.canopySapBuffer));

  // Step 1: Analytically solve sub-buffer B1 -> trunk outflow in at most 2 linear intervals (O(1)).
  let nextSubSap: Decimal;
  let drainedSubSap = ZERO;
  const intervals: Array<{ duration: Decimal; inflow: Decimal }> = [];

  if (P.gte(K)) {
    const netGain = safeDecimal(P.sub(K).mul(totalDuration));
    nextSubSap = applySoftCap(B1, B1.add(netGain), flow.subBufferCap);
    intervals.push({ duration: totalDuration, inflow: K });
  } else {
    const drainRate1 = K.sub(P);
    const t1 = drainRate1.gt(0)
      ? minDecimal(totalDuration, B1.div(drainRate1))
      : ZERO;
    drainedSubSap = safeDecimal(drainRate1.mul(t1));
    nextSubSap = maxDecimal(ZERO, safeDecimal(B1.sub(drainedSubSap)));

    if (t1.gt(0)) {
      intervals.push({ duration: t1, inflow: K });
    }
    const remaining = safeDecimal(totalDuration.sub(t1));
    if (remaining.gt(0)) {
      intervals.push({ duration: remaining, inflow: P });
    }
  }

  // Step 2: Sequentially propagate those 1-2 piecewise-constant intervals through canopy buffer B2.
  let currentB2 = B2;
  let totalConverted = ZERO;
  let drainedCanopySap = ZERO;

  for (const interval of intervals) {
    const solved = solveCanopyInterval(
      currentB2,
      interval.inflow,
      C,
      interval.duration,
      flow.canopyBufferCap,
    );
    currentB2 = solved.nextB2;
    totalConverted = safeDecimal(totalConverted.add(solved.converted));
    drainedCanopySap = safeDecimal(drainedCanopySap.add(solved.drained));
  }

  const lumenGained = safeDecimal(
    totalConverted.mul(flow.lumenValue).mul(efficiency),
  );
  const starDewGained = safeDecimal(
    getPassiveStarDewRate(state).mul(totalDuration).mul(efficiency),
  );

  const bridgeRate = getStellarBridgeChargeRatePerSec(state);
  const nextBridgeCharge =
    bridgeRate > 0
      ? Math.min(100, state.meta.stellarBridgeCharge + bridgeRate * clampedSec)
      : state.meta.stellarBridgeCharge;

  const nextState: GameState = {
    ...state,
    lastTickAt: nowMs ?? state.lastTickAt + Math.round(elapsedSec * 1000),
    stats: {
      ...state.stats,
      totalPlayTimeSec: state.stats.totalPlayTimeSec + clampedSec,
      totalLumenAllTime: safeDecimal(
        state.stats.totalLumenAllTime.add(lumenGained),
      ),
      peakSapRate: maxDecimal(state.stats.peakSapRate, flow.effectiveRate),
    },
    meta:
      nextBridgeCharge !== state.meta.stellarBridgeCharge
        ? {
            ...state.meta,
            stellarBridgeCharge: nextBridgeCharge,
          }
        : state.meta,
    run: {
      ...state.run,
      lumen: safeDecimal(state.run.lumen.add(lumenGained)),
      lumenRunTotal: safeDecimal(state.run.lumenRunTotal.add(lumenGained)),
      rawSapBuffer: safeDecimal(nextSubSap),
      canopySapBuffer: safeDecimal(currentB2),
      starDew: safeDecimal(state.run.starDew.add(starDewGained)),
      runPlayTimeSec: state.run.runPlayTimeSec + clampedSec,
    },
  };

  return {
    state: nextState,
    report: {
      elapsedSec,
      clampedSec,
      maxOfflineSec,
      effectiveRate: flow.effectiveRate,
      drainedSubSap,
      drainedCanopySap,
      convertedSap: totalConverted,
      lumenGained,
      starDewGained,
      offlineEfficiency: efficiency,
      bottleneck: flow.bottleneck,
      wasHarmonicResonance: flow.isHarmonicResonance,
    },
  };
}

import { stepAutomation } from './automation';
import {
  type Decimal,
  maxDecimal,
  minDecimal,
  safeDecimal,
  ZERO,
} from './decimal';
import { stepWorldEvent } from './events';
import { evaluateFlow, getPassiveStarDewRate } from './formulas';
import { SYMPHONY_WINDOW_MS } from './guardians';
import { getStellarBridgeChargeRatePerSec } from './planets';
import { type GameState } from './types';

export function applySoftCap(
  previousValue: Decimal,
  candidateValue: Decimal,
  cap: Decimal,
): Decimal {
  const safePrev = maxDecimal(ZERO, safeDecimal(previousValue));
  const safeCand = maxDecimal(ZERO, safeDecimal(candidateValue));
  const safeCap = maxDecimal(ZERO, safeDecimal(cap));

  if (safeCand.lte(safeCap)) {
    return safeCand;
  }
  if (safePrev.gt(safeCap)) {
    // Preserve existing surplus (e.g. from bursts/combos), but do not let
    // passive accumulation push it any higher above the soft cap.
    return minDecimal(safePrev, safeCand);
  }
  return safeCap;
}

export function tick(state: GameState, dtSec: number, nowMs?: number): GameState {
  if (!Number.isFinite(dtSec) || dtSec <= 0) {
    return state;
  }

  const activeBuffs =
    nowMs !== undefined
      ? state.run.activeBuffs.filter((buff) => buff.endsAt > nowMs)
      : state.run.activeBuffs;

  const evalState: GameState =
    activeBuffs.length === state.run.activeBuffs.length
      ? state
      : {
          ...state,
          run: {
            ...state.run,
            activeBuffs,
          },
        };

  const flow = evaluateFlow(evalState, true);

  // Stage 1: Roots extract Raw Sap into Underground Buffer.
  const extracted = safeDecimal(flow.rootRate.mul(dtSec));
  const subAvailable = safeDecimal(state.run.rawSapBuffer.add(extracted));

  // Stage 2: Trunk pumps Raw Sap from Underground Buffer to Canopy Buffer.
  const pumpCapacity = safeDecimal(flow.trunkRate.mul(dtSec));
  const pumped = minDecimal(subAvailable, pumpCapacity);
  const rawCandidate = maxDecimal(ZERO, subAvailable.sub(pumped));
  const nextRawSap = applySoftCap(
    state.run.rawSapBuffer,
    rawCandidate,
    flow.subBufferCap,
  );

  // Stage 3: Canopy converts Canopy Buffer Sap into Lumen.
  const canopyAvailable = safeDecimal(state.run.canopySapBuffer.add(pumped));
  const conversionCapacity = safeDecimal(flow.canopyRate.mul(dtSec));
  const converted = minDecimal(canopyAvailable, conversionCapacity);
  const canopyCandidate = maxDecimal(ZERO, canopyAvailable.sub(converted));
  const nextCanopySap = applySoftCap(
    state.run.canopySapBuffer,
    canopyCandidate,
    flow.canopyBufferCap,
  );

  const lumenGained = safeDecimal(converted.mul(flow.lumenValue));
  const starDewGained = safeDecimal(getPassiveStarDewRate(evalState).mul(dtSec));

  const nextHarmonicStreak = flow.isHarmonicResonance
    ? state.run.harmonicResonanceStreakSec + dtSec
    : 0;

  const recentGuardianActivations =
    nowMs !== undefined
      ? evalState.run.recentGuardianActivations.filter(
          (rec) => nowMs - rec.activatedAt <= SYMPHONY_WINDOW_MS,
        )
      : evalState.run.recentGuardianActivations;

  const effectiveNowMs = nowMs ?? state.lastTickAt + Math.round(dtSec * 1000);
  const currentLumenPerSec = safeDecimal(flow.effectiveRate.mul(flow.lumenValue));
  const activePlanet = evalState.meta.activePlanetId;
  const prevRec = evalState.meta.planetRecords[activePlanet];
  const nextBestLps = maxDecimal(prevRec.bestLumenPerSec, currentLumenPerSec);
  const bridgeRate = getStellarBridgeChargeRatePerSec(evalState);
  const nextBridgeCharge =
    bridgeRate > 0
      ? Math.min(100, evalState.meta.stellarBridgeCharge + bridgeRate * dtSec)
      : evalState.meta.stellarBridgeCharge;

  let nextState: GameState = {
    ...evalState,
    lastTickAt: effectiveNowMs,
    stats: {
      ...evalState.stats,
      totalPlayTimeSec: evalState.stats.totalPlayTimeSec + dtSec,
      totalLumenAllTime: safeDecimal(
        evalState.stats.totalLumenAllTime.add(lumenGained),
      ),
      maxHarmonicStreakSec: Math.max(
        evalState.stats.maxHarmonicStreakSec,
        nextHarmonicStreak,
      ),
      peakSapRate: maxDecimal(evalState.stats.peakSapRate, flow.effectiveRate),
    },
    meta:
      nextBridgeCharge !== evalState.meta.stellarBridgeCharge ||
      !nextBestLps.eq(prevRec.bestLumenPerSec)
        ? {
            ...evalState.meta,
            stellarBridgeCharge: nextBridgeCharge,
            planetRecords: !nextBestLps.eq(prevRec.bestLumenPerSec)
              ? {
                  ...evalState.meta.planetRecords,
                  [activePlanet]: {
                    ...prevRec,
                    bestLumenPerSec: nextBestLps,
                  },
                }
              : evalState.meta.planetRecords,
          }
        : evalState.meta,
    run: {
      ...evalState.run,
      lumen: safeDecimal(evalState.run.lumen.add(lumenGained)),
      lumenRunTotal: safeDecimal(evalState.run.lumenRunTotal.add(lumenGained)),
      rawSapBuffer: safeDecimal(nextRawSap),
      canopySapBuffer: safeDecimal(nextCanopySap),
      starDew: safeDecimal(evalState.run.starDew.add(starDewGained)),
      activeBuffs,
      harmonicResonanceStreakSec: nextHarmonicStreak,
      recentGuardianActivations,
      runPlayTimeSec: evalState.run.runPlayTimeSec + dtSec,
    },
  };

  if (nowMs !== undefined) {
    nextState = stepWorldEvent(nextState, dtSec, nowMs);
  }

  nextState = stepAutomation(nextState, dtSec, effectiveNowMs);

  return nextState;
}

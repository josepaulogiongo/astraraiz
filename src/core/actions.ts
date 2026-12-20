import { getSoilBarrierForRoot } from '../data/barriers';
import { d, maxDecimal, minDecimal, safeDecimal, type Decimal } from './decimal';
import {
  CANOPY_COST_RATIO,
  clampDiscount,
  evaluateFlow,
  getCanopyTierCost,
  getCanopyUpgradeCost,
  getEffectiveRootProduction,
  getRootUnlockCost,
  getRootUpgradeCost,
  getTrunkUpgradeCost,
  previewBulkPurchase,
  ROOT_COST_RATIO,
  TOTAL_CANOPY_TIERS,
  TOTAL_ROOT_NODES,
  TRUNK_COST_RATIO,
} from './formulas';
import { getGuardianCostDiscount } from './guardians';
import { getMutationCostDiscount } from './mutations';
import { getActivePlanetModifiers } from './planets';
import { applySoftCap } from './simulation';
import {
  type ActionResult,
  type BulkPurchasePreview,
  type BuyMode,
  type GameState,
} from './types';

const MIN_PULSE_AMOUNT = d(2);
export const TAP_PRODUCTION_SECONDS = 1;
const MIN_TAP_LUMEN = d(1);

/**
 * Direct player tap anywhere on the tree canvas.
 * Awards Lumen immediately so every tap gives visible, gratifying feedback.
 * Scales with current effective LM/s (minimum 1 LM).
 */
export function tapTree(state: GameState): ActionResult {
  const flow = evaluateFlow(state, true);
  const planetMods = getActivePlanetModifiers(state);
  const lumenPerSec = flow.effectiveRate.mul(flow.lumenValue);
  const earned = safeDecimal(
    maxDecimal(
      lumenPerSec.mul(TAP_PRODUCTION_SECONDS).mul(planetMods.tapMult),
      MIN_TAP_LUMEN.mul(planetMods.tapMult),
    ),
  );

  return {
    ok: true,
    amountProduced: earned,
    state: {
      ...state,
      stats: {
        ...state.stats,
        totalManualPulses: state.stats.totalManualPulses + 1,
        totalLumenAllTime: safeDecimal(state.stats.totalLumenAllTime.add(earned)),
      },
      run: {
        ...state.run,
        lumen: safeDecimal(state.run.lumen.add(earned)),
        lumenRunTotal: safeDecimal(state.run.lumenRunTotal.add(earned)),
      },
    },
  };
}

export function pulseRoot(state: GameState, rootId?: number): ActionResult {
  const flow = evaluateFlow(state, true);
  let basePulse = flow.rootRate;

  if (rootId !== undefined) {
    const node = state.run.roots[rootId];
    if (!node || !node.unlocked || node.level <= 0) {
      return {
        ok: false,
        reason: 'ROOT_LOCKED',
        state,
      };
    }
    basePulse = getEffectiveRootProduction(state, rootId, true).mul(1.5);
  }

  const amount = maxDecimal(basePulse, MIN_PULSE_AMOUNT);
  const nextRawSap = applySoftCap(
    state.run.rawSapBuffer,
    state.run.rawSapBuffer.add(amount),
    flow.subBufferCap,
  );

  return {
    ok: true,
    amountProduced: amount,
    state: {
      ...state,
      stats: {
        ...state.stats,
        totalManualPulses: state.stats.totalManualPulses + 1,
      },
      run: {
        ...state.run,
        rawSapBuffer: safeDecimal(nextRawSap),
      },
    },
  };
}

export function pulseTrunk(state: GameState): ActionResult {
  if (state.run.rawSapBuffer.lte(0)) {
    return {
      ok: false,
      reason: 'EMPTY_SUB_BUFFER',
      state,
    };
  }

  const flow = evaluateFlow(state, true);
  const pumpAmount = minDecimal(
    state.run.rawSapBuffer,
    maxDecimal(flow.trunkRate, MIN_PULSE_AMOUNT),
  );

  const nextRawSap = maxDecimal(
    d(0),
    safeDecimal(state.run.rawSapBuffer.sub(pumpAmount)),
  );
  const nextCanopySap = applySoftCap(
    state.run.canopySapBuffer,
    state.run.canopySapBuffer.add(pumpAmount),
    flow.canopyBufferCap,
  );

  return {
    ok: true,
    amountProduced: pumpAmount,
    state: {
      ...state,
      stats: {
        ...state.stats,
        totalManualPulses: state.stats.totalManualPulses + 1,
      },
      run: {
        ...state.run,
        rawSapBuffer: nextRawSap,
        canopySapBuffer: safeDecimal(nextCanopySap),
      },
    },
  };
}

export function pulseCanopy(state: GameState): ActionResult {
  if (state.run.canopySapBuffer.lte(0)) {
    return {
      ok: false,
      reason: 'EMPTY_CANOPY_BUFFER',
      state,
    };
  }

  const flow = evaluateFlow(state, true);
  const converted = minDecimal(
    state.run.canopySapBuffer,
    maxDecimal(flow.canopyRate, MIN_PULSE_AMOUNT),
  );
  const lumenEarned = safeDecimal(converted.mul(flow.lumenValue));
  const nextCanopySap = maxDecimal(
    d(0),
    safeDecimal(state.run.canopySapBuffer.sub(converted)),
  );

  return {
    ok: true,
    amountProduced: lumenEarned,
    state: {
      ...state,
      stats: {
        ...state.stats,
        totalManualPulses: state.stats.totalManualPulses + 1,
        totalLumenAllTime: safeDecimal(
          state.stats.totalLumenAllTime.add(lumenEarned),
        ),
      },
      run: {
        ...state.run,
        lumen: safeDecimal(state.run.lumen.add(lumenEarned)),
        lumenRunTotal: safeDecimal(state.run.lumenRunTotal.add(lumenEarned)),
        canopySapBuffer: nextCanopySap,
      },
    },
  };
}

export function previewRootUpgrade(
  state: GameState,
  rootId: number,
  buyMode: BuyMode,
  costDiscount = 0,
): BulkPurchasePreview {
  const node = state.run.roots[rootId];
  const currentLevel = node ? node.level : 0;
  const totalDiscount = clampDiscount(
    costDiscount +
      getGuardianCostDiscount(state, 'roots', true) +
      getMutationCostDiscount(state, 'roots'),
  );
  const ratio = ROOT_COST_RATIO + getActivePlanetModifiers(state).costRatioAdd;
  const firstCost = getRootUpgradeCost(rootId, Math.max(1, currentLevel), totalDiscount, ratio);
  return previewBulkPurchase(
    buyMode,
    currentLevel,
    firstCost,
    ratio,
    state.run.lumen,
  );
}

export function previewTrunkUpgrade(
  state: GameState,
  buyMode: BuyMode,
  costDiscount = 0,
): BulkPurchasePreview {
  const totalDiscount = clampDiscount(
    costDiscount +
      getGuardianCostDiscount(state, 'trunk', true) +
      getMutationCostDiscount(state, 'trunk'),
  );
  const ratio = TRUNK_COST_RATIO + getActivePlanetModifiers(state).costRatioAdd;
  const firstCost = getTrunkUpgradeCost(state.run.trunkLevel, totalDiscount, ratio);
  return previewBulkPurchase(
    buyMode,
    state.run.trunkLevel,
    firstCost,
    ratio,
    state.run.lumen,
  );
}

export function previewCanopyUpgrade(
  state: GameState,
  buyMode: BuyMode,
  costDiscount = 0,
): BulkPurchasePreview {
  const totalDiscount = clampDiscount(
    costDiscount +
      getGuardianCostDiscount(state, 'canopy', true) +
      getMutationCostDiscount(state, 'canopy'),
  );
  const ratio = CANOPY_COST_RATIO + getActivePlanetModifiers(state).costRatioAdd;
  const firstCost = getCanopyUpgradeCost(state.run.canopyLevel, totalDiscount, ratio);
  return previewBulkPurchase(
    buyMode,
    state.run.canopyLevel,
    firstCost,
    ratio,
    state.run.lumen,
  );
}

export function getEffectiveRootUnlockCost(
  state: GameState,
  rootId: number,
  costDiscount = 0,
): Decimal {
  const totalDiscount = clampDiscount(
    costDiscount +
      getGuardianCostDiscount(state, 'roots', true) +
      getMutationCostDiscount(state, 'roots'),
  );
  return getRootUnlockCost(rootId, totalDiscount);
}

export function unlockRoot(
  state: GameState,
  rootId: number,
  costDiscount = 0,
  enforceBarrier = true,
): ActionResult {
  if (!Number.isInteger(rootId) || rootId < 1 || rootId > TOTAL_ROOT_NODES) {
    return {
      ok: false,
      reason: 'INVALID_ROOT_ID',
      state,
    };
  }

  const node = state.run.roots[rootId];
  if (node?.unlocked) {
    return {
      ok: false,
      reason: 'ALREADY_UNLOCKED',
      state,
    };
  }

  if (rootId > 1 && !state.run.roots[rootId - 1]?.unlocked) {
    return {
      ok: false,
      reason: 'PREVIOUS_ROOT_LOCKED',
      state,
    };
  }

  if (enforceBarrier) {
    const barrier = getSoilBarrierForRoot(rootId);
    if (barrier && !state.run.brokenSoilBarriers.includes(barrier.id)) {
      return {
        ok: false,
        reason: 'SOIL_BARRIER_LOCKED',
        state,
      };
    }
  }

  const cost = getEffectiveRootUnlockCost(state, rootId, costDiscount);
  if (state.run.lumen.lt(cost)) {
    return {
      ok: false,
      reason: 'INSUFFICIENT_LUMEN',
      state,
    };
  }

  return {
    ok: true,
    purchasedCount: 1,
    costPaid: cost,
    state: {
      ...state,
      stats: {
        ...state.stats,
        highestRootUnlocked: Math.max(state.stats.highestRootUnlocked, rootId),
      },
      run: {
        ...state.run,
        lumen: maxDecimal(d(0), safeDecimal(state.run.lumen.sub(cost))),
        roots: {
          ...state.run.roots,
          [rootId]: {
            id: rootId,
            unlocked: true,
            level: 1,
          },
        },
      },
    },
  };
}

export function upgradeRoot(
  state: GameState,
  rootId: number,
  buyMode: BuyMode = 'x1',
  costDiscount = 0,
): ActionResult {
  if (!Number.isInteger(rootId) || rootId < 1 || rootId > TOTAL_ROOT_NODES) {
    return {
      ok: false,
      reason: 'INVALID_ROOT_ID',
      state,
    };
  }

  const node = state.run.roots[rootId];
  if (!node || !node.unlocked) {
    return {
      ok: false,
      reason: 'ROOT_LOCKED',
      state,
    };
  }

  const preview = previewRootUpgrade(state, rootId, buyMode, costDiscount);
  if (!preview.canAfford || preview.count <= 0) {
    return {
      ok: false,
      reason: 'INSUFFICIENT_LUMEN',
      state,
    };
  }

  return {
    ok: true,
    purchasedCount: preview.count,
    costPaid: preview.totalCost,
    state: {
      ...state,
      run: {
        ...state.run,
        lumen: maxDecimal(
          d(0),
          safeDecimal(state.run.lumen.sub(preview.totalCost)),
        ),
        roots: {
          ...state.run.roots,
          [rootId]: {
            ...node,
            level: preview.targetLevel,
          },
        },
      },
    },
  };
}

export function upgradeTrunk(
  state: GameState,
  buyMode: BuyMode = 'x1',
  costDiscount = 0,
): ActionResult {
  const preview = previewTrunkUpgrade(state, buyMode, costDiscount);
  if (!preview.canAfford || preview.count <= 0) {
    return {
      ok: false,
      reason: 'INSUFFICIENT_LUMEN',
      state,
    };
  }

  return {
    ok: true,
    purchasedCount: preview.count,
    costPaid: preview.totalCost,
    state: {
      ...state,
      run: {
        ...state.run,
        lumen: maxDecimal(
          d(0),
          safeDecimal(state.run.lumen.sub(preview.totalCost)),
        ),
        trunkLevel: preview.targetLevel,
      },
    },
  };
}

export function upgradeCanopy(
  state: GameState,
  buyMode: BuyMode = 'x1',
  costDiscount = 0,
): ActionResult {
  const preview = previewCanopyUpgrade(state, buyMode, costDiscount);
  if (!preview.canAfford || preview.count <= 0) {
    return {
      ok: false,
      reason: 'INSUFFICIENT_LUMEN',
      state,
    };
  }

  return {
    ok: true,
    purchasedCount: preview.count,
    costPaid: preview.totalCost,
    state: {
      ...state,
      run: {
        ...state.run,
        lumen: maxDecimal(
          d(0),
          safeDecimal(state.run.lumen.sub(preview.totalCost)),
        ),
        canopyLevel: preview.targetLevel,
      },
    },
  };
}

export function advanceCanopyTier(state: GameState, enforceBarrier = false): ActionResult {
  if (state.run.canopyTier >= TOTAL_CANOPY_TIERS) {
    return {
      ok: false,
      reason: 'MAX_CANOPY_TIER',
      state,
    };
  }

  if (enforceBarrier && !state.run.brokenSkyBarriers.includes(state.run.canopyTier)) {
    return {
      ok: false,
      reason: 'SKY_BARRIER_LOCKED',
      state,
    };
  }

  const nextTier = state.run.canopyTier + 1;
  const cost = getCanopyTierCost(nextTier);
  if (state.run.lumen.lt(cost)) {
    return {
      ok: false,
      reason: 'INSUFFICIENT_LUMEN',
      state,
    };
  }

  return {
    ok: true,
    purchasedCount: 1,
    costPaid: cost,
    state: {
      ...state,
      stats: {
        ...state.stats,
        highestCanopyTier: Math.max(state.stats.highestCanopyTier, nextTier),
      },
      run: {
        ...state.run,
        lumen: maxDecimal(d(0), safeDecimal(state.run.lumen.sub(cost))),
        canopyTier: nextTier,
      },
    },
  };
}

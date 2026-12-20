import {
  previewCanopyUpgrade,
  previewRootUpgrade,
  previewTrunkUpgrade,
  unlockRoot,
  upgradeCanopy,
  upgradeRoot,
  upgradeTrunk,
} from './actions';
import {
  breakSkyBarrier,
  breakSoilBarrier,
  evaluateSkyBarrier,
  evaluateSoilBarrier,
} from './barriers';
import { d, maxDecimal, ZERO, type Decimal } from './decimal';
import {
  evaluateFlow,
  getEffectiveRootProduction,
  TOTAL_ROOT_NODES,
} from './formulas';
import {
  getAutoBuyerIntervalSec,
  hasAutoBreakBarriersMutation,
  hasAutoUnlockRoots,
} from './mutations';
import { pollinate, previewPollination } from './prestige';
import type { GameState } from './types';

function tryAutoPollinate(state: GameState, nowMs: number): GameState {
  if (
    !state.meta.autoPollinateEnabled ||
    !state.meta.completedPlanets.includes('vespera')
  ) {
    return state;
  }
  const preview = previewPollination(state);
  if (!preview.canPollinate) {
    return state;
  }
  const threshold = maxDecimal(
    d(1),
    state.meta.pollenLifetime.mul(Math.max(1, state.meta.autoPollinateMultiplier)),
  );
  if (preview.pollenGain.gte(threshold)) {
    const res = pollinate(state, nowMs);
    if (res.ok) {
      return res.state;
    }
  }
  return state;
}

function tryAutoBreakBarriers(state: GameState, nowMs: number): GameState {
  if (!hasAutoBreakBarriersMutation(state) || !state.meta.autoBreakBarriersEnabled) {
    return state;
  }

  let current = state;

  for (const soilId of current.meta.everBrokenSoilBarriers) {
    if (!current.run.brokenSoilBarriers.includes(soilId)) {
      const ev = evaluateSoilBarrier(current, soilId, nowMs);
      if (ev.canBreak) {
        const res = breakSoilBarrier(current, soilId, nowMs);
        if (res.ok) {
          current = res.state;
        }
      }
    }
  }

  for (const skyId of current.meta.everBrokenSkyBarriers) {
    if (!current.run.brokenSkyBarriers.includes(skyId)) {
      const ev = evaluateSkyBarrier(current, skyId, nowMs);
      if (ev.canBreak) {
        const res = breakSkyBarrier(current, skyId, nowMs);
        if (res.ok) {
          current = res.state;
        }
      }
    }
  }

  return current;
}

function buyBestRootInBottleneckMode(state: GameState): GameState {
  let bestRootId: number | null = null;
  let bestScore = ZERO;

  for (let id = 1; id <= TOTAL_ROOT_NODES; id += 1) {
    const node = state.run.roots[id];
    if (!node || !node.unlocked) {
      continue;
    }
    const preview = previewRootUpgrade(state, id, 'x1');
    if (!preview.canAfford || preview.totalCost.lte(0)) {
      continue;
    }
    const currentProd = getEffectiveRootProduction(state, id, true);
    const nextProd = getEffectiveRootProduction(state, id, true, node.level + 1);
    const marginalGain = maxDecimal(ZERO, nextProd.sub(currentProd));
    const score = marginalGain.div(preview.totalCost);
    if (bestRootId === null || score.gt(bestScore)) {
      bestRootId = id;
      bestScore = score;
    }
  }

  if (bestRootId === null) {
    return state;
  }
  const res = upgradeRoot(state, bestRootId, 'x1');
  return res.ok ? res.state : state;
}

function buyCheapestUpgrade(state: GameState): GameState {
  type Candidate =
    | { kind: 'trunk'; cost: Decimal }
    | { kind: 'canopy'; cost: Decimal }
    | { kind: 'root'; rootId: number; cost: Decimal };

  let best: Candidate | null = null;

  const trunkPreview = previewTrunkUpgrade(state, 'x1');
  if (trunkPreview.canAfford) {
    best = { kind: 'trunk', cost: trunkPreview.totalCost };
  }

  const canopyPreview = previewCanopyUpgrade(state, 'x1');
  if (canopyPreview.canAfford && (!best || canopyPreview.totalCost.lt(best.cost))) {
    best = { kind: 'canopy', cost: canopyPreview.totalCost };
  }

  for (let id = 1; id <= TOTAL_ROOT_NODES; id += 1) {
    const node = state.run.roots[id];
    if (!node || !node.unlocked) {
      continue;
    }
    const rootPreview = previewRootUpgrade(state, id, 'x1');
    if (rootPreview.canAfford && (!best || rootPreview.totalCost.lt(best.cost))) {
      best = { kind: 'root', rootId: id, cost: rootPreview.totalCost };
    }
  }

  if (!best) {
    return state;
  }

  if (best.kind === 'trunk') {
    const res = upgradeTrunk(state, 'x1');
    return res.ok ? res.state : state;
  }
  if (best.kind === 'canopy') {
    const res = upgradeCanopy(state, 'x1');
    return res.ok ? res.state : state;
  }
  const res = upgradeRoot(state, best.rootId, 'x1');
  return res.ok ? res.state : state;
}

function tryAutoUnlockNextRoot(state: GameState): GameState {
  if (!hasAutoUnlockRoots(state)) {
    return state;
  }
  for (let id = 2; id <= TOTAL_ROOT_NODES; id += 1) {
    if (!state.run.roots[id]?.unlocked) {
      const res = unlockRoot(state, id, 0, true);
      return res.ok ? res.state : state;
    }
  }
  return state;
}

export function stepAutomation(
  state: GameState,
  dtSec: number,
  nowMs: number,
): GameState {
  let current = tryAutoBreakBarriers(state, nowMs);
  current = tryAutoPollinate(current, nowMs);

  const intervalSec = getAutoBuyerIntervalSec(current);
  if (intervalSec === null || current.meta.autoBuyerMode === 'off') {
    if (current.run.autoBuyerAccumulatorSec !== 0) {
      return {
        ...current,
        run: {
          ...current.run,
          autoBuyerAccumulatorSec: 0,
        },
      };
    }
    return current;
  }

  let acc = current.run.autoBuyerAccumulatorSec + dtSec;
  if (acc < intervalSec) {
    return {
      ...current,
      run: {
        ...current.run,
        autoBuyerAccumulatorSec: acc,
      },
    };
  }

  // Cap purchases per tick to avoid runaway CPU spikes on long pauses.
  const maxPurchasesThisTick = 5;
  let purchases = 0;

  while (acc >= intervalSec && purchases < maxPurchasesThisTick) {
    acc -= intervalSec;
    purchases += 1;

    const afterUnlock = tryAutoUnlockNextRoot(current);
    if (afterUnlock !== current) {
      current = afterUnlock;
      continue;
    }

    if (current.meta.autoBuyerMode === 'bottleneck') {
      const flow = evaluateFlow(current, true);
      if (flow.bottleneck === 'trunk') {
        const res = upgradeTrunk(current, 'x1');
        if (res.ok) {
          current = res.state;
        }
      } else if (flow.bottleneck === 'canopy') {
        const res = upgradeCanopy(current, 'x1');
        if (res.ok) {
          current = res.state;
        }
      } else {
        current = buyBestRootInBottleneckMode(current);
      }
    } else if (current.meta.autoBuyerMode === 'cheapest') {
      current = buyCheapestUpgrade(current);
    }
  }

  if (acc > intervalSec) {
    acc = 0;
  }

  return {
    ...current,
    run: {
      ...current.run,
      autoBuyerAccumulatorSec: acc,
    },
  };
}

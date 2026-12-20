import { describe, expect, it } from 'vitest';
import {
  advanceCanopyTier,
  pulseCanopy,
  pulseRoot,
  pulseTrunk,
  TAP_PRODUCTION_SECONDS,
  tapTree,
  unlockRoot,
  upgradeCanopy,
  upgradeRoot,
  upgradeTrunk,
} from '../actions';
import { d, ZERO } from '../decimal';
import { evaluateFlow, getCanopyTierCost, getRootUnlockCost } from '../formulas';
import { createInitialGameState } from '../types';

describe('actions', () => {
  it('supports tactile pulse loop from empty initial buffers', () => {
    const start = createInitialGameState();

    expect(pulseTrunk(start).ok).toBe(false);
    expect(pulseCanopy(start).ok).toBe(false);

    const afterRoot = pulseRoot(start, 1);
    expect(afterRoot.ok).toBe(true);
    expect(afterRoot.state.run.rawSapBuffer.gt(ZERO)).toBe(true);

    const afterTrunk = pulseTrunk(afterRoot.state);
    expect(afterTrunk.ok).toBe(true);
    expect(afterTrunk.state.run.canopySapBuffer.gt(ZERO)).toBe(true);

    const afterCanopy = pulseCanopy(afterTrunk.state);
    expect(afterCanopy.ok).toBe(true);
    expect(afterCanopy.state.run.lumen.gt(ZERO)).toBe(true);
    expect(afterCanopy.state.stats.totalLumenAllTime.gt(ZERO)).toBe(true);
  });

  it('tapTree awards Lumen directly with minimum 1 LM and scales with effective production', () => {
    const start = createInitialGameState();
    const res1 = tapTree(start);
    expect(res1.ok).toBe(true);
    expect(res1.amountProduced?.gte(d(1))).toBe(true);
    expect(res1.state.run.lumen.eq(res1.amountProduced!)).toBe(true);
    expect(res1.state.run.lumenRunTotal.eq(res1.amountProduced!)).toBe(true);
    expect(res1.state.stats.totalLumenAllTime.eq(res1.amountProduced!)).toBe(true);
    expect(res1.state.stats.totalManualPulses).toBe(1);

    const rich = {
      ...start,
      run: {
        ...start.run,
        lumen: d(1e9),
        trunkLevel: 10,
        canopyLevel: 10,
        roots: {
          ...start.run.roots,
          1: { id: 1, unlocked: true, level: 25 },
        },
      },
    };
    const flow = evaluateFlow(rich, true);
    const expected = flow.effectiveRate.mul(flow.lumenValue).mul(TAP_PRODUCTION_SECONDS);
    const res2 = tapTree(rich);
    expect(res2.ok).toBe(true);
    expect(res2.amountProduced?.eq(expected)).toBe(true);
    expect(res2.state.run.lumen.eq(rich.run.lumen.add(expected))).toBe(true);
  });

  it('enforces sequential root unlocks and Lumen cost deduction', () => {
    const start = createInitialGameState();
    expect(unlockRoot(start, 3).reason).toBe('PREVIOUS_ROOT_LOCKED');
    expect(unlockRoot(start, 2).reason).toBe('INSUFFICIENT_LUMEN');
    expect(unlockRoot(start, 1).reason).toBe('ALREADY_UNLOCKED');

    const cost2 = getRootUnlockCost(2);
    const funded = { ...start, run: { ...start.run, lumen: cost2 } };
    const unlocked = unlockRoot(funded, 2);
    expect(unlocked.ok).toBe(true);
    expect(unlocked.state.run.roots[2].unlocked).toBe(true);
    expect(unlocked.state.run.roots[2].level).toBe(1);
    expect(unlocked.state.run.lumen.eq(ZERO)).toBe(true);
  });

  it('upgrades roots, trunk and canopy across x1, x10, nextMilestone and max', () => {
    const rich = {
      ...createInitialGameState(),
      run: { ...createInitialGameState().run, lumen: d(1e9) },
    };

    const r1 = upgradeRoot(rich, 1, 'x1');
    expect(r1.ok).toBe(true);
    expect(r1.state.run.roots[1].level).toBe(2);

    const rMilestone = upgradeRoot(r1.state, 1, 'nextMilestone');
    expect(rMilestone.ok).toBe(true);
    expect(rMilestone.state.run.roots[1].level).toBe(10);

    const t10 = upgradeTrunk(rMilestone.state, 'x10');
    expect(t10.ok).toBe(true);
    expect(t10.state.run.trunkLevel).toBe(11);

    const cMax = upgradeCanopy(t10.state, 'max');
    expect(cMax.ok).toBe(true);
    expect(cMax.state.run.canopyLevel).toBeGreaterThan(10);
    expect(cMax.state.run.lumen.gte(ZERO)).toBe(true);
  });

  it('advances canopy tier up to tier 6 and rejects beyond', () => {
    let state = {
      ...createInitialGameState(),
      run: { ...createInitialGameState().run, lumen: d(1e30) },
    };

    expect(advanceCanopyTier(createInitialGameState()).reason).toBe('INSUFFICIENT_LUMEN');

    for (let nextTier = 2; nextTier <= 6; nextTier += 1) {
      const res = advanceCanopyTier(state);
      expect(res.ok).toBe(true);
      expect(res.state.run.canopyTier).toBe(nextTier);
      expect(res.costPaid?.eq(getCanopyTierCost(nextTier))).toBe(true);
      state = res.state;
    }

    expect(advanceCanopyTier(state).reason).toBe('MAX_CANOPY_TIER');
  });

  it('gates biome transitions behind Soil Barriers and Canopy Tiers when enforceBarrier=true', () => {
    const start = createInitialGameState();
    const roots1to5 = { ...start.run.roots };
    for (let i = 1; i <= 5; i += 1) {
      roots1to5[i] = { id: i, unlocked: true, level: 1 };
    }
    const funded = {
      ...start,
      run: {
        ...start.run,
        lumen: d(1e20),
        roots: roots1to5,
      },
    };

    expect(unlockRoot(funded, 6, 0, true).reason).toBe('SOIL_BARRIER_LOCKED');
    expect(advanceCanopyTier(funded, true).reason).toBe('SKY_BARRIER_LOCKED');

    const withBarriersBroken = {
      ...funded,
      run: {
        ...funded.run,
        brokenSoilBarriers: [1],
        brokenSkyBarriers: [1],
      },
    };
    expect(unlockRoot(withBarriersBroken, 6, 0, true).ok).toBe(true);
    expect(advanceCanopyTier(withBarriersBroken, true).ok).toBe(true);
  });
});

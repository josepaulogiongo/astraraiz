import { describe, expect, it } from 'vitest';
import { getEffectiveRootUnlockCost } from '../actions';
import { d, Decimal } from '../decimal';
import { getRootUnlockCost } from '../formulas';
import {
  formatMultiplierBonus,
  getNextPlayerGoal,
  pickSmartRootId,
  previewRootRateGain,
} from '../recommendations';
import { createInitialGameState, type GameState } from '../types';

describe('recommendations & safe UI formatting helpers', () => {
  it('formats small and astronomical multipliers without ever producing Infinity%', () => {
    expect(formatMultiplierBonus(d(1.4), 'short')).toBe('+40%');
    expect(formatMultiplierBonus(d(5), 'short')).toBe('+400%');
    expect(formatMultiplierBonus(d(12.5), 'short')).toBe('×12,5');
    const astro = formatMultiplierBonus(new Decimal('1e420'), 'short');
    expect(astro).not.toContain('Infinity');
    expect(astro).not.toContain('NaN');
    expect(astro.startsWith('×')).toBe(true);
  });

  it('picks smart root safely using Decimal math even past 1e308', () => {
    const base = createInitialGameState(1000);
    const roots = { ...base.run.roots };
    for (let i = 1; i <= 30; i += 1) {
      roots[i] = { id: i, unlocked: true, level: 25 };
    }
    const hugeState: GameState = {
      ...base,
      run: {
        ...base.run,
        lumen: new Decimal('1e450'),
        roots,
      },
    };
    const picked = pickSmartRootId(hugeState, 'max');
    expect(picked).toBeGreaterThanOrEqual(1);
    expect(picked).toBeLessThanOrEqual(30);
    expect(previewRootRateGain(hugeState, picked, 10).gt(0)).toBe(true);
  });

  it('computes effective root unlock cost identically with mutation discounts', () => {
    const base = createInitialGameState(1000);
    const discounted: GameState = {
      ...base,
      meta: {
        ...base.meta,
        mutations: { root_cost_reduction: 4 }, // 20% discount
      },
    };
    const raw = getRootUnlockCost(2);
    const eff = getEffectiveRootUnlockCost(discounted, 2);
    expect(eff.div(raw).toNumber()).toBeCloseTo(0.8, 6);
  });

  it('guides the player intuitively through next goals from minute 0 to planet awakening', () => {
    const start = createInitialGameState(1000);
    const g0 = getNextPlayerGoal(start, 1000);
    expect(g0.kind).toBe('progress_root');
    expect(g0.id).toBe(2);
    expect(g0.actionable).toBe(false);

    const canBuyRoot2: GameState = {
      ...start,
      run: { ...start.run, lumen: d(200) },
    };
    const g1 = getNextPlayerGoal(canBuyRoot2, 1000);
    expect(g1.kind).toBe('unlock_root');
    expect(g1.id).toBe(2);
    expect(g1.actionable).toBe(true);

    const canPollinateState: GameState = {
      ...start,
      run: {
        ...start.run,
        lumen: d(10),
        lumenRunTotal: d(6e8),
      },
    };
    const gPoll = getNextPlayerGoal(canPollinateState, 1000);
    expect(gPoll.kind).toBe('pollinate');
    expect(gPoll.actionable).toBe(true);
    expect(gPoll.amount?.gte(5)).toBe(true);
  });
});

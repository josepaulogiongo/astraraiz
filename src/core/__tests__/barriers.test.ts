import { describe, expect, it } from 'vitest';
import { SKY_BARRIERS, SOIL_BARRIERS } from '../../data/barriers';
import {
  breakSkyBarrier,
  breakSoilBarrier,
  evaluateSkyBarrier,
  evaluateSoilBarrier,
} from '../barriers';
import { d } from '../decimal';
import { createInitialGameState } from '../types';

describe('strategic barriers (10 total, zero artificial timers)', () => {
  it('defines 5 soil barriers and 5 sky barriers', () => {
    expect(SOIL_BARRIERS).toHaveLength(5);
    expect(SKY_BARRIERS).toHaveLength(5);
  });

  it('evaluates and breaks Soil Barrier 1 (Laje Calcária) and applies Tatu-Cristal 25% discount', () => {
    const base = createInitialGameState(1000);
    expect(evaluateSoilBarrier(base, 1).canBreak).toBe(false);

    const readyRoots = { ...base.run.roots };
    for (let i = 1; i <= 5; i += 1) {
      readyRoots[i] = { id: i, unlocked: true, level: 25 };
    }
    const funded = {
      ...base,
      run: {
        ...base.run,
        lumen: d(1e9),
        roots: readyRoots,
      },
    };
    const normalEval = evaluateSoilBarrier(funded, 1);
    expect(normalEval.canBreak).toBe(true);

    const discountedState = {
      ...funded,
      run: {
        ...funded.run,
        activeBuffs: [
          {
            id: 'tatu',
            source: 'tatu_cristal',
            target: 'barrier_discount' as const,
            multiplier: 0.25,
            endsAt: 999999,
          },
        ],
      },
    };
    const discountedEval = evaluateSoilBarrier(discountedState, 1);
    expect(discountedEval.discountApplied).toBe(true);
    expect(discountedEval.lumenCost.div(normalEval.lumenCost).toNumber()).toBeCloseTo(0.75, 5);

    const broken = breakSoilBarrier(funded, 1);
    expect(broken.ok).toBe(true);
    expect(broken.state.run.brokenSoilBarriers).toContain(1);
    expect(breakSoilBarrier(broken.state, 1).reason).toBe('ALREADY_BROKEN');
  });

  it('evaluates and breaks Sky Barriers advancing canopy tiers cleanly', () => {
    const base = createInitialGameState(1000);
    expect(evaluateSkyBarrier(base, 1).canBreak).toBe(false);

    const ready = {
      ...base,
      run: {
        ...base.run,
        lumen: d(1e30),
        starDew: d(500),
        roots: {
          ...base.run.roots,
          1: { id: 1, unlocked: true, level: 300 },
        },
        trunkLevel: 200,
        canopyLevel: 200,
      },
    };

    const s1 = breakSkyBarrier(ready, 1);
    expect(s1.ok).toBe(true);
    expect(s1.state.run.canopyTier).toBe(2);

    const s2 = breakSkyBarrier(s1.state, 2);
    expect(s2.ok).toBe(true);
    expect(s2.state.run.canopyTier).toBe(3);

    // Sky Barrier 3 accepts either active Symphony OR >= 1e10 LM/s.
    const withSymphony = {
      ...s2.state,
      run: {
        ...s2.state.run,
        activeBuffs: [
          {
            id: 'symphony_combo',
            source: 'symphony',
            target: 'symphony' as const,
            multiplier: 1.5,
            endsAt: s2.state.lastTickAt + 30_000,
          },
        ],
      },
    };
    const s3 = breakSkyBarrier(withSymphony, 3);
    expect(s3.ok).toBe(true);
    expect(s3.state.run.canopyTier).toBe(4);
  });
});

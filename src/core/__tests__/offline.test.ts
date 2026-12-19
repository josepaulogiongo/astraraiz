import { describe, expect, it } from 'vitest';
import { d, isValidDecimal } from '../decimal';
import { BASE_OFFLINE_CAP_SEC, MAX_OFFLINE_CAP_SEC } from '../formulas';
import { calculateOfflineProgress } from '../offline';
import { tick } from '../simulation';
import { createInitialGameState, type GameState } from '../types';

function makeRateState(p: number, k: number, c: number, b1: number, b2: number): GameState {
  const base = createInitialGameState(0);
  return {
    ...base,
    run: {
      ...base.run,
      rawSapBuffer: d(b1),
      canopySapBuffer: d(b2),
      roots: { ...base.run.roots, 1: { id: 1, unlocked: true, level: p } },
      trunkLevel: k,
      canopyLevel: c,
    },
  };
}

describe('offline O(1) solver', () => {
  it('computes 12h default cap and clamps excess duration unless mutated up to 72h', () => {
    const base = createInitialGameState(0);
    const res12 = calculateOfflineProgress(base, 12 * 3600);
    const res24 = calculateOfflineProgress(base, 24 * 3600);

    expect(res12.report.clampedSec).toBe(BASE_OFFLINE_CAP_SEC);
    expect(res24.report.clampedSec).toBe(BASE_OFFLINE_CAP_SEC);
    expect(res24.report.lumenGained.eq(res12.report.lumenGained)).toBe(true);
    expect(res12.report.offlineEfficiency).toBeCloseTo(0.85, 6);

    // Mutation unlocks 72h offline cap (+5 * 12h = +60h -> 72h).
    const mutated = {
      ...base,
      meta: { ...base.meta, mutations: { offline_cap: 5, offline_efficiency: 8 } },
    };
    const res72 = calculateOfflineProgress(mutated, 80 * 3600);
    expect(res72.report.maxOfflineSec).toBe(MAX_OFFLINE_CAP_SEC);
    expect(res72.report.clampedSec).toBe(MAX_OFFLINE_CAP_SEC);
    expect(res72.report.offlineEfficiency).toBeCloseTo(1.25, 6);
    expect(isValidDecimal(res72.report.lumenGained)).toBe(true);
  });

  it('matches iterative tick() across all 6 orderings of (P, K, C) with and without buffers', () => {
    const permutations: Array<[number, number, number]> = [
      [1, 3, 6], // P < K < C
      [1, 6, 3], // P < C < K
      [4, 1, 6], // K < P < C
      [6, 1, 3], // K < C < P
      [6, 8, 1], // C < P < K
      [8, 6, 1], // C < K < P
    ];

    const bufferCases: Array<[number, number]> = [
      [0, 0],
      [400, 250],
    ];

    const totalSec = 100;
    const dt = 0.5;

    for (const [pLvl, kLvl, cLvl] of permutations) {
      for (const [b1, b2] of bufferCases) {
        const start = makeRateState(pLvl, kLvl, cLvl, b1, b2);

        const offline = calculateOfflineProgress(start, totalSec, undefined, totalSec, 1.0);

        let sim = start;
        const steps = Math.round(totalSec / dt);
        for (let i = 0; i < steps; i += 1) {
          sim = tick(sim, dt);
        }

        const lumenDiff = offline.state.run.lumen.sub(sim.run.lumen).abs();
        const lumenTol = sim.run.lumen.mul(0.005).add(0.01);
        expect(
          lumenDiff.lte(lumenTol),
          `Lumen mismatch for (${pLvl},${kLvl},${cLvl}) buffers (${b1},${b2}): offline=${offline.state.run.lumen.toString()} sim=${sim.run.lumen.toString()}`,
        ).toBe(true);

        const subDiff = offline.state.run.rawSapBuffer.sub(sim.run.rawSapBuffer).abs();
        const subTol = sim.run.rawSapBuffer.mul(0.005).add(0.01);
        expect(
          subDiff.lte(subTol),
          `Sub buffer mismatch for (${pLvl},${kLvl},${cLvl}) buffers (${b1},${b2}): offline=${offline.state.run.rawSapBuffer.toString()} sim=${sim.run.rawSapBuffer.toString()}`,
        ).toBe(true);

        const canDiff = offline.state.run.canopySapBuffer.sub(sim.run.canopySapBuffer).abs();
        const canTol = sim.run.canopySapBuffer.mul(0.005).add(0.01);
        expect(
          canDiff.lte(canTol),
          `Canopy buffer mismatch for (${pLvl},${kLvl},${cLvl}) buffers (${b1},${b2}): offline=${offline.state.run.canopySapBuffer.toString()} sim=${sim.run.canopySapBuffer.toString()}`,
        ).toBe(true);
      }
    }
  });

  it('handles zero/negative elapsed time and extreme scale safely', () => {
    const base = createInitialGameState();
    expect(calculateOfflineProgress(base, 0).report.clampedSec).toBe(0);
    expect(calculateOfflineProgress(base, -100).report.clampedSec).toBe(0);

    const extreme = {
      ...base,
      meta: { ...base.meta, pollenLifetime: d('1e500') },
      run: {
        ...base.run,
        roots: { ...base.run.roots, 30: { id: 30, unlocked: true, level: 500 } },
        trunkLevel: 500,
        canopyLevel: 500,
        canopyTier: 6,
      },
    };
    const res = calculateOfflineProgress(extreme, 72 * 3600);
    expect(isValidDecimal(res.state.run.lumen)).toBe(true);
    expect(isValidDecimal(res.report.lumenGained)).toBe(true);
  });
});

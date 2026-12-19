import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { d, isValidDecimal, ZERO } from '../decimal';
import { evaluateFlow } from '../formulas';
import { applySoftCap, tick } from '../simulation';
import { createInitialGameState } from '../types';

describe('simulation tick', () => {
  it('moves sap through the full 3-stage pipeline without mutating input state', () => {
    const start = createInitialGameState(1000);
    const next = tick(start, 10, 11000);

    // Input remains immutable
    expect(start.run.lumen.eq(ZERO)).toBe(true);
    expect(start.lastTickAt).toBe(1000);

    // Root produces 20 sap in 10s, trunk pumps all 20, canopy converts all 20 -> 20 LM
    expect(next.run.lumen.toNumber()).toBeCloseTo(20, 6);
    expect(next.run.lumenRunTotal.toNumber()).toBeCloseTo(20, 6);
    expect(next.run.rawSapBuffer.toNumber()).toBeCloseTo(0, 6);
    expect(next.run.canopySapBuffer.toNumber()).toBeCloseTo(0, 6);
    expect(next.stats.totalPlayTimeSec).toBeCloseTo(10, 6);
    expect(next.lastTickAt).toBe(11000);
  });

  it('respects trunk and canopy bottlenecks by buffering excess sap', () => {
    const base = createInitialGameState();
    const trunkLimited = {
      ...base,
      run: {
        ...base.run,
        roots: { ...base.run.roots, 1: { id: 1, unlocked: true, level: 20 } },
        trunkLevel: 1,
        canopyLevel: 10,
      },
    };
    const flowT = evaluateFlow(trunkLimited);
    const afterT = tick(trunkLimited, 5);
    expect(afterT.run.rawSapBuffer.gt(0)).toBe(true);
    expect(afterT.run.canopySapBuffer.eq(0)).toBe(true);
    expect(afterT.run.lumen.toNumber()).toBeCloseTo(flowT.trunkRate.mul(5).toNumber(), 4);

    const canopyLimited = {
      ...base,
      run: {
        ...base.run,
        roots: { ...base.run.roots, 1: { id: 1, unlocked: true, level: 20 } },
        trunkLevel: 20,
        canopyLevel: 1,
      },
    };
    const flowC = evaluateFlow(canopyLimited);
    const afterC = tick(canopyLimited, 5);
    expect(afterC.run.canopySapBuffer.gt(0)).toBe(true);
    expect(afterC.run.lumen.toNumber()).toBeCloseTo(flowC.canopyRate.mul(5).toNumber(), 4);
  });

  it('applies soft cap to buffers without destroying pre-existing surplus', () => {
    expect(applySoftCap(d(50), d(120), d(100)).eq(100)).toBe(true);
    // Pre-existing surplus stays intact when candidate tries to grow higher
    expect(applySoftCap(d(150), d(180), d(100)).eq(150)).toBe(true);
    // Pre-existing surplus drains naturally
    expect(applySoftCap(d(150), d(120), d(100)).eq(120)).toBe(true);
  });

  it('applies Harmonic Resonance bonus and tracks streak duration', () => {
    const base = createInitialGameState();
    const balanced = {
      ...base,
      run: {
        ...base.run,
        roots: { ...base.run.roots, 1: { id: 1, unlocked: true, level: 2 } },
        trunkLevel: 1,
        canopyLevel: 1,
        activeBuffs: [
          { id: 'b1', source: 't', target: 'trunk' as const, multiplier: 1.32, endsAt: 999999 },
          { id: 'b2', source: 't', target: 'canopy' as const, multiplier: 1.32, endsAt: 999999 },
        ],
      },
    };
    const flow = evaluateFlow(balanced);
    expect(flow.isHarmonicResonance).toBe(true);

    const after = tick(balanced, 12, 12000);
    expect(after.run.harmonicResonanceStreakSec).toBeCloseTo(12, 6);
    expect(after.run.lumen.toNumber()).toBeCloseTo(
      flow.effectiveRate.mul(12).mul(1.2).toNumber(),
      4,
    );
  });

  it('ignores zero, negative or NaN dt and stays finite at extreme scale', () => {
    const base = createInitialGameState();
    expect(tick(base, 0)).toBe(base);
    expect(tick(base, -5)).toBe(base);
    expect(tick(base, Number.NaN)).toBe(base);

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
    const after = tick(extreme, 10);
    expect(isValidDecimal(after.run.lumen)).toBe(true);
    expect(isValidDecimal(after.run.rawSapBuffer)).toBe(true);
    expect(isValidDecimal(after.run.canopySapBuffer)).toBe(true);
  });

  it('keeps src/core free of React, DOM, window, document and IndexedDB', () => {
    const coreDir = join(process.cwd(), 'src', 'core');
    const files = readdirSync(coreDir).filter((f) => f.endsWith('.ts'));
    expect(files.length).toBeGreaterThanOrEqual(6);

    const forbidden = [
      /from\s+['"]react(?:-dom)?['"]/,
      /\bwindow\b/,
      /\bdocument\b/,
      /\bindexedDB\b/,
      /\bHTMLCanvasElement\b/,
    ];

    for (const file of files) {
      const content = readFileSync(join(coreDir, file), 'utf8');
      for (const pattern of forbidden) {
        expect(pattern.test(content), `${file} matched forbidden pattern ${pattern}`).toBe(false);
      }
    }
  });
});

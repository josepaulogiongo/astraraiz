import { describe, expect, it } from 'vitest';
import { d, Decimal, ONE, ZERO } from '../decimal';
import {
  calculateCosmicEssenceGain,
  calculatePollenGain,
  clampDiscount,
  evaluateFlow,
  getEffectiveRootProduction,
  getGeometricSeriesCost,
  getMaxAffordableCount,
  getMilestoneMultiplier,
  getNextMilestoneLevel,
  getPollenPassiveMultiplier,
  getRootBaseProduction,
  getRootStageMultiplier,
  getRootUnlockCost,
  getRootUpgradeCost,
  POLLEN_BASE_REWARD,
  POLLEN_MIN_LUMEN,
  previewBulkPurchase,
  ROOT_COST_RATIO,
} from '../formulas';
import { createInitialGameState } from '../types';

function naiveGeometricSum(firstCost: Decimal, ratio: number, count: number): Decimal {
  let sum = ZERO;
  for (let i = 0; i < count; i += 1) {
    sum = sum.add(firstCost.mul(Decimal.pow(ratio, i)));
  }
  return sum;
}

describe('formulas', () => {
  it('applies biome jump multipliers on unlock costs and base production', () => {
    expect(getRootUnlockCost(1).eq(15)).toBe(true);
    expect(getRootUnlockCost(5).div(getRootUnlockCost(4)).toNumber()).toBeCloseTo(12, 8);
    // Crossing biome 1 -> biome 2 adds extra x4 cost jump and x8 production jump.
    expect(getRootUnlockCost(6).div(getRootUnlockCost(5)).toNumber()).toBeCloseTo(48, 8);
    expect(getRootBaseProduction(6).div(getRootBaseProduction(5)).toNumber()).toBeCloseTo(
      7.2 * 8,
      8,
    );
  });

  it('clamps cost discounts to [0, 0.5]', () => {
    expect(clampDiscount(-0.2)).toBe(0);
    expect(clampDiscount(0.25)).toBe(0.25);
    expect(clampDiscount(0.9)).toBe(0.5);
    expect(clampDiscount(Number.NaN)).toBe(0);

    const full = getRootUpgradeCost(1, 5, 0);
    const discounted = getRootUpgradeCost(1, 5, 0.99);
    expect(discounted.div(full).toNumber()).toBeCloseTo(0.5, 10);
  });

  it('computes milestone multipliers and next milestone levels accurately', () => {
    expect(getMilestoneMultiplier(1).eq(1)).toBe(true);
    expect(getMilestoneMultiplier(9).eq(1)).toBe(true);
    expect(getMilestoneMultiplier(10).eq(2)).toBe(true);
    expect(getMilestoneMultiplier(24).eq(2)).toBe(true);
    expect(getMilestoneMultiplier(25).eq(4)).toBe(true);
    expect(getMilestoneMultiplier(49).eq(4)).toBe(true);
    expect(getMilestoneMultiplier(50).eq(12)).toBe(true);
    expect(getMilestoneMultiplier(99).eq(12)).toBe(true);
    expect(getMilestoneMultiplier(100).eq(48)).toBe(true);
    expect(getMilestoneMultiplier(199).eq(48)).toBe(true);
    expect(getMilestoneMultiplier(200).eq(144)).toBe(true);
    expect(getMilestoneMultiplier(300).eq(432)).toBe(true);
    expect(getMilestoneMultiplier(500).eq(3888)).toBe(true);

    expect(getNextMilestoneLevel(1)).toBe(10);
    expect(getNextMilestoneLevel(10)).toBe(25);
    expect(getNextMilestoneLevel(25)).toBe(50);
    expect(getNextMilestoneLevel(50)).toBe(100);
    expect(getNextMilestoneLevel(100)).toBe(200);
    expect(getNextMilestoneLevel(250)).toBe(300);
  });

  it('matches naive loop sum for closed-form geometric series', () => {
    const firstCost = getRootUpgradeCost(2, 7);
    for (const count of [1, 10, 100]) {
      const closed = getGeometricSeriesCost(firstCost, ROOT_COST_RATIO, count);
      const naive = naiveGeometricSum(firstCost, ROOT_COST_RATIO, count);
      const relErr = closed.sub(naive).abs().div(naive).toNumber();
      expect(relErr).toBeLessThan(1e-11);
    }
  });

  it('computes max affordable count accurately including extreme budgets', () => {
    const firstCost = d(10);
    const exact10 = getGeometricSeriesCost(firstCost, ROOT_COST_RATIO, 10);

    expect(getMaxAffordableCount(ZERO, firstCost, ROOT_COST_RATIO)).toBe(0);
    expect(getMaxAffordableCount(d(9.99), firstCost, ROOT_COST_RATIO)).toBe(0);
    expect(getMaxAffordableCount(exact10, firstCost, ROOT_COST_RATIO)).toBe(10);
    expect(getMaxAffordableCount(exact10.sub(1e-6), firstCost, ROOT_COST_RATIO)).toBe(9);

    const previewMilestone = previewBulkPurchase(
      'nextMilestone',
      7,
      firstCost,
      ROOT_COST_RATIO,
      d(1e9),
    );
    expect(previewMilestone.count).toBe(3);
    expect(previewMilestone.targetLevel).toBe(10);
    expect(previewMilestone.canAfford).toBe(true);

    const previewMax = previewBulkPurchase('max', 1, firstCost, ROOT_COST_RATIO, exact10);
    expect(previewMax.count).toBe(10);
    expect(previewMax.canAfford).toBe(true);

    // Astronomical budgets must not produce NaN or Infinity.
    const huge100 = getMaxAffordableCount(new Decimal('1e100'), firstCost, ROOT_COST_RATIO);
    const huge500 = getMaxAffordableCount(new Decimal('1e500'), firstCost, ROOT_COST_RATIO);
    expect(huge100).toBeGreaterThan(1000);
    expect(huge500).toBeGreaterThan(huge100);
    expect(Number.isFinite(huge500)).toBe(true);
  });

  it('detects all three bottlenecks and Harmonic Resonance tolerances', () => {
    const base = createInitialGameState();
    const initialFlow = evaluateFlow(base);
    // Initial: root=2, trunk=3*1.075^0.1, canopy=3*1.075^0.1 -> roots bottleneck
    expect(initialFlow.bottleneck).toBe('roots');
    expect(initialFlow.isHarmonicResonance).toBe(false);

    // Balanced state on Gaia (root=2 -> lvl 2 => 4, trunk=lvl 1 => ~3.02? Use lvl 10 vs matching)
    const rootsHeavy = {
      ...base,
      run: {
        ...base.run,
        roots: { ...base.run.roots, 1: { id: 1, unlocked: true, level: 20 } },
        trunkLevel: 1,
        canopyLevel: 5,
      },
    };
    expect(evaluateFlow(rootsHeavy).bottleneck).toBe('trunk');

    const canopyBottleneck = {
      ...base,
      run: {
        ...base.run,
        roots: { ...base.run.roots, 1: { id: 1, unlocked: true, level: 20 } },
        trunkLevel: 20,
        canopyLevel: 1,
      },
    };
    expect(evaluateFlow(canopyBottleneck).bottleneck).toBe('canopy');

    // Construct a state where delta is ~0.12 (<=0.15 Gaia => active, >0.10 Ignis => inactive).
    const balancedGaia = {
      ...base,
      run: {
        ...base.run,
        roots: { ...base.run.roots, 1: { id: 1, unlocked: true, level: 2 } }, // ~4.0
        trunkLevel: 1, // ~3.02
        canopyLevel: 1,
      },
    };
    // Use buff on trunk/canopy to set exact ~12% spread:
    const nearBalanced = {
      ...balancedGaia,
      run: {
        ...balancedGaia.run,
        activeBuffs: [
          { id: 'b1', source: 'test', target: 'trunk' as const, multiplier: 1.2, endsAt: 999999 },
          { id: 'b2', source: 'test', target: 'canopy' as const, multiplier: 1.2, endsAt: 999999 },
        ],
      },
    };
    const gaiaFlow = evaluateFlow(nearBalanced);
    expect(gaiaFlow.delta).toBeLessThanOrEqual(0.15);
    expect(gaiaFlow.isHarmonicResonance).toBe(true);
    expect(gaiaFlow.harmonicMultiplier.eq(d(1.2))).toBe(true);

    // Ignis-IV tightens tolerance to <= 0.10 and triples multiplier when active.
    const ignisStrict = {
      ...nearBalanced,
      meta: { ...nearBalanced.meta, activePlanetId: 'ignis' as const },
      run: {
        ...nearBalanced.run,
        activeBuffs: [
          { id: 'b1', source: 'test', target: 'trunk' as const, multiplier: 1.15, endsAt: 999999 },
          { id: 'b2', source: 'test', target: 'canopy' as const, multiplier: 0.3, endsAt: 999999 },
        ],
      },
    };
    expect(evaluateFlow(ignisStrict).delta).toBeGreaterThan(0.1);
    expect(evaluateFlow(ignisStrict).isHarmonicResonance).toBe(false);

    const ignisPerfect = {
      ...base,
      meta: { ...base.meta, activePlanetId: 'ignis' as const },
      run: {
        ...base.run,
        roots: { ...base.run.roots, 1: { id: 1, unlocked: true, level: 6 } }, // 12
        trunkLevel: 4, // ~12.35
        canopyLevel: 1, // *4 (Ignis) = ~12.09
      },
    };
    const ignisFlow = evaluateFlow(ignisPerfect);
    expect(ignisFlow.delta).toBeLessThanOrEqual(0.1);
    expect(ignisFlow.isHarmonicResonance).toBe(true);
    expect(ignisFlow.harmonicMultiplier.eq(d(3))).toBe(true);
  });

  it('computes prestige rewards for Pollen and Cosmic Essence with smooth passive scaling', () => {
    expect(calculatePollenGain(d(POLLEN_MIN_LUMEN - 1)).eq(0)).toBe(true);
    expect(calculatePollenGain(d(POLLEN_MIN_LUMEN)).eq(POLLEN_BASE_REWARD)).toBe(true);
    expect(calculatePollenGain(d(POLLEN_MIN_LUMEN * 2)).gt(POLLEN_BASE_REWARD)).toBe(true);
    expect(calculatePollenGain(d(1e12)).gte(50)).toBe(true);

    // Passive Pollen multiplier: +8%/POL early, smooth continuous taper above 1,000 POL
    expect(getPollenPassiveMultiplier(d(0)).eq(1)).toBe(true);
    expect(getPollenPassiveMultiplier(d(5)).toNumber()).toBeCloseTo(1.4, 6);
    expect(getPollenPassiveMultiplier(d(1000)).toNumber()).toBeCloseTo(81, 6);
    const hugePassive = getPollenPassiveMultiplier(new Decimal('1e40'));
    expect(hugePassive.isFinite()).toBe(true);
    expect(hugePassive.gt(81)).toBe(true);

    // Deep root stage scaling stays 1x up to Lv 60 and scales smoothly above Lv 60
    expect(getRootStageMultiplier(60).eq(1)).toBe(true);
    expect(getRootStageMultiplier(80).gt(2)).toBe(true);

    // Effective root production reflects planet/meta multipliers identically to total
    const cristalia = {
      ...createInitialGameState(),
      meta: { ...createInitialGameState().meta, activePlanetId: 'cristalia' as const },
    };
    const effRoot1 = getEffectiveRootProduction(cristalia, 1, false);
    expect(effRoot1.eq(evaluateFlow(cristalia, false).rootRate)).toBe(true);

    expect(calculateCosmicEssenceGain(d(9999)).eq(0)).toBe(true);
    expect(calculateCosmicEssenceGain(d(1e4), ONE, ONE).eq(1)).toBe(true);
    expect(calculateCosmicEssenceGain(d(1e6), d(2), ONE).gte(10)).toBe(true);
  });
});

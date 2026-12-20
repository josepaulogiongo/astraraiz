import { describe, expect, it } from 'vitest';
import { COSMIC_UPGRADES, ENDLESS_CHALLENGES, PLANETS } from '../../data/planets';
import { getPlanetVisualTheme } from '../../render/PlanetThemes';
import { tapTree } from '../actions';
import { stepAutomation } from '../automation';
import { d, Decimal } from '../decimal';
import { evaluateFlow, getPassiveStarDewRate } from '../formulas';
import { activateGuardian, getGuardianCooldownSpeedMultiplier, unlockGuardian } from '../guardians';
import {
  abandonEndlessChallenge,
  buyCosmicUpgrade,
  canTriggerTrueEnding,
  completeTrueEnding,
  getActivePlanetModifiers,
  getEterPhase,
  getPassiveStellarFlowMultiplier,
  getTranscendenceCost,
  getTranscendenceMultiplier,
  isPlanetUnlocked,
  launchStellarSeed,
  previewPlanetaryAwakening,
  pulseStellarBridge,
  setAutoPollinateConfig,
  startEndlessChallenge,
  transcend,
  travelToPlanet,
} from '../planets';
import { getTotalPollenMultiplier } from '../prestige';
import { createInitialGameState, type GameState } from '../types';

function makePlanetReady(state: GameState, planetId = state.meta.activePlanetId): GameState {
  const roots = { ...state.run.roots };
  for (let i = 1; i <= 30; i += 1) {
    roots[i] = { id: i, unlocked: true, level: 20 };
  }
  return {
    ...state,
    meta: {
      ...state.meta,
      activePlanetId: planetId,
    },
    run: {
      ...state.run,
      roots,
      canopyTier: 6,
      lumen: new Decimal('1e250'),
      lumenRunTotal: new Decimal('1e250'),
      starDew: d(100_000),
    },
  };
}

describe('Layer 3 — 5 Planets, Cosmic Essence, True Ending & Endless Mode', () => {
  it('defines 5 unique planets, 6 cosmic upgrades, and 3 endless challenges', () => {
    expect(PLANETS).toHaveLength(5);
    expect(PLANETS.map((p) => p.id)).toEqual(['gaia', 'cristalia', 'ignis', 'vespera', 'eter']);
    expect(COSMIC_UPGRADES).toHaveLength(6);
    expect(ENDLESS_CHALLENGES).toHaveLength(3);
  });

  it('applies unique mechanical modifiers for all 5 planets including Nebulosa Éter 5-min cycle', () => {
    const base = createInitialGameState(0);

    // Gaia baseline
    const gaiaMods = getActivePlanetModifiers(base);
    expect(gaiaMods.rootMult).toBe(1);
    expect(gaiaMods.trunkDiv).toBe(1);
    expect(gaiaMods.canopyMult).toBe(1);
    expect(gaiaMods.pollenMult).toBe(1);

    // Cristália: 3x roots, 2x trunk pressure requirement (div 2), 1.5x Star Dew & +15% crit
    const cristaliaState: GameState = {
      ...base,
      meta: { ...base.meta, activePlanetId: 'cristalia' },
      run: { ...base.run, canopyTier: 2 },
    };
    const gaiaTier2: GameState = {
      ...base,
      run: { ...base.run, canopyTier: 2 },
    };
    const cFlow = evaluateFlow(cristaliaState, false);
    const gFlow = evaluateFlow(gaiaTier2, false);
    expect(cFlow.rootRate.div(gFlow.rootRate).toNumber()).toBeCloseTo(3, 6);
    expect(cFlow.trunkRate.div(gFlow.trunkRate).toNumber()).toBeCloseTo(0.5, 6);
    expect(
      getPassiveStarDewRate(cristaliaState).div(getPassiveStarDewRate(gaiaTier2)).toNumber(),
    ).toBeCloseTo(1.5, 6);
    expect(cFlow.lumenValue.gt(gFlow.lumenValue)).toBe(true);

    // Ignis-IV: 4x canopy conversion, stricter resonance tolerance (0.10), 3x resonance bonus, 2x tap
    const ignisState: GameState = {
      ...base,
      meta: { ...base.meta, activePlanetId: 'ignis' },
    };
    const iMods = getActivePlanetModifiers(ignisState);
    expect(iMods.canopyMult).toBe(4);
    expect(iMods.harmonicTolerance).toBeCloseTo(0.1, 6);
    expect(iMods.harmonicMultOverride).toBe(3);
    expect(iMods.tapMult).toBe(2);
    expect(tapTree(ignisState).amountProduced!.div(tapTree(base).amountProduced!).toNumber()).toBeCloseTo(2, 6);

    // Vespera: steeper cost scaling, 3x pollen, 1.5x cooldown speed & 1.5x event frequency
    const vesperaState: GameState = {
      ...base,
      meta: { ...base.meta, activePlanetId: 'vespera' },
    };
    expect(getTotalPollenMultiplier(vesperaState).toNumber()).toBeCloseTo(3, 6);
    expect(getActivePlanetModifiers(vesperaState).costRatioAdd).toBeGreaterThan(0);
    expect(getActivePlanetModifiers(vesperaState).cooldownSpeedMult).toBeCloseTo(1.5, 6);
    expect(getActivePlanetModifiers(vesperaState).eventSpawnSpeedMult).toBeCloseTo(1.5, 6);

    // Every planet has a distinct visual sky & celestial style
    const skySignatures = new Set(
      PLANETS.map((p) => {
        const theme = getPlanetVisualTheme({
          ...base,
          meta: { ...base.meta, activePlanetId: p.id },
        });
        return `${theme.celestialStyle}:${theme.ridgeStyle}:${theme.floraStyle}:${theme.skyStops[5]}`;
      }),
    );
    expect(skySignatures.size).toBe(5);

    // Nebulosa Éter deterministic 5-min (300s) phase cycle: lunar -> solar -> ethereal
    const eterLunar: GameState = {
      ...base,
      stats: { ...base.stats, totalPlayTimeSec: 10 },
      meta: { ...base.meta, activePlanetId: 'eter' },
    };
    expect(getEterPhase(eterLunar).phase).toBe('lunar');
    expect(getActivePlanetModifiers(eterLunar).rootMult).toBe(3);

    const eterSolar: GameState = {
      ...eterLunar,
      stats: { ...eterLunar.stats, totalPlayTimeSec: 310 },
    };
    expect(getEterPhase(eterSolar).phase).toBe('solar');
    expect(getActivePlanetModifiers(eterSolar).canopyMult).toBe(4);

    const eterEthereal: GameState = {
      ...eterLunar,
      stats: { ...eterLunar.stats, totalPlayTimeSec: 610 },
    };
    expect(getEterPhase(eterEthereal).phase).toBe('ethereal');
    expect(getActivePlanetModifiers(eterEthereal).pollenMult).toBe(3);
    expect(getActivePlanetModifiers(eterEthereal).cooldownSpeedMult).toBe(2);
  });

  it('completes all 5 planets, awards fragments & COS, scales Passive Stellar Flow, and unlocks True Ending', () => {
    let state = createInitialGameState(1000);
    expect(isPlanetUnlocked(state, 'gaia')).toBe(true);
    expect(isPlanetUnlocked(state, 'cristalia')).toBe(false);
    expect(getPassiveStellarFlowMultiplier(state).eq(1)).toBe(true);

    const sequence: Array<['gaia' | 'cristalia' | 'ignis' | 'vespera' | 'eter', 'cristalia' | 'ignis' | 'vespera' | 'eter']> = [
      ['gaia', 'cristalia'],
      ['cristalia', 'ignis'],
      ['ignis', 'vespera'],
      ['vespera', 'eter'],
      ['eter', 'eter'],
    ];

    for (const [current, next] of sequence) {
      state = makePlanetReady(state, current);
      const preview = previewPlanetaryAwakening(state);
      expect(preview.canAwaken).toBe(true);
      expect(preview.grantsFragment).toBe(true);
      expect(preview.cosGain.gt(0)).toBe(true);

      const res = launchStellarSeed(state, next, 2000);
      expect(res.ok).toBe(true);
      expect(res.fragmentAwarded).toBe(true);
      state = res.state;
      expect(state.meta.completedPlanets).toContain(current);
      expect(getPassiveStellarFlowMultiplier(state).gt(1)).toBe(true);
    }

    expect(state.meta.coreFragments).toBe(5);
    expect(state.meta.completedPlanets).toHaveLength(5);
    expect(canTriggerTrueEnding(state)).toBe(false);

    // Vespera relic doubles Guardian cooldown speed and enables auto-pollination
    expect(getGuardianCooldownSpeedMultiplier(state)).toBeGreaterThanOrEqual(2);
    state = setAutoPollinateConfig(state, true, 1);
    expect(state.meta.autoPollinateEnabled).toBe(true);
    const autoState: GameState = {
      ...state,
      meta: { ...state.meta, pollenLifetime: d(1) },
      run: { ...state.run, lumenRunTotal: d(1e12) },
    };
    const afterAuto = stepAutomation(autoState, 0.1, 3000);
    expect(afterAuto.stats.totalPollinations).toBeGreaterThan(state.stats.totalPollinations);

    // Buy a Cosmic Upgrade
    const cuRes = buyCosmicUpgrade(state, 'cos_stellar_flow');
    expect(cuRes.ok).toBe(true);
    expect(cuRes.state.meta.cosmicUpgrades['cos_stellar_flow']).toBe(1);
    const smallCosState: GameState = {
      ...state,
      meta: { ...state.meta, cosmicEssence: d(20), cosmicUpgrades: {} },
    };
    const smallCu = buyCosmicUpgrade(smallCosState, 'cos_stellar_flow');
    expect(smallCu.ok).toBe(true);
    expect(smallCu.state.meta.cosmicEssence.eq(d(15))).toBe(true);
    state = cuRes.state;

    // Travel back to Gaia keeps meta intact
    const travel = travelToPlanet(state, 'gaia', 4000);
    expect(travel.ok).toBe(true);
    expect(travel.state.meta.coreFragments).toBe(5);
    state = travel.state;

    // Charge Stellar Bridge manually to 100% and complete True Ending
    for (let i = 0; i < 20; i += 1) {
      const p = pulseStellarBridge(state);
      if (p.ok) state = p.state;
    }
    expect(state.meta.stellarBridgeCharge).toBe(100);
    expect(canTriggerTrueEnding(state)).toBe(true);

    const endRes = completeTrueEnding(state, 9999);
    expect(endRes.ok).toBe(true);
    state = endRes.state;
    expect(state.meta.endlessModeUnlocked).toBe(true);
    expect(state.stats.completedAt).toBe(9999);

    // Transcendence NG+ scales safely past 1e308 without NaN/Infinity
    const tCost = getTranscendenceCost(0);
    state = {
      ...state,
      run: { ...state.run, lumenRunTotal: tCost.mul(10) },
    };
    const tr = transcend(state, 12000);
    expect(tr.ok).toBe(true);
    expect(tr.state.meta.transcendenceCycle).toBe(1);
    expect(getTranscendenceMultiplier(tr.state).gt(1)).toBe(true);

    const huge = new Decimal('1e400');
    const tr2 = transcend(
      { ...tr.state, run: { ...tr.state.run, lumenRunTotal: huge } },
      15000,
    );
    expect(tr2.ok).toBe(true);
    expect(evaluateFlow(tr2.state, false).effectiveRate.isFinite()).toBe(true);
  });

  it('enforces Endless Challenge rules (no_active_guardians & abandon)', () => {
    let state: GameState = {
      ...createInitialGameState(1000),
      meta: { ...createInitialGameState(1000).meta, endlessModeUnlocked: true },
      run: { ...createInitialGameState(1000).run, lumen: d(1e5) },
    };
    state = unlockGuardian(state, 'micelio_batedor').state;

    const started = startEndlessChallenge(state, 'no_active_guardians', 2000);
    expect(started.ok).toBe(true);
    expect(started.state.meta.activeChallenge).toBe('no_active_guardians');

    const blocked = activateGuardian(started.state, 'micelio_batedor', 2000);
    expect(blocked.ok).toBe(false);
    expect(blocked.reason).toBe('CHALLENGE_FORBIDS_ACTIVES');

    const abandoned = abandonEndlessChallenge(started.state, 3000);
    expect(abandoned.ok).toBe(true);
    expect(abandoned.state.meta.activeChallenge).toBe('none');
  });
});

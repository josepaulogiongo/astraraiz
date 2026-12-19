import { describe, expect, it } from 'vitest';
import { GUARDIANS } from '../../data/guardians';
import { d } from '../decimal';
import { evaluateFlow, getOfflineEfficiency, getPassiveStarDewRate } from '../formulas';
import {
  activateGuardian,
  assignGuardian,
  getGuardianCooldownSpeedMultiplier,
  getGuardianCostDiscount,
  getGuardianPrestigeMultiplier,
  getSoilBarrierDiscount,
  getSymphonyStatus,
  triggerSymphonyCombo,
  unlockGuardian,
  upgradeGuardian,
} from '../guardians';
import { createInitialGameState, type GameState } from '../types';

describe('guardians and Sinfonia Bioluminescente', () => {
  it('defines exactly 12 unique Guardians', () => {
    expect(GUARDIANS).toHaveLength(12);
    const ids = new Set(GUARDIANS.map((g) => g.id));
    expect(ids.size).toBe(12);
  });

  it('unlocks, auto-assigns, upgrades, and applies passive bonuses online & offline', () => {
    let state = {
      ...createInitialGameState(1000),
      run: {
        ...createInitialGameState(1000).run,
        lumen: d(1e20),
        canopyTier: 2,
      },
    };

    const baseFlow = evaluateFlow(state, false);
    const baseDew = getPassiveStarDewRate(state);
    const baseOff = getOfflineEfficiency(state);

    const u1 = unlockGuardian(state, 'micelio_batedor');
    expect(u1.ok).toBe(true);
    state = u1.state;
    expect(state.meta.assignedGuardians.roots[1]).toBe('micelio_batedor');
    expect(evaluateFlow(state, false).rootRate.div(baseFlow.rootRate).toNumber()).toBeCloseTo(1.15, 5);

    const up = upgradeGuardian(state, 'micelio_batedor');
    expect(up.ok).toBe(true);
    state = up.state;
    expect(state.meta.guardians['micelio_batedor']!.level).toBe(2);

    const u2 = unlockGuardian(state, 'nautilus_osmotico');
    expect(u2.ok).toBe(true);
    state = u2.state;
    expect(evaluateFlow(state, false).trunkRate.div(baseFlow.trunkRate).toNumber()).toBeCloseTo(1.2, 5);

    const u3 = unlockGuardian(state, 'mariposa_lumen');
    expect(u3.ok).toBe(true);
    state = u3.state;
    expect(evaluateFlow(state, false).lumenValue.div(baseFlow.lumenValue).toNumber()).toBeCloseTo(1.15, 5);

    // Replace canopy slot with Beija-Estrela and Coruja-Eclipse (via mutation extra slots)
    state = {
      ...state,
      meta: {
        ...state.meta,
        mutations: { canopy_slot_2: 1, canopy_slot_3: 1, trunk_slot_2: 1 },
      },
    };
    state = unlockGuardian(state, 'beija_estrela').state;
    expect(getPassiveStarDewRate(state).div(baseDew).toNumber()).toBeCloseTo(1.3, 5);

    state = unlockGuardian(state, 'coruja_eclipse').state;
    expect(getOfflineEfficiency(state)).toBeGreaterThan(baseOff);

    // Tatu-Cristal gives -15% root upgrade cost
    state = {
      ...state,
      run: { ...state.run, roots: { ...state.run.roots, 6: { id: 6, unlocked: true, level: 1 } } },
    };
    state = unlockGuardian(state, 'tatu_cristal').state;
    expect(getGuardianCostDiscount(state, 'roots', false)).toBeCloseTo(0.15, 5);
  });

  it('triggers duo (+50%) and full triad (+150%) Symphony within 10s window', () => {
    const now = 100_000;
    let state = {
      ...createInitialGameState(now),
      run: { ...createInitialGameState(now).run, lumen: d(1e12) },
    };

    state = unlockGuardian(state, 'micelio_batedor').state;
    state = unlockGuardian(state, 'nautilus_osmotico').state;
    state = unlockGuardian(state, 'mariposa_lumen').state;

    const a1 = activateGuardian(state, 'micelio_batedor', now);
    expect(a1.ok).toBe(true);
    expect(a1.symphonyTier).toBe(0);

    const a2 = activateGuardian(a1.state, 'nautilus_osmotico', now + 3000);
    expect(a2.ok).toBe(true);
    expect(a2.symphonyTier).toBe(2);
    expect(getSymphonyStatus(a2.state, now + 3000).multiplier).toBeCloseTo(1.5, 5);

    const a3 = activateGuardian(a2.state, 'mariposa_lumen', now + 6000);
    expect(a3.ok).toBe(true);
    expect(a3.symphonyTier).toBe(3);
    expect(getSymphonyStatus(a3.state, now + 6000).multiplier).toBeCloseTo(2.5, 5);
  });

  it('supports triggerSymphonyCombo, Válvula vortex, Beija-Estrela dew, Coruja offline, Tatu barrier discount, Medusa CD & Fênix gate', () => {
    const now = 50_000;
    let state: GameState = {
      ...createInitialGameState(now),
      run: {
        ...createInitialGameState(now).run,
        lumen: d(1e30),
        canopySapBuffer: d(500),
        roots: {
          ...createInitialGameState(now).run.roots,
          6: { id: 6, unlocked: true, level: 1 },
          11: { id: 11, unlocked: true, level: 1 },
          16: { id: 16, unlocked: true, level: 1 },
        },
        trunkLevel: 1,
      },
    };

    // Fênix-Semente requires 2 completed planets
    expect(unlockGuardian(state, 'fenix_semente').reason).toBe('PLANETS_REQUIRED');
    state = {
      ...state,
      meta: { ...state.meta, completedPlanets: ['gaia', 'cristalia'] },
    };
    const fenix = unlockGuardian(state, 'fenix_semente');
    expect(fenix.ok).toBe(true);
    state = fenix.state;
    // Manually assign Fênix to trunk slot 0 so prestige passive applies
    state = assignGuardian(state, 'fenix_semente', 'trunk', 0).state;
    expect(getGuardianPrestigeMultiplier(state).toNumber()).toBeCloseTo(1.2, 5);

    // Tatu-Cristal active gives 25% soil barrier discount
    state = unlockGuardian(state, 'tatu_cristal').state;
    const tatuAct = activateGuardian(state, 'tatu_cristal', now);
    expect(tatuAct.ok).toBe(true);
    expect(getSoilBarrierDiscount(tatuAct.state)).toBeCloseTo(0.25, 5);
    state = tatuAct.state;

    // Válvula Abissal vortex matches trunk throughput to >= 1.5x rootRate
    state = assignGuardian(
      unlockGuardian(state, 'valvula_abissal').state,
      'valvula_abissal',
      'trunk',
      0,
    ).state;
    const vortexRes = activateGuardian(state, 'valvula_abissal', now + 1000);
    expect(vortexRes.ok).toBe(true);
    const vFlow = evaluateFlow(vortexRes.state, true);
    expect(vFlow.trunkRate.gte(vFlow.rootRate.mul(1.49))).toBe(true);

    // Beija-Estrela instant dew conversion
    state = unlockGuardian(vortexRes.state, 'beija_estrela').state;
    const beijaRes = activateGuardian(state, 'beija_estrela', now + 2000);
    expect(beijaRes.ok).toBe(true);
    expect(beijaRes.starDewGained?.gt(0)).toBe(true);

    // Coruja-Eclipse instant 15 min offline progress
    state = assignGuardian(
      unlockGuardian(beijaRes.state, 'coruja_eclipse').state,
      'coruja_eclipse',
      'canopy',
      0,
    ).state;
    const corujaRes = activateGuardian(state, 'coruja_eclipse', now + 3000);
    expect(corujaRes.ok).toBe(true);
    expect(corujaRes.amountProduced?.gt(0)).toBe(true);

    // Medusa-Éter cooldown speed passive
    state = unlockGuardian(corujaRes.state, 'medusa_eter').state;
    expect(getGuardianCooldownSpeedMultiplier(state)).toBeGreaterThan(1);

    // triggerSymphonyCombo on fresh unlocked trio
    let fresh = {
      ...createInitialGameState(now),
      run: { ...createInitialGameState(now).run, lumen: d(1e9) },
    };
    fresh = unlockGuardian(fresh, 'micelio_batedor').state;
    fresh = unlockGuardian(fresh, 'nautilus_osmotico').state;
    fresh = unlockGuardian(fresh, 'mariposa_lumen').state;
    const combo = triggerSymphonyCombo(fresh, now);
    expect(combo.ok).toBe(true);
    expect(combo.symphonyTier).toBe(3);
  });
});

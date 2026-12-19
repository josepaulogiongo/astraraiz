import { describe, expect, it } from 'vitest';
import { MUTATION_BRANCHES, MUTATIONS, getMutationDefinition } from '../../data/mutations';
import { stepAutomation } from '../automation';
import { d } from '../decimal';
import {
  evaluateFlow,
  getMaxOfflineSeconds,
  getOfflineEfficiency,
  getPassiveStarDewRate,
} from '../formulas';
import { getMaxCanopySlots, getMaxTrunkSlots, unlockGuardian } from '../guardians';
import {
  buyMutation,
  getAutoBuyerIntervalSec,
  hasAutoBreakBarriersMutation,
  hasSymphonyButtonMutation,
  setAutoBreakBarriersEnabled,
  setAutoBuyerMode,
} from '../mutations';
import { pollinate, previewPollination } from '../prestige';
import { createInitialGameState, type GameState } from '../types';

describe('mutations & pollination (Layer 2)', () => {
  it('defines exactly 28 unique mutations across 4 balanced branches with an acyclic DAG', () => {
    expect(MUTATION_BRANCHES).toHaveLength(4);
    expect(MUTATIONS).toHaveLength(28);

    const ids = new Set(MUTATIONS.map((m) => m.id));
    expect(ids.size).toBe(28);

    for (const branch of MUTATION_BRANCHES) {
      expect(MUTATIONS.filter((m) => m.branch === branch.id)).toHaveLength(7);
    }

    // Cycle check + valid prerequisite references
    const visiting = new Set<string>();
    const visited = new Set<string>();
    const dfs = (id: string) => {
      if (visited.has(id)) return;
      expect(visiting.has(id), `cycle detected at ${id}`).toBe(false);
      visiting.add(id);
      const def = getMutationDefinition(id);
      expect(def).toBeDefined();
      for (const req of def!.requires) {
        expect(ids.has(req), `missing prerequisite ${req} for ${id}`).toBe(true);
        dfs(req);
      }
      visiting.delete(id);
      visited.add(id);
    };
    for (const m of MUTATIONS) dfs(m.id);
  });

  it('enforces prerequisites, costs, extra guardian slots, harmonic boosts, offline cap 72h, and Symphony button', () => {
    let state: GameState = {
      ...createInitialGameState(1000),
      meta: { ...createInitialGameState(1000).meta, pollen: d(1000) },
    };

    expect(hasSymphonyButtonMutation(state)).toBe(false);
    expect(getMaxTrunkSlots(state)).toBe(1);
    expect(getMaxCanopySlots(state)).toBe(1);
    expect(getOfflineEfficiency(state)).toBeCloseTo(0.85, 5);
    expect(getMaxOfflineSeconds(state)).toBe(12 * 3600);

    // Cannot buy tier 2 without tier 1
    expect(buyMutation(state, 'symphony_button').reason).toBe('PREREQUISITES_NOT_MET');

    // Buy Symbiosis branch prerequisites
    state = buyMutation(state, 'offline_efficiency').state;
    expect(getOfflineEfficiency(state)).toBeCloseTo(0.9, 5);
    state = buyMutation(state, 'symphony_button').state;
    expect(hasSymphonyButtonMutation(state)).toBe(true);

    // Max offline cap up to 72h
    for (let i = 0; i < 5; i += 1) {
      state = buyMutation(state, 'offline_cap').state;
    }
    expect(getMaxOfflineSeconds(state)).toBe(72 * 3600);

    // Extra Guardian slots
    state = buyMutation(state, 'xylem_pressure').state;
    state = buyMutation(state, 'xylem_cost_reduction').state;
    state = buyMutation(state, 'trunk_slot_2').state;
    expect(getMaxTrunkSlots(state)).toBe(2);
    expect(state.meta.assignedGuardians.trunk).toHaveLength(2);

    state = buyMutation(state, 'canopy_luminance').state;
    state = buyMutation(state, 'canopy_cost_reduction').state;
    state = buyMutation(state, 'canopy_slot_2').state;
    state = buyMutation(state, 'canopy_slot_3').state;
    expect(getMaxCanopySlots(state)).toBe(3);
    expect(state.meta.assignedGuardians.canopy).toHaveLength(3);

    // Passive Star Dew even on Canopy Tier 1 via canopy_dew_surge
    state = buyMutation(state, 'canopy_dew_surge').state;
    expect(getPassiveStarDewRate(state).gt(0)).toBe(true);

    // Harmonic boost 1 & 2 (+20% -> +50% -> +100%)
    state = buyMutation(state, 'harmonic_boost_1').state;
    state = buyMutation(state, 'harmonic_boost_2').state;
    const balanced: GameState = {
      ...state,
      meta: {
        ...state.meta,
        mutations: {
          harmonic_boost_1: 1,
          harmonic_boost_2: 1,
        },
      },
      run: {
        ...state.run,
        roots: { ...state.run.roots, 1: { id: 1, unlocked: true, level: 2 } },
        trunkLevel: 1,
        canopyLevel: 1,
        activeBuffs: [
          { id: 't', source: 't', target: 'trunk', multiplier: 1.32, endsAt: 999999 },
          { id: 'c', source: 't', target: 'canopy', multiplier: 1.32, endsAt: 999999 },
        ],
      },
    };
    expect(evaluateFlow(balanced, true).harmonicMultiplier.toNumber()).toBeCloseTo(2.0, 5);
  });

  it('blocks pollination below 1e9 LM, preserves meta state, resets run, and visibly accelerates run 2 (>= 3x)', () => {
    const base = createInitialGameState(10_000);
    expect(previewPollination(base).canPollinate).toBe(false);
    expect(pollinate(base, 10_000).ok).toBe(false);

    const run1Flow = evaluateFlow(base, false);
    const run1LumenPerSec = run1Flow.effectiveRate.mul(run1Flow.lumenValue);

    let ready: GameState = {
      ...base,
      run: {
        ...base.run,
        lumen: d(1e12),
        lumenRunTotal: d(1e12),
        starDew: d(42),
        trunkLevel: 40,
        canopyLevel: 35,
        canopyTier: 3,
        brokenSoilBarriers: [1, 2],
        brokenSkyBarriers: [1, 2],
      },
      meta: {
        ...base.meta,
        achievements: ['lumen_1k'],
        journalUnlocked: ['entry_awakening', 'entry_biome_1_barrier'],
      },
    };
    ready = unlockGuardian(ready, 'micelio_batedor').state;
    ready = {
      ...ready,
      meta: {
        ...ready.meta,
        guardians: {
          ...ready.meta.guardians,
          micelio_batedor: { unlocked: true, level: 4, cooldownEndAt: 999_999 },
        },
      },
    };

    const preview = previewPollination(ready);
    expect(preview.canPollinate).toBe(true);
    expect(preview.pollenGain.gte(10)).toBe(true);

    const pollRes = pollinate(ready, 20_000);
    expect(pollRes.ok).toBe(true);
    let run2 = pollRes.state;

    // Run reset verified
    expect(run2.run.lumen.eq(0)).toBe(true);
    expect(run2.run.lumenRunTotal.eq(0)).toBe(true);
    expect(run2.run.starDew.eq(0)).toBe(true);
    expect(run2.run.trunkLevel).toBe(1);
    expect(run2.run.canopyLevel).toBe(1);
    expect(run2.run.canopyTier).toBe(1);
    expect(run2.run.brokenSoilBarriers).toHaveLength(0);
    expect(run2.run.brokenSkyBarriers).toHaveLength(0);

    // Meta preserved verified
    expect(run2.stats.totalPollinations).toBe(1);
    expect(run2.meta.pollen.eq(preview.pollenGain)).toBe(true);
    expect(run2.meta.guardians['micelio_batedor']?.level).toBe(4);
    expect(run2.meta.guardians['micelio_batedor']?.cooldownEndAt).toBe(0);
    expect(run2.meta.achievements).toContain('lumen_1k');
    expect(run2.meta.journalUnlocked).toContain('entry_biome_1_barrier');
    expect(run2.meta.everBrokenSoilBarriers).toEqual([1, 2]);
    expect(run2.meta.everBrokenSkyBarriers).toEqual([1, 2]);

    // Spend pollen on impactful starter mutations and verify >= 3x run 2 acceleration
    run2 = buyMutation(run2, 'root_vitality').state;
    run2 = buyMutation(run2, 'xylem_pressure').state;
    run2 = buyMutation(run2, 'canopy_luminance').state;
    const run2Flow = evaluateFlow(run2, false);
    const run2LumenPerSec = run2Flow.effectiveRate.mul(run2Flow.lumenValue);

    expect(run2LumenPerSec.div(run1LumenPerSec).toNumber()).toBeGreaterThanOrEqual(3);

    // Verify headstart mutation applies on next pollination
    run2 = {
      ...run2,
      meta: { ...run2.meta, pollen: d(100) },
      run: { ...run2.run, lumenRunTotal: d(1e10) },
    };
    run2 = buyMutation(run2, 'root_headstart_3').state;
    run2 = buyMutation(run2, 'root_headstart_5').state;
    run2 = buyMutation(run2, 'root_starting_lumen').state;
    const run3 = pollinate(run2, 30_000).state;
    expect(run3.run.roots[5]?.unlocked).toBe(true);
    expect(run3.run.roots[6]?.unlocked).toBe(false);
    expect(run3.run.lumen.eq(500)).toBe(true);
  });

  it('runs Smart Auto-Buyer (bottleneck/cheapest/auto-unlock) and Auto-Break only for previously conquered barriers', () => {
    let state: GameState = {
      ...createInitialGameState(5000),
      meta: {
        ...createInitialGameState(5000).meta,
        pollen: d(500),
        everBrokenSoilBarriers: [1],
      },
      run: {
        ...createInitialGameState(5000).run,
        lumen: d(1e10),
        roots: {
          ...createInitialGameState(5000).run.roots,
          1: { id: 1, unlocked: true, level: 25 },
          2: { id: 2, unlocked: true, level: 1 },
          3: { id: 3, unlocked: true, level: 1 },
          4: { id: 4, unlocked: true, level: 1 },
          5: { id: 5, unlocked: true, level: 15 },
        },
        trunkLevel: 1,
        canopyLevel: 10,
      },
    };

    state = buyMutation(state, 'offline_efficiency').state;
    state = buyMutation(state, 'offline_cap').state;
    state = buyMutation(state, 'symphony_button').state;
    state = buyMutation(state, 'auto_buyer').state;
    state = buyMutation(state, 'auto_buyer').state;
    state = buyMutation(state, 'auto_buyer').state;
    state = buyMutation(state, 'auto_break_barriers').state;

    expect(getAutoBuyerIntervalSec(state)).toBeCloseTo(0.35, 5);
    expect(hasAutoBreakBarriersMutation(state)).toBe(true);

    // Soil barrier 1 was conquered previously -> auto-breaks; Sky barrier 1 was NOT -> stays unbroken.
    state = setAutoBuyerMode(state, 'bottleneck');
    const afterAuto = stepAutomation(state, 1.0, 6000);
    expect(afterAuto.run.brokenSoilBarriers).toContain(1);
    expect(afterAuto.run.brokenSkyBarriers).not.toContain(1);
    expect(afterAuto.run.roots[6]?.unlocked).toBe(true);

    // Disabling auto-break prevents breaking barriers
    const noBreak: GameState = {
      ...setAutoBreakBarriersEnabled(state, false),
      run: { ...state.run, brokenSoilBarriers: [] },
    };
    const afterNoBreak = stepAutomation(noBreak, 0.1, 6000);
    expect(afterNoBreak.run.brokenSoilBarriers).toHaveLength(0);

    // Cheapest mode upgrades lowest-cost item (trunkLevel starts at 1)
    const cheapState: GameState = {
      ...setAutoBuyerMode(state, 'cheapest'),
      meta: { ...state.meta, autoBuyerMode: 'cheapest', autoBreakBarriersEnabled: false },
      run: {
        ...createInitialGameState(5000).run,
        lumen: d(100),
        trunkLevel: 1,
        canopyLevel: 10,
      },
    };
    const afterCheap = stepAutomation(cheapState, 0.5, 6000);
    expect(afterCheap.run.roots[1]!.level).toBeGreaterThan(1);
  });
});

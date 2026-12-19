import { describe, expect, it } from 'vitest';
import { ACHIEVEMENTS } from '../../data/achievements';
import { JOURNAL_ENTRIES } from '../../data/journal';
import { MUTATIONS } from '../../data/mutations';
import { t, type TranslationKey } from '../../i18n';
import { evaluateAchievementsAndJournal } from '../achievements';
import { d } from '../decimal';
import { getGlobalMultiplier } from '../formulas';
import { createInitialGameState, type GameState } from '../types';

describe('achievements & Botanical Journal', () => {
  it('defines exactly 45 unique achievements and 22 journal entries with valid pt-BR translations', () => {
    expect(ACHIEVEMENTS).toHaveLength(45);
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(45);

    expect(JOURNAL_ENTRIES).toHaveLength(22);
    expect(new Set(JOURNAL_ENTRIES.map((e) => e.id)).size).toBe(22);

    for (const ach of ACHIEVEMENTS) {
      expect(t(ach.nameKey as TranslationKey)).not.toBe(ach.nameKey);
      expect(t(ach.descKey as TranslationKey)).not.toBe(ach.descKey);
    }

    for (const entry of JOURNAL_ENTRIES) {
      expect(t(entry.chapterKey as TranslationKey)).not.toBe(entry.chapterKey);
      expect(t(entry.titleKey as TranslationKey)).not.toBe(entry.titleKey);
      expect(t(entry.bodyKey as TranslationKey)).not.toBe(entry.bodyKey);
      expect(t(entry.hintKey as TranslationKey)).not.toBe(entry.hintKey);
    }

    for (const m of MUTATIONS) {
      expect(t(m.nameKey as TranslationKey)).not.toBe(m.nameKey);
      expect(t(m.descKey as TranslationKey)).not.toBe(m.descKey);
    }
  });

  it('grants +3% cumulative global multiplier per achievement (1.03^n)', () => {
    const base = createInitialGameState();
    expect(getGlobalMultiplier(base, false).toNumber()).toBeCloseTo(1, 8);

    const with10: GameState = {
      ...base,
      meta: {
        ...base.meta,
        achievements: ACHIEVEMENTS.slice(0, 10).map((a) => a.id),
      },
    };
    expect(getGlobalMultiplier(with10, false).toNumber()).toBeCloseTo(Math.pow(1.03, 10), 8);
  });

  it('unlocks achievements (including secret spores_50 & branch complete) and journal entries organically', () => {
    const base = createInitialGameState();
    const initialEval = evaluateAchievementsAndJournal(base);
    expect(initialEval.newlyUnlockedAchievements).toHaveLength(0);
    expect(initialEval.newlyUnlockedJournal).toHaveLength(0);

    const progressed: GameState = {
      ...base,
      stats: {
        ...base.stats,
        totalLumenAllTime: d(2000),
        totalPollinations: 1,
        sporesCaught: 50,
        cometsCaught: 1,
        resonanceNodesCaught: 1,
        eventsCaught: 52,
        symphoniesTriggered: 1,
        totalManualPulses: 12,
      },
      meta: {
        ...base.meta,
        everBrokenSoilBarriers: [1],
        mutations: {
          root_vitality: 1,
          root_cost_reduction: 1,
          root_headstart_3: 1,
          root_milestone_power: 1,
          root_headstart_5: 1,
          root_deep_synergy: 1,
          root_starting_lumen: 1,
        },
      },
    };

    const res = evaluateAchievementsAndJournal(progressed);
    expect(res.newlyUnlockedAchievements).toContain('lumen_1k');
    expect(res.newlyUnlockedAchievements).toContain('spores_50');
    expect(res.newlyUnlockedAchievements).toContain('events_all_types');
    expect(res.newlyUnlockedAchievements).toContain('mutations_branch_complete');
    expect(res.newlyUnlockedAchievements).toContain('pollinate_1');
    expect(res.newlyUnlockedJournal).toContain('entry_biome_1_barrier');
    expect(res.newlyUnlockedJournal).toContain('entry_first_pollination');
    expect(res.newlyUnlockedJournal).toContain('entry_first_symphony');
    expect(res.newlyUnlockedJournal).toContain('entry_mutations_awakened');

    // Re-evaluating the updated state yields no duplicates.
    const second = evaluateAchievementsAndJournal(res.state);
    expect(second.newlyUnlockedAchievements).toHaveLength(0);
    expect(second.newlyUnlockedJournal).toHaveLength(0);
    expect(second.state).toBe(res.state);
  });
});

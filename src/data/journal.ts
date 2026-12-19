import type { GameState } from '../core/types';

export interface JournalEntryDefinition {
  id: string;
  order: number;
  icon: string;
  chapterKey: string;
  titleKey: string;
  bodyKey: string;
  hintKey: string;
  check: (state: GameState) => boolean;
}

function getTotalMutationLevelsLocal(state: GameState): number {
  let total = 0;
  for (const value of Object.values(state.meta.mutations)) {
    if (Number.isFinite(value) && value > 0) {
      total += value;
    }
  }
  return total;
}

function getUnlockedGuardiansCountLocal(state: GameState): number {
  let count = 0;
  for (const g of Object.values(state.meta.guardians)) {
    if (g?.unlocked) {
      count += 1;
    }
  }
  return count;
}

export const JOURNAL_ENTRIES: readonly JournalEntryDefinition[] = [
  {
    id: 'entry_awakening',
    order: 1,
    icon: '🌱',
    chapterKey: 'journal.chapters.origin',
    titleKey: 'journal.entries.entry_awakening.title',
    bodyKey: 'journal.entries.entry_awakening.body',
    hintKey: 'journal.entries.entry_awakening.hint',
    check: () => true,
  },
  {
    id: 'entry_biome_1_barrier',
    order: 2,
    icon: '🪨',
    chapterKey: 'journal.chapters.depths',
    titleKey: 'journal.entries.entry_biome_1_barrier.title',
    bodyKey: 'journal.entries.entry_biome_1_barrier.body',
    hintKey: 'journal.entries.entry_biome_1_barrier.hint',
    check: (s) =>
      s.meta.everBrokenSoilBarriers.includes(1) || s.run.brokenSoilBarriers.includes(1),
  },
  {
    id: 'entry_biome_2_barrier',
    order: 3,
    icon: '🕸️',
    chapterKey: 'journal.chapters.depths',
    titleKey: 'journal.entries.entry_biome_2_barrier.title',
    bodyKey: 'journal.entries.entry_biome_2_barrier.body',
    hintKey: 'journal.entries.entry_biome_2_barrier.hint',
    check: (s) =>
      s.meta.everBrokenSoilBarriers.includes(2) || s.run.brokenSoilBarriers.includes(2),
  },
  {
    id: 'entry_biome_3_barrier',
    order: 4,
    icon: '💎',
    chapterKey: 'journal.chapters.depths',
    titleKey: 'journal.entries.entry_biome_3_barrier.title',
    bodyKey: 'journal.entries.entry_biome_3_barrier.body',
    hintKey: 'journal.entries.entry_biome_3_barrier.hint',
    check: (s) =>
      s.meta.everBrokenSoilBarriers.includes(3) || s.run.brokenSoilBarriers.includes(3),
  },
  {
    id: 'entry_biome_4_barrier',
    order: 5,
    icon: '🌋',
    chapterKey: 'journal.chapters.depths',
    titleKey: 'journal.entries.entry_biome_4_barrier.title',
    bodyKey: 'journal.entries.entry_biome_4_barrier.body',
    hintKey: 'journal.entries.entry_biome_4_barrier.hint',
    check: (s) =>
      s.meta.everBrokenSoilBarriers.includes(4) || s.run.brokenSoilBarriers.includes(4),
  },
  {
    id: 'entry_biome_5_barrier',
    order: 6,
    icon: '🔮',
    chapterKey: 'journal.chapters.depths',
    titleKey: 'journal.entries.entry_biome_5_barrier.title',
    bodyKey: 'journal.entries.entry_biome_5_barrier.body',
    hintKey: 'journal.entries.entry_biome_5_barrier.hint',
    check: (s) =>
      s.meta.everBrokenSoilBarriers.includes(5) || s.run.brokenSoilBarriers.includes(5),
  },
  {
    id: 'entry_biome_6_heart',
    order: 7,
    icon: '💗',
    chapterKey: 'journal.chapters.depths',
    titleKey: 'journal.entries.entry_biome_6_heart.title',
    bodyKey: 'journal.entries.entry_biome_6_heart.body',
    hintKey: 'journal.entries.entry_biome_6_heart.hint',
    check: (s) => s.stats.highestRootUnlocked >= 30 || Boolean(s.run.roots[30]?.unlocked),
  },
  {
    id: 'entry_canopy_2',
    order: 8,
    icon: '☁️',
    chapterKey: 'journal.chapters.skies',
    titleKey: 'journal.entries.entry_canopy_2.title',
    bodyKey: 'journal.entries.entry_canopy_2.body',
    hintKey: 'journal.entries.entry_canopy_2.hint',
    check: (s) => Math.max(s.stats.highestCanopyTier, s.run.canopyTier) >= 2,
  },
  {
    id: 'entry_canopy_3',
    order: 9,
    icon: '🌈',
    chapterKey: 'journal.chapters.skies',
    titleKey: 'journal.entries.entry_canopy_3.title',
    bodyKey: 'journal.entries.entry_canopy_3.body',
    hintKey: 'journal.entries.entry_canopy_3.hint',
    check: (s) => Math.max(s.stats.highestCanopyTier, s.run.canopyTier) >= 3,
  },
  {
    id: 'entry_canopy_4',
    order: 10,
    icon: '🛰️',
    chapterKey: 'journal.chapters.skies',
    titleKey: 'journal.entries.entry_canopy_4.title',
    bodyKey: 'journal.entries.entry_canopy_4.body',
    hintKey: 'journal.entries.entry_canopy_4.hint',
    check: (s) => Math.max(s.stats.highestCanopyTier, s.run.canopyTier) >= 4,
  },
  {
    id: 'entry_canopy_5',
    order: 11,
    icon: '🪐',
    chapterKey: 'journal.chapters.skies',
    titleKey: 'journal.entries.entry_canopy_5.title',
    bodyKey: 'journal.entries.entry_canopy_5.body',
    hintKey: 'journal.entries.entry_canopy_5.hint',
    check: (s) => Math.max(s.stats.highestCanopyTier, s.run.canopyTier) >= 5,
  },
  {
    id: 'entry_canopy_6',
    order: 12,
    icon: '👑',
    chapterKey: 'journal.chapters.skies',
    titleKey: 'journal.entries.entry_canopy_6.title',
    bodyKey: 'journal.entries.entry_canopy_6.body',
    hintKey: 'journal.entries.entry_canopy_6.hint',
    check: (s) => Math.max(s.stats.highestCanopyTier, s.run.canopyTier) >= 6,
  },
  {
    id: 'entry_first_guardian',
    order: 13,
    icon: '🦋',
    chapterKey: 'journal.chapters.symbiosis',
    titleKey: 'journal.entries.entry_first_guardian.title',
    bodyKey: 'journal.entries.entry_first_guardian.body',
    hintKey: 'journal.entries.entry_first_guardian.hint',
    check: (s) => getUnlockedGuardiansCountLocal(s) >= 1,
  },
  {
    id: 'entry_first_symphony',
    order: 14,
    icon: '🎵',
    chapterKey: 'journal.chapters.symbiosis',
    titleKey: 'journal.entries.entry_first_symphony.title',
    bodyKey: 'journal.entries.entry_first_symphony.body',
    hintKey: 'journal.entries.entry_first_symphony.hint',
    check: (s) => s.stats.symphoniesTriggered >= 1,
  },
  {
    id: 'entry_first_pollination',
    order: 15,
    icon: '🍂',
    chapterKey: 'journal.chapters.cycles',
    titleKey: 'journal.entries.entry_first_pollination.title',
    bodyKey: 'journal.entries.entry_first_pollination.body',
    hintKey: 'journal.entries.entry_first_pollination.hint',
    check: (s) => s.stats.totalPollinations >= 1,
  },
  {
    id: 'entry_mutations_awakened',
    order: 16,
    icon: '🧬',
    chapterKey: 'journal.chapters.cycles',
    titleKey: 'journal.entries.entry_mutations_awakened.title',
    bodyKey: 'journal.entries.entry_mutations_awakened.body',
    hintKey: 'journal.entries.entry_mutations_awakened.hint',
    check: (s) => getTotalMutationLevelsLocal(s) >= 5,
  },
  {
    id: 'entry_planet_gaia_complete',
    order: 17,
    icon: '🌍',
    chapterKey: 'journal.chapters.cosmos',
    titleKey: 'journal.entries.entry_planet_gaia_complete.title',
    bodyKey: 'journal.entries.entry_planet_gaia_complete.body',
    hintKey: 'journal.entries.entry_planet_gaia_complete.hint',
    check: (s) => s.meta.completedPlanets.includes('gaia'),
  },
  {
    id: 'entry_planet_cristalia',
    order: 18,
    icon: '💎',
    chapterKey: 'journal.chapters.cosmos',
    titleKey: 'journal.entries.entry_planet_cristalia.title',
    bodyKey: 'journal.entries.entry_planet_cristalia.body',
    hintKey: 'journal.entries.entry_planet_cristalia.hint',
    check: (s) =>
      s.meta.activePlanetId === 'cristalia' || s.meta.completedPlanets.includes('cristalia'),
  },
  {
    id: 'entry_planet_ignis',
    order: 19,
    icon: '🔥',
    chapterKey: 'journal.chapters.cosmos',
    titleKey: 'journal.entries.entry_planet_ignis.title',
    bodyKey: 'journal.entries.entry_planet_ignis.body',
    hintKey: 'journal.entries.entry_planet_ignis.hint',
    check: (s) =>
      s.meta.activePlanetId === 'ignis' || s.meta.completedPlanets.includes('ignis'),
  },
  {
    id: 'entry_planet_vespera',
    order: 20,
    icon: '🪐',
    chapterKey: 'journal.chapters.cosmos',
    titleKey: 'journal.entries.entry_planet_vespera.title',
    bodyKey: 'journal.entries.entry_planet_vespera.body',
    hintKey: 'journal.entries.entry_planet_vespera.hint',
    check: (s) =>
      s.meta.activePlanetId === 'vespera' || s.meta.completedPlanets.includes('vespera'),
  },
  {
    id: 'entry_planet_eter',
    order: 21,
    icon: '🌌',
    chapterKey: 'journal.chapters.cosmos',
    titleKey: 'journal.entries.entry_planet_eter.title',
    bodyKey: 'journal.entries.entry_planet_eter.body',
    hintKey: 'journal.entries.entry_planet_eter.hint',
    check: (s) =>
      s.meta.activePlanetId === 'eter' || s.meta.completedPlanets.includes('eter'),
  },
  {
    id: 'entry_true_ending',
    order: 22,
    icon: '✨',
    chapterKey: 'journal.chapters.cosmos',
    titleKey: 'journal.entries.entry_true_ending.title',
    bodyKey: 'journal.entries.entry_true_ending.body',
    hintKey: 'journal.entries.entry_true_ending.hint',
    check: (s) => s.stats.completedAt !== null || s.meta.endlessModeUnlocked,
  },
] as const;

import { ACHIEVEMENTS } from '../data/achievements';
import { JOURNAL_ENTRIES } from '../data/journal';
import type { GameState } from './types';

export interface AchievementJournalEvaluation {
  state: GameState;
  newlyUnlockedAchievements: string[];
  newlyUnlockedJournal: string[];
}

export function evaluateAchievementsAndJournal(
  state: GameState,
): AchievementJournalEvaluation {
  const existingAch = new Set(state.meta.achievements);
  const newlyUnlockedAchievements: string[] = [];

  for (const ach of ACHIEVEMENTS) {
    if (!existingAch.has(ach.id) && ach.check(state)) {
      newlyUnlockedAchievements.push(ach.id);
    }
  }

  const existingJournal = new Set(state.meta.journalUnlocked);
  const newlyUnlockedJournal: string[] = [];

  for (const entry of JOURNAL_ENTRIES) {
    if (!existingJournal.has(entry.id) && entry.check(state)) {
      newlyUnlockedJournal.push(entry.id);
    }
  }

  if (newlyUnlockedAchievements.length === 0 && newlyUnlockedJournal.length === 0) {
    return {
      state,
      newlyUnlockedAchievements,
      newlyUnlockedJournal,
    };
  }

  return {
    state: {
      ...state,
      meta: {
        ...state.meta,
        achievements:
          newlyUnlockedAchievements.length > 0
            ? [...state.meta.achievements, ...newlyUnlockedAchievements]
            : state.meta.achievements,
        journalUnlocked:
          newlyUnlockedJournal.length > 0
            ? [...state.meta.journalUnlocked, ...newlyUnlockedJournal]
            : state.meta.journalUnlocked,
      },
    },
    newlyUnlockedAchievements,
    newlyUnlockedJournal,
  };
}

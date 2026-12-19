import { d } from '../core/decimal';
import type { GameState } from '../core/types';
import { MUTATION_BRANCHES, getMutationsByBranch } from './mutations';

export type AchievementCategory =
  | 'roots'
  | 'canopy'
  | 'flow'
  | 'economy'
  | 'guardians'
  | 'prestige';

export interface AchievementDefinition {
  id: string;
  category: AchievementCategory;
  icon: string;
  nameKey: string;
  descKey: string;
  secret?: boolean;
  check: (state: GameState) => boolean;
}

function getMaxRootUnlocked(state: GameState): number {
  let maxId = state.stats.highestRootUnlocked;
  for (let i = 1; i <= 30; i += 1) {
    if (state.run.roots[i]?.unlocked && i > maxId) {
      maxId = i;
    }
  }
  return maxId;
}

function getMaxRootLevel(state: GameState): number {
  let maxLevel = 0;
  for (let i = 1; i <= 30; i += 1) {
    const lvl = state.run.roots[i]?.level ?? 0;
    if (lvl > maxLevel) {
      maxLevel = lvl;
    }
  }
  return maxLevel;
}

function getUnlockedGuardiansCount(state: GameState): number {
  let count = 0;
  for (const g of Object.values(state.meta.guardians)) {
    if (g?.unlocked) {
      count += 1;
    }
  }
  return count;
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

function hasCompletedAnyMutationBranch(state: GameState): boolean {
  return MUTATION_BRANCHES.some((branch) => {
    const nodes = getMutationsByBranch(branch.id);
    return nodes.length > 0 && nodes.every((n) => (state.meta.mutations[n.id] ?? 0) >= 1);
  });
}

function getTotalEverBrokenBarriers(state: GameState): number {
  const soil = new Set([...state.meta.everBrokenSoilBarriers, ...state.run.brokenSoilBarriers]);
  const sky = new Set([...state.meta.everBrokenSkyBarriers, ...state.run.brokenSkyBarriers]);
  return soil.size + sky.size;
}

export const ACHIEVEMENTS: readonly AchievementDefinition[] = [
  // ================= ROOTS (8) =================
  {
    id: 'root_node_2',
    category: 'roots',
    icon: '🌱',
    nameKey: 'achievements.items.root_node_2.name',
    descKey: 'achievements.items.root_node_2.desc',
    check: (s) => getMaxRootUnlocked(s) >= 2,
  },
  {
    id: 'root_node_5',
    category: 'roots',
    icon: '🌿',
    nameKey: 'achievements.items.root_node_5.name',
    descKey: 'achievements.items.root_node_5.desc',
    check: (s) => getMaxRootUnlocked(s) >= 5,
  },
  {
    id: 'root_node_10',
    category: 'roots',
    icon: '🍄',
    nameKey: 'achievements.items.root_node_10.name',
    descKey: 'achievements.items.root_node_10.desc',
    check: (s) => getMaxRootUnlocked(s) >= 10,
  },
  {
    id: 'root_node_15',
    category: 'roots',
    icon: '💎',
    nameKey: 'achievements.items.root_node_15.name',
    descKey: 'achievements.items.root_node_15.desc',
    check: (s) => getMaxRootUnlocked(s) >= 15,
  },
  {
    id: 'root_node_20',
    category: 'roots',
    icon: '🌋',
    nameKey: 'achievements.items.root_node_20.name',
    descKey: 'achievements.items.root_node_20.desc',
    check: (s) => getMaxRootUnlocked(s) >= 20,
  },
  {
    id: 'root_node_25',
    category: 'roots',
    icon: '🔮',
    nameKey: 'achievements.items.root_node_25.name',
    descKey: 'achievements.items.root_node_25.desc',
    check: (s) => getMaxRootUnlocked(s) >= 25,
  },
  {
    id: 'root_node_30',
    category: 'roots',
    icon: '🌌',
    nameKey: 'achievements.items.root_node_30.name',
    descKey: 'achievements.items.root_node_30.desc',
    check: (s) => getMaxRootUnlocked(s) >= 30,
  },
  {
    id: 'root_level_100',
    category: 'roots',
    icon: '🏆',
    nameKey: 'achievements.items.root_level_100.name',
    descKey: 'achievements.items.root_level_100.desc',
    check: (s) => getMaxRootLevel(s) >= 100,
  },

  // ================= CANOPY & TRUNK (7) =================
  {
    id: 'canopy_tier_2',
    category: 'canopy',
    icon: '☁️',
    nameKey: 'achievements.items.canopy_tier_2.name',
    descKey: 'achievements.items.canopy_tier_2.desc',
    check: (s) => Math.max(s.stats.highestCanopyTier, s.run.canopyTier) >= 2,
  },
  {
    id: 'canopy_tier_3',
    category: 'canopy',
    icon: '🌈',
    nameKey: 'achievements.items.canopy_tier_3.name',
    descKey: 'achievements.items.canopy_tier_3.desc',
    check: (s) => Math.max(s.stats.highestCanopyTier, s.run.canopyTier) >= 3,
  },
  {
    id: 'canopy_tier_4',
    category: 'canopy',
    icon: '🛰️',
    nameKey: 'achievements.items.canopy_tier_4.name',
    descKey: 'achievements.items.canopy_tier_4.desc',
    check: (s) => Math.max(s.stats.highestCanopyTier, s.run.canopyTier) >= 4,
  },
  {
    id: 'canopy_tier_5',
    category: 'canopy',
    icon: '🪐',
    nameKey: 'achievements.items.canopy_tier_5.name',
    descKey: 'achievements.items.canopy_tier_5.desc',
    check: (s) => Math.max(s.stats.highestCanopyTier, s.run.canopyTier) >= 5,
  },
  {
    id: 'canopy_tier_6',
    category: 'canopy',
    icon: '👑',
    nameKey: 'achievements.items.canopy_tier_6.name',
    descKey: 'achievements.items.canopy_tier_6.desc',
    check: (s) => Math.max(s.stats.highestCanopyTier, s.run.canopyTier) >= 6,
  },
  {
    id: 'trunk_level_50',
    category: 'canopy',
    icon: '🌳',
    nameKey: 'achievements.items.trunk_level_50.name',
    descKey: 'achievements.items.trunk_level_50.desc',
    check: (s) => s.run.trunkLevel >= 50,
  },
  {
    id: 'canopy_level_50',
    category: 'canopy',
    icon: '🌸',
    nameKey: 'achievements.items.canopy_level_50.name',
    descKey: 'achievements.items.canopy_level_50.desc',
    check: (s) => s.run.canopyLevel >= 50,
  },

  // ================= FLOW & BARRIERS (6) =================
  {
    id: 'manual_pulse_10',
    category: 'flow',
    icon: '👆',
    nameKey: 'achievements.items.manual_pulse_10.name',
    descKey: 'achievements.items.manual_pulse_10.desc',
    check: (s) => s.stats.totalManualPulses >= 10,
  },
  {
    id: 'harmonic_first',
    category: 'flow',
    icon: '⚖️',
    nameKey: 'achievements.items.harmonic_first.name',
    descKey: 'achievements.items.harmonic_first.desc',
    check: (s) => Math.max(s.stats.maxHarmonicStreakSec, s.run.harmonicResonanceStreakSec) >= 5,
  },
  {
    id: 'harmonic_60s',
    category: 'flow',
    icon: '🎶',
    nameKey: 'achievements.items.harmonic_60s.name',
    descKey: 'achievements.items.harmonic_60s.desc',
    check: (s) => Math.max(s.stats.maxHarmonicStreakSec, s.run.harmonicResonanceStreakSec) >= 60,
  },
  {
    id: 'harmonic_300s',
    category: 'flow',
    icon: '🎼',
    nameKey: 'achievements.items.harmonic_300s.name',
    descKey: 'achievements.items.harmonic_300s.desc',
    check: (s) => Math.max(s.stats.maxHarmonicStreakSec, s.run.harmonicResonanceStreakSec) >= 300,
  },
  {
    id: 'barriers_first',
    category: 'flow',
    icon: '⛏️',
    nameKey: 'achievements.items.barriers_first.name',
    descKey: 'achievements.items.barriers_first.desc',
    check: (s) => getTotalEverBrokenBarriers(s) >= 1,
  },
  {
    id: 'barriers_10',
    category: 'flow',
    icon: '💥',
    nameKey: 'achievements.items.barriers_10.name',
    descKey: 'achievements.items.barriers_10.desc',
    check: (s) => getTotalEverBrokenBarriers(s) >= 10,
  },

  // ================= ECONOMY (7) =================
  {
    id: 'lumen_1k',
    category: 'economy',
    icon: '✨',
    nameKey: 'achievements.items.lumen_1k.name',
    descKey: 'achievements.items.lumen_1k.desc',
    check: (s) => s.stats.totalLumenAllTime.gte(d(1e3)),
  },
  {
    id: 'lumen_1m',
    category: 'economy',
    icon: '💫',
    nameKey: 'achievements.items.lumen_1m.name',
    descKey: 'achievements.items.lumen_1m.desc',
    check: (s) => s.stats.totalLumenAllTime.gte(d(1e6)),
  },
  {
    id: 'lumen_1b',
    category: 'economy',
    icon: '🌟',
    nameKey: 'achievements.items.lumen_1b.name',
    descKey: 'achievements.items.lumen_1b.desc',
    check: (s) => s.stats.totalLumenAllTime.gte(d(1e9)),
  },
  {
    id: 'lumen_1t',
    category: 'economy',
    icon: '☀️',
    nameKey: 'achievements.items.lumen_1t.name',
    descKey: 'achievements.items.lumen_1t.desc',
    check: (s) => s.stats.totalLumenAllTime.gte(d(1e12)),
  },
  {
    id: 'lumen_1qi',
    category: 'economy',
    icon: '🌠',
    nameKey: 'achievements.items.lumen_1qi.name',
    descKey: 'achievements.items.lumen_1qi.desc',
    check: (s) => s.stats.totalLumenAllTime.gte(d(1e18)),
  },
  {
    id: 'lumen_1dc',
    category: 'economy',
    icon: '🪩',
    nameKey: 'achievements.items.lumen_1dc.name',
    descKey: 'achievements.items.lumen_1dc.desc',
    check: (s) => s.stats.totalLumenAllTime.gte(d(1e33)),
  },
  {
    id: 'stardew_100',
    category: 'economy',
    icon: '💧',
    nameKey: 'achievements.items.stardew_100.name',
    descKey: 'achievements.items.stardew_100.desc',
    check: (s) => s.run.starDew.gte(d(100)),
  },

  // ================= GUARDIANS & SYMPHONY (7) =================
  {
    id: 'guardian_1',
    category: 'guardians',
    icon: '🦋',
    nameKey: 'achievements.items.guardian_1.name',
    descKey: 'achievements.items.guardian_1.desc',
    check: (s) => getUnlockedGuardiansCount(s) >= 1,
  },
  {
    id: 'guardian_3',
    category: 'guardians',
    icon: '🐚',
    nameKey: 'achievements.items.guardian_3.name',
    descKey: 'achievements.items.guardian_3.desc',
    check: (s) => getUnlockedGuardiansCount(s) >= 3,
  },
  {
    id: 'guardian_6',
    category: 'guardians',
    icon: '🦉',
    nameKey: 'achievements.items.guardian_6.name',
    descKey: 'achievements.items.guardian_6.desc',
    check: (s) => getUnlockedGuardiansCount(s) >= 6,
  },
  {
    id: 'guardian_11',
    category: 'guardians',
    icon: '🪼',
    nameKey: 'achievements.items.guardian_11.name',
    descKey: 'achievements.items.guardian_11.desc',
    check: (s) => getUnlockedGuardiansCount(s) >= 11,
  },
  {
    id: 'symphony_1',
    category: 'guardians',
    icon: '🎵',
    nameKey: 'achievements.items.symphony_1.name',
    descKey: 'achievements.items.symphony_1.desc',
    check: (s) => s.stats.symphoniesTriggered >= 1,
  },
  {
    id: 'symphony_10',
    category: 'guardians',
    icon: '🎶',
    nameKey: 'achievements.items.symphony_10.name',
    descKey: 'achievements.items.symphony_10.desc',
    check: (s) => s.stats.symphoniesTriggered >= 10,
  },
  {
    id: 'symphony_50',
    category: 'guardians',
    icon: '🎻',
    nameKey: 'achievements.items.symphony_50.name',
    descKey: 'achievements.items.symphony_50.desc',
    check: (s) => s.stats.symphoniesTriggered >= 50,
  },

  // ================= PRESTIGE, MUTATIONS & EVENTS (10) =================
  {
    id: 'pollinate_1',
    category: 'prestige',
    icon: '🍂',
    nameKey: 'achievements.items.pollinate_1.name',
    descKey: 'achievements.items.pollinate_1.desc',
    check: (s) => s.stats.totalPollinations >= 1,
  },
  {
    id: 'pollinate_5',
    category: 'prestige',
    icon: '🌬️',
    nameKey: 'achievements.items.pollinate_5.name',
    descKey: 'achievements.items.pollinate_5.desc',
    check: (s) => s.stats.totalPollinations >= 5,
  },
  {
    id: 'pollinate_15',
    category: 'prestige',
    icon: '🌺',
    nameKey: 'achievements.items.pollinate_15.name',
    descKey: 'achievements.items.pollinate_15.desc',
    check: (s) => s.stats.totalPollinations >= 15,
  },
  {
    id: 'pollen_100',
    category: 'prestige',
    icon: '🟡',
    nameKey: 'achievements.items.pollen_100.name',
    descKey: 'achievements.items.pollen_100.desc',
    check: (s) => s.meta.pollenLifetime.gte(d(100)),
  },
  {
    id: 'mutations_5',
    category: 'prestige',
    icon: '🧬',
    nameKey: 'achievements.items.mutations_5.name',
    descKey: 'achievements.items.mutations_5.desc',
    check: (s) => getTotalMutationLevelsLocal(s) >= 5,
  },
  {
    id: 'mutations_20',
    category: 'prestige',
    icon: '🔬',
    nameKey: 'achievements.items.mutations_20.name',
    descKey: 'achievements.items.mutations_20.desc',
    check: (s) => getTotalMutationLevelsLocal(s) >= 20,
  },
  {
    id: 'mutations_branch_complete',
    category: 'prestige',
    icon: '🌿',
    nameKey: 'achievements.items.mutations_branch_complete.name',
    descKey: 'achievements.items.mutations_branch_complete.desc',
    check: (s) => hasCompletedAnyMutationBranch(s),
  },
  {
    id: 'events_1',
    category: 'prestige',
    icon: '☄️',
    nameKey: 'achievements.items.events_1.name',
    descKey: 'achievements.items.events_1.desc',
    check: (s) => s.stats.eventsCaught >= 1,
  },
  {
    id: 'events_all_types',
    category: 'prestige',
    icon: '🎯',
    nameKey: 'achievements.items.events_all_types.name',
    descKey: 'achievements.items.events_all_types.desc',
    check: (s) =>
      s.stats.sporesCaught >= 1 &&
      s.stats.cometsCaught >= 1 &&
      s.stats.resonanceNodesCaught >= 1,
  },
  {
    id: 'spores_50',
    category: 'prestige',
    icon: '🍄',
    nameKey: 'achievements.items.spores_50.name',
    descKey: 'achievements.items.spores_50.desc',
    secret: true,
    check: (s) => s.stats.sporesCaught >= 50,
  },
] as const;

export const ACHIEVEMENT_CATEGORIES: readonly { id: AchievementCategory | 'all'; icon: string; labelKey: string }[] = [
  { id: 'all', icon: '🏅', labelKey: 'achievements.categories.all' },
  { id: 'roots', icon: '🌱', labelKey: 'achievements.categories.roots' },
  { id: 'canopy', icon: '✨', labelKey: 'achievements.categories.canopy' },
  { id: 'flow', icon: '⚖️', labelKey: 'achievements.categories.flow' },
  { id: 'economy', icon: '💫', labelKey: 'achievements.categories.economy' },
  { id: 'guardians', icon: '🦋', labelKey: 'achievements.categories.guardians' },
  { id: 'prestige', icon: '🍂', labelKey: 'achievements.categories.prestige' },
] as const;

export type MutationBranch = 'roots' | 'xylem' | 'canopy' | 'symbiosis';

export type MutationId =
  // Branch: roots (7)
  | 'root_vitality'
  | 'root_cost_reduction'
  | 'root_headstart_3'
  | 'root_milestone_power'
  | 'root_headstart_5'
  | 'root_deep_synergy'
  | 'root_starting_lumen'
  // Branch: xylem (7)
  | 'xylem_pressure'
  | 'xylem_cost_reduction'
  | 'harmonic_boost_1'
  | 'trunk_slot_2'
  | 'harmonic_boost_2'
  | 'harmonic_tolerance'
  | 'xylem_buffer_surge'
  // Branch: canopy (7)
  | 'canopy_luminance'
  | 'canopy_cost_reduction'
  | 'canopy_dew_surge'
  | 'canopy_slot_2'
  | 'pollen_harvest'
  | 'canopy_slot_3'
  | 'canopy_crit_bloom'
  // Branch: symbiosis (7)
  | 'offline_efficiency'
  | 'symphony_button'
  | 'offline_cap'
  | 'auto_buyer'
  | 'auto_break_barriers'
  | 'guardian_cooldown_mastery'
  | 'event_magnet';

export interface MutationBranchMeta {
  id: MutationBranch;
  icon: string;
  accent: string;
  nameKey: string;
  descKey: string;
}

export interface MutationDefinition {
  id: MutationId;
  branch: MutationBranch;
  tier: 1 | 2 | 3 | 4;
  icon: string;
  nameKey: string;
  descKey: string;
  maxLevel: number;
  baseCost: number;
  costRatio: number;
  requires: readonly MutationId[];
}

export const MUTATION_BRANCHES: readonly MutationBranchMeta[] = [
  {
    id: 'roots',
    icon: '🌱',
    accent: '#296D4C',
    nameKey: 'mutations.branches.roots.name',
    descKey: 'mutations.branches.roots.desc',
  },
  {
    id: 'xylem',
    icon: '💧',
    accent: '#1E73A6',
    nameKey: 'mutations.branches.xylem.name',
    descKey: 'mutations.branches.xylem.desc',
  },
  {
    id: 'canopy',
    icon: '✨',
    accent: '#B87B14',
    nameKey: 'mutations.branches.canopy.name',
    descKey: 'mutations.branches.canopy.desc',
  },
  {
    id: 'symbiosis',
    icon: '🦋',
    accent: '#5C4496',
    nameKey: 'mutations.branches.symbiosis.name',
    descKey: 'mutations.branches.symbiosis.desc',
  },
] as const;

export const MUTATIONS: readonly MutationDefinition[] = [
  // ================= ROOTS (7 nodes) =================
  {
    id: 'root_vitality',
    branch: 'roots',
    tier: 1,
    icon: '🌿',
    nameKey: 'mutations.nodes.root_vitality.name',
    descKey: 'mutations.nodes.root_vitality.desc',
    maxLevel: 5,
    baseCost: 1,
    costRatio: 2.2,
    requires: [],
  },
  {
    id: 'root_cost_reduction',
    branch: 'roots',
    tier: 2,
    icon: '🪶',
    nameKey: 'mutations.nodes.root_cost_reduction.name',
    descKey: 'mutations.nodes.root_cost_reduction.desc',
    maxLevel: 5,
    baseCost: 2,
    costRatio: 2.5,
    requires: ['root_vitality'],
  },
  {
    id: 'root_headstart_3',
    branch: 'roots',
    tier: 2,
    icon: '🌱',
    nameKey: 'mutations.nodes.root_headstart_3.name',
    descKey: 'mutations.nodes.root_headstart_3.desc',
    maxLevel: 1,
    baseCost: 3,
    costRatio: 1,
    requires: ['root_vitality'],
  },
  {
    id: 'root_milestone_power',
    branch: 'roots',
    tier: 3,
    icon: '💎',
    nameKey: 'mutations.nodes.root_milestone_power.name',
    descKey: 'mutations.nodes.root_milestone_power.desc',
    maxLevel: 4,
    baseCost: 5,
    costRatio: 2.6,
    requires: ['root_cost_reduction'],
  },
  {
    id: 'root_headstart_5',
    branch: 'roots',
    tier: 3,
    icon: '🌳',
    nameKey: 'mutations.nodes.root_headstart_5.name',
    descKey: 'mutations.nodes.root_headstart_5.desc',
    maxLevel: 1,
    baseCost: 8,
    costRatio: 1,
    requires: ['root_headstart_3'],
  },
  {
    id: 'root_deep_synergy',
    branch: 'roots',
    tier: 4,
    icon: '🕸️',
    nameKey: 'mutations.nodes.root_deep_synergy.name',
    descKey: 'mutations.nodes.root_deep_synergy.desc',
    maxLevel: 3,
    baseCost: 15,
    costRatio: 3,
    requires: ['root_milestone_power'],
  },
  {
    id: 'root_starting_lumen',
    branch: 'roots',
    tier: 4,
    icon: '🪙',
    nameKey: 'mutations.nodes.root_starting_lumen.name',
    descKey: 'mutations.nodes.root_starting_lumen.desc',
    maxLevel: 3,
    baseCost: 12,
    costRatio: 3,
    requires: ['root_headstart_5'],
  },

  // ================= XYLEM (7 nodes) =================
  {
    id: 'xylem_pressure',
    branch: 'xylem',
    tier: 1,
    icon: '💨',
    nameKey: 'mutations.nodes.xylem_pressure.name',
    descKey: 'mutations.nodes.xylem_pressure.desc',
    maxLevel: 5,
    baseCost: 1,
    costRatio: 2.2,
    requires: [],
  },
  {
    id: 'xylem_cost_reduction',
    branch: 'xylem',
    tier: 2,
    icon: '🔧',
    nameKey: 'mutations.nodes.xylem_cost_reduction.name',
    descKey: 'mutations.nodes.xylem_cost_reduction.desc',
    maxLevel: 5,
    baseCost: 2,
    costRatio: 2.5,
    requires: ['xylem_pressure'],
  },
  {
    id: 'harmonic_boost_1',
    branch: 'xylem',
    tier: 2,
    icon: '🎼',
    nameKey: 'mutations.nodes.harmonic_boost_1.name',
    descKey: 'mutations.nodes.harmonic_boost_1.desc',
    maxLevel: 1,
    baseCost: 3,
    costRatio: 1,
    requires: ['xylem_pressure'],
  },
  {
    id: 'trunk_slot_2',
    branch: 'xylem',
    tier: 3,
    icon: '🐚',
    nameKey: 'mutations.nodes.trunk_slot_2.name',
    descKey: 'mutations.nodes.trunk_slot_2.desc',
    maxLevel: 1,
    baseCost: 6,
    costRatio: 1,
    requires: ['xylem_cost_reduction'],
  },
  {
    id: 'harmonic_boost_2',
    branch: 'xylem',
    tier: 3,
    icon: '🌟',
    nameKey: 'mutations.nodes.harmonic_boost_2.name',
    descKey: 'mutations.nodes.harmonic_boost_2.desc',
    maxLevel: 1,
    baseCost: 12,
    costRatio: 1,
    requires: ['harmonic_boost_1'],
  },
  {
    id: 'harmonic_tolerance',
    branch: 'xylem',
    tier: 4,
    icon: '⚖️',
    nameKey: 'mutations.nodes.harmonic_tolerance.name',
    descKey: 'mutations.nodes.harmonic_tolerance.desc',
    maxLevel: 2,
    baseCost: 16,
    costRatio: 2.8,
    requires: ['harmonic_boost_2'],
  },
  {
    id: 'xylem_buffer_surge',
    branch: 'xylem',
    tier: 4,
    icon: '🌊',
    nameKey: 'mutations.nodes.xylem_buffer_surge.name',
    descKey: 'mutations.nodes.xylem_buffer_surge.desc',
    maxLevel: 3,
    baseCost: 18,
    costRatio: 3,
    requires: ['trunk_slot_2'],
  },

  // ================= CANOPY (7 nodes) =================
  {
    id: 'canopy_luminance',
    branch: 'canopy',
    tier: 1,
    icon: '☀️',
    nameKey: 'mutations.nodes.canopy_luminance.name',
    descKey: 'mutations.nodes.canopy_luminance.desc',
    maxLevel: 5,
    baseCost: 1,
    costRatio: 2.2,
    requires: [],
  },
  {
    id: 'canopy_cost_reduction',
    branch: 'canopy',
    tier: 2,
    icon: '🍃',
    nameKey: 'mutations.nodes.canopy_cost_reduction.name',
    descKey: 'mutations.nodes.canopy_cost_reduction.desc',
    maxLevel: 5,
    baseCost: 2,
    costRatio: 2.5,
    requires: ['canopy_luminance'],
  },
  {
    id: 'canopy_dew_surge',
    branch: 'canopy',
    tier: 2,
    icon: '💧',
    nameKey: 'mutations.nodes.canopy_dew_surge.name',
    descKey: 'mutations.nodes.canopy_dew_surge.desc',
    maxLevel: 4,
    baseCost: 3,
    costRatio: 2.4,
    requires: ['canopy_luminance'],
  },
  {
    id: 'canopy_slot_2',
    branch: 'canopy',
    tier: 3,
    icon: '🪽',
    nameKey: 'mutations.nodes.canopy_slot_2.name',
    descKey: 'mutations.nodes.canopy_slot_2.desc',
    maxLevel: 1,
    baseCost: 6,
    costRatio: 1,
    requires: ['canopy_cost_reduction'],
  },
  {
    id: 'pollen_harvest',
    branch: 'canopy',
    tier: 3,
    icon: '🍂',
    nameKey: 'mutations.nodes.pollen_harvest.name',
    descKey: 'mutations.nodes.pollen_harvest.desc',
    maxLevel: 5,
    baseCost: 5,
    costRatio: 2.5,
    requires: ['canopy_dew_surge'],
  },
  {
    id: 'canopy_slot_3',
    branch: 'canopy',
    tier: 4,
    icon: '👑',
    nameKey: 'mutations.nodes.canopy_slot_3.name',
    descKey: 'mutations.nodes.canopy_slot_3.desc',
    maxLevel: 1,
    baseCost: 18,
    costRatio: 1,
    requires: ['canopy_slot_2'],
  },
  {
    id: 'canopy_crit_bloom',
    branch: 'canopy',
    tier: 4,
    icon: '💠',
    nameKey: 'mutations.nodes.canopy_crit_bloom.name',
    descKey: 'mutations.nodes.canopy_crit_bloom.desc',
    maxLevel: 3,
    baseCost: 14,
    costRatio: 2.8,
    requires: ['pollen_harvest'],
  },

  // ================= SYMBIOSIS (7 nodes) =================
  {
    id: 'offline_efficiency',
    branch: 'symbiosis',
    tier: 1,
    icon: '🌙',
    nameKey: 'mutations.nodes.offline_efficiency.name',
    descKey: 'mutations.nodes.offline_efficiency.desc',
    maxLevel: 6,
    baseCost: 1,
    costRatio: 2,
    requires: [],
  },
  {
    id: 'symphony_button',
    branch: 'symbiosis',
    tier: 2,
    icon: '🎵',
    nameKey: 'mutations.nodes.symphony_button.name',
    descKey: 'mutations.nodes.symphony_button.desc',
    maxLevel: 1,
    baseCost: 2,
    costRatio: 1,
    requires: ['offline_efficiency'],
  },
  {
    id: 'offline_cap',
    branch: 'symbiosis',
    tier: 2,
    icon: '⏳',
    nameKey: 'mutations.nodes.offline_cap.name',
    descKey: 'mutations.nodes.offline_cap.desc',
    maxLevel: 5,
    baseCost: 2,
    costRatio: 2.2,
    requires: ['offline_efficiency'],
  },
  {
    id: 'auto_buyer',
    branch: 'symbiosis',
    tier: 3,
    icon: '🤖',
    nameKey: 'mutations.nodes.auto_buyer.name',
    descKey: 'mutations.nodes.auto_buyer.desc',
    maxLevel: 3,
    baseCost: 4,
    costRatio: 2.6,
    requires: ['symphony_button'],
  },
  {
    id: 'auto_break_barriers',
    branch: 'symbiosis',
    tier: 3,
    icon: '⛏️',
    nameKey: 'mutations.nodes.auto_break_barriers.name',
    descKey: 'mutations.nodes.auto_break_barriers.desc',
    maxLevel: 1,
    baseCost: 5,
    costRatio: 1,
    requires: ['offline_cap'],
  },
  {
    id: 'guardian_cooldown_mastery',
    branch: 'symbiosis',
    tier: 4,
    icon: '⚡',
    nameKey: 'mutations.nodes.guardian_cooldown_mastery.name',
    descKey: 'mutations.nodes.guardian_cooldown_mastery.desc',
    maxLevel: 4,
    baseCost: 10,
    costRatio: 2.6,
    requires: ['auto_buyer'],
  },
  {
    id: 'event_magnet',
    branch: 'symbiosis',
    tier: 4,
    icon: '🧲',
    nameKey: 'mutations.nodes.event_magnet.name',
    descKey: 'mutations.nodes.event_magnet.desc',
    maxLevel: 3,
    baseCost: 10,
    costRatio: 2.6,
    requires: ['auto_break_barriers'],
  },
] as const;

const MUTATIONS_MAP = new Map<string, MutationDefinition>(
  MUTATIONS.map((m) => [m.id, m]),
);

export function getMutationDefinition(id: string): MutationDefinition | undefined {
  return MUTATIONS_MAP.get(id);
}

export function getMutationsByBranch(branch: MutationBranch): MutationDefinition[] {
  return MUTATIONS.filter((m) => m.branch === branch);
}

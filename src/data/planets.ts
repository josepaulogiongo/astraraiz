import type { PlanetId } from '../core/types';
import type { GlowKey } from '../render/GlowCache';
import { PLANET_BALANCE_CONFIG } from './balance';

export type EterPhase = 'lunar' | 'solar' | 'ethereal';

export const ETER_PHASE_DURATION_SEC = 300;
export const ETER_PHASES: readonly EterPhase[] = ['lunar', 'solar', 'ethereal'] as const;

export type CosmicUpgradeId =
  | 'cos_stellar_flow'
  | 'cos_root_singularity'
  | 'cos_xylem_superconduct'
  | 'cos_pollen_nova'
  | 'cos_essence_resonance'
  | 'cos_bridge_catalyst';

export type EndlessChallengeId =
  | 'none'
  | 'speedrun_planet'
  | 'no_active_guardians'
  | 'strict_harmony';

export interface PlanetDefinition {
  id: PlanetId;
  order: 1 | 2 | 3 | 4 | 5;
  icon: string;
  accent: string;
  accentSecondary: string;
  bgTintTop: string;
  bgTintBottom: string;
  glowKey: GlowKey;
  nameKey: string;
  subtitleKey: string;
  modifierTitleKey: string;
  modifierDescKey: string;
  relicTitleKey: string;
  relicDescKey: string;
  orbitAngleDeg: number;
  orbitRadiusPx: number;
  // Base mechanical modifiers
  rootMult: number;
  trunkDiv: number;
  canopyMult: number;
  costRatioAdd: number;
  pollenMult: number;
  starDewMult: number;
  critChanceAdd: number;
  tapMult: number;
  cooldownSpeedMult: number;
  eventSpawnSpeedMult: number;
  harmonicTolerance: number;
  harmonicMultOverride: number | null;
  // Progression & awakening config
  barrierCostScale: number;
  starDewCostScale: number;
  cosMultiplier: number;
  passiveFlowBase: number;
  requiredRoot: number;
  requiredCanopyTier: number;
  awakeningLumenCost: string;
  awakeningStarDewCost: number;
}

export interface CosmicUpgradeDefinition {
  id: CosmicUpgradeId;
  icon: string;
  accent: string;
  nameKey: string;
  descKey: string;
  maxLevel: number;
  baseCost: number;
  costRatio: number;
}

export interface EndlessChallengeDefinition {
  id: Exclude<EndlessChallengeId, 'none'>;
  icon: string;
  accent: string;
  nameKey: string;
  descKey: string;
  rewardKey: string;
  maxDurationSec?: number;
}

export const PLANETS: readonly PlanetDefinition[] = [
  {
    id: 'gaia',
    order: 1,
    icon: '🌍',
    accent: '#2D7D4E',
    accentSecondary: '#6AB577',
    bgTintTop: 'rgba(16, 48, 36, 0.28)',
    bgTintBottom: 'rgba(12, 30, 22, 0.22)',
    glowKey: 'emerald',
    nameKey: 'planets.list.gaia.name',
    subtitleKey: 'planets.list.gaia.subtitle',
    modifierTitleKey: 'planets.list.gaia.modifierTitle',
    modifierDescKey: 'planets.list.gaia.modifierDesc',
    relicTitleKey: 'planets.list.gaia.relicTitle',
    relicDescKey: 'planets.list.gaia.relicDesc',
    orbitAngleDeg: -90,
    orbitRadiusPx: 72,
    rootMult: 1,
    trunkDiv: 1,
    canopyMult: 1,
    costRatioAdd: PLANET_BALANCE_CONFIG.gaia.costRatioAdd,
    pollenMult: 1,
    starDewMult: 1,
    critChanceAdd: 0,
    tapMult: 1,
    cooldownSpeedMult: 1,
    eventSpawnSpeedMult: 1,
    harmonicTolerance: 0.15,
    harmonicMultOverride: null,
    barrierCostScale: PLANET_BALANCE_CONFIG.gaia.barrierCostScale,
    starDewCostScale: PLANET_BALANCE_CONFIG.gaia.starDewCostScale,
    cosMultiplier: PLANET_BALANCE_CONFIG.gaia.cosMultiplier,
    passiveFlowBase: PLANET_BALANCE_CONFIG.gaia.passiveFlowBase,
    requiredRoot: 30,
    requiredCanopyTier: 6,
    awakeningLumenCost: PLANET_BALANCE_CONFIG.gaia.awakeningLumenCost,
    awakeningStarDewCost: PLANET_BALANCE_CONFIG.gaia.awakeningStarDewCost,
  },
  {
    id: 'cristalia',
    order: 2,
    icon: '💎',
    accent: '#1E8096',
    accentSecondary: '#6FC4D6',
    bgTintTop: 'rgba(12, 54, 78, 0.36)',
    bgTintBottom: 'rgba(8, 32, 54, 0.28)',
    glowKey: 'cyan',
    nameKey: 'planets.list.cristalia.name',
    subtitleKey: 'planets.list.cristalia.subtitle',
    modifierTitleKey: 'planets.list.cristalia.modifierTitle',
    modifierDescKey: 'planets.list.cristalia.modifierDesc',
    relicTitleKey: 'planets.list.cristalia.relicTitle',
    relicDescKey: 'planets.list.cristalia.relicDesc',
    orbitAngleDeg: -18,
    orbitRadiusPx: 76,
    rootMult: 3,
    trunkDiv: 2,
    canopyMult: 1,
    costRatioAdd: PLANET_BALANCE_CONFIG.cristalia.costRatioAdd,
    pollenMult: 1,
    starDewMult: 1.5,
    critChanceAdd: 0.15,
    tapMult: 1,
    cooldownSpeedMult: 1,
    eventSpawnSpeedMult: 1,
    harmonicTolerance: 0.15,
    harmonicMultOverride: null,
    barrierCostScale: PLANET_BALANCE_CONFIG.cristalia.barrierCostScale,
    starDewCostScale: PLANET_BALANCE_CONFIG.cristalia.starDewCostScale,
    cosMultiplier: PLANET_BALANCE_CONFIG.cristalia.cosMultiplier,
    passiveFlowBase: PLANET_BALANCE_CONFIG.cristalia.passiveFlowBase,
    requiredRoot: 30,
    requiredCanopyTier: 6,
    awakeningLumenCost: PLANET_BALANCE_CONFIG.cristalia.awakeningLumenCost,
    awakeningStarDewCost: PLANET_BALANCE_CONFIG.cristalia.awakeningStarDewCost,
  },
  {
    id: 'ignis',
    order: 3,
    icon: '🔥',
    accent: '#C8561F',
    accentSecondary: '#E8A23B',
    bgTintTop: 'rgba(72, 26, 12, 0.38)',
    bgTintBottom: 'rgba(48, 16, 10, 0.32)',
    glowKey: 'magma',
    nameKey: 'planets.list.ignis.name',
    subtitleKey: 'planets.list.ignis.subtitle',
    modifierTitleKey: 'planets.list.ignis.modifierTitle',
    modifierDescKey: 'planets.list.ignis.modifierDesc',
    relicTitleKey: 'planets.list.ignis.relicTitle',
    relicDescKey: 'planets.list.ignis.relicDesc',
    orbitAngleDeg: 54,
    orbitRadiusPx: 80,
    rootMult: 1,
    trunkDiv: 1,
    canopyMult: 4,
    costRatioAdd: PLANET_BALANCE_CONFIG.ignis.costRatioAdd,
    pollenMult: 1,
    starDewMult: 1,
    critChanceAdd: 0,
    tapMult: 2,
    cooldownSpeedMult: 1,
    eventSpawnSpeedMult: 1,
    harmonicTolerance: 0.1,
    harmonicMultOverride: 3,
    barrierCostScale: PLANET_BALANCE_CONFIG.ignis.barrierCostScale,
    starDewCostScale: PLANET_BALANCE_CONFIG.ignis.starDewCostScale,
    cosMultiplier: PLANET_BALANCE_CONFIG.ignis.cosMultiplier,
    passiveFlowBase: PLANET_BALANCE_CONFIG.ignis.passiveFlowBase,
    requiredRoot: 30,
    requiredCanopyTier: 6,
    awakeningLumenCost: PLANET_BALANCE_CONFIG.ignis.awakeningLumenCost,
    awakeningStarDewCost: PLANET_BALANCE_CONFIG.ignis.awakeningStarDewCost,
  },
  {
    id: 'vespera',
    order: 4,
    icon: '🪐',
    accent: '#6B4CA3',
    accentSecondary: '#A588DB',
    bgTintTop: 'rgba(54, 22, 88, 0.4)',
    bgTintBottom: 'rgba(30, 12, 56, 0.34)',
    glowKey: 'violet',
    nameKey: 'planets.list.vespera.name',
    subtitleKey: 'planets.list.vespera.subtitle',
    modifierTitleKey: 'planets.list.vespera.modifierTitle',
    modifierDescKey: 'planets.list.vespera.modifierDesc',
    relicTitleKey: 'planets.list.vespera.relicTitle',
    relicDescKey: 'planets.list.vespera.relicDesc',
    orbitAngleDeg: 126,
    orbitRadiusPx: 80,
    rootMult: 1,
    trunkDiv: 1,
    canopyMult: 1,
    costRatioAdd: PLANET_BALANCE_CONFIG.vespera.costRatioAdd,
    pollenMult: 3,
    starDewMult: 1,
    critChanceAdd: 0,
    tapMult: 1,
    cooldownSpeedMult: 1.5,
    eventSpawnSpeedMult: 1.5,
    harmonicTolerance: 0.15,
    harmonicMultOverride: null,
    barrierCostScale: PLANET_BALANCE_CONFIG.vespera.barrierCostScale,
    starDewCostScale: PLANET_BALANCE_CONFIG.vespera.starDewCostScale,
    cosMultiplier: PLANET_BALANCE_CONFIG.vespera.cosMultiplier,
    passiveFlowBase: PLANET_BALANCE_CONFIG.vespera.passiveFlowBase,
    requiredRoot: 30,
    requiredCanopyTier: 6,
    awakeningLumenCost: PLANET_BALANCE_CONFIG.vespera.awakeningLumenCost,
    awakeningStarDewCost: PLANET_BALANCE_CONFIG.vespera.awakeningStarDewCost,
  },
  {
    id: 'eter',
    order: 5,
    icon: '🌌',
    accent: '#A64272',
    accentSecondary: '#E3B44B',
    bgTintTop: 'rgba(64, 18, 60, 0.42)',
    bgTintBottom: 'rgba(24, 10, 44, 0.36)',
    glowKey: 'cosmic',
    nameKey: 'planets.list.eter.name',
    subtitleKey: 'planets.list.eter.subtitle',
    modifierTitleKey: 'planets.list.eter.modifierTitle',
    modifierDescKey: 'planets.list.eter.modifierDesc',
    relicTitleKey: 'planets.list.eter.relicTitle',
    relicDescKey: 'planets.list.eter.relicDesc',
    orbitAngleDeg: 198,
    orbitRadiusPx: 76,
    rootMult: 1,
    trunkDiv: 1,
    canopyMult: 1,
    costRatioAdd: PLANET_BALANCE_CONFIG.eter.costRatioAdd,
    pollenMult: 1,
    starDewMult: 1.25,
    critChanceAdd: 0.1,
    tapMult: 1.5,
    cooldownSpeedMult: 1,
    eventSpawnSpeedMult: 1.25,
    harmonicTolerance: 0.15,
    harmonicMultOverride: null,
    barrierCostScale: PLANET_BALANCE_CONFIG.eter.barrierCostScale,
    starDewCostScale: PLANET_BALANCE_CONFIG.eter.starDewCostScale,
    cosMultiplier: PLANET_BALANCE_CONFIG.eter.cosMultiplier,
    passiveFlowBase: PLANET_BALANCE_CONFIG.eter.passiveFlowBase,
    requiredRoot: 30,
    requiredCanopyTier: 6,
    awakeningLumenCost: PLANET_BALANCE_CONFIG.eter.awakeningLumenCost,
    awakeningStarDewCost: PLANET_BALANCE_CONFIG.eter.awakeningStarDewCost,
  },
] as const;

export const COSMIC_UPGRADES: readonly CosmicUpgradeDefinition[] = [
  {
    id: 'cos_stellar_flow',
    icon: '🌠',
    accent: '#B87B14',
    nameKey: 'planets.upgrades.cos_stellar_flow.name',
    descKey: 'planets.upgrades.cos_stellar_flow.desc',
    maxLevel: 10,
    baseCost: 5,
    costRatio: 2.5,
  },
  {
    id: 'cos_root_singularity',
    icon: '🌿',
    accent: '#2D7D4E',
    nameKey: 'planets.upgrades.cos_root_singularity.name',
    descKey: 'planets.upgrades.cos_root_singularity.desc',
    maxLevel: 10,
    baseCost: 4,
    costRatio: 2.4,
  },
  {
    id: 'cos_xylem_superconduct',
    icon: '💠',
    accent: '#1E73A6',
    nameKey: 'planets.upgrades.cos_xylem_superconduct.name',
    descKey: 'planets.upgrades.cos_xylem_superconduct.desc',
    maxLevel: 10,
    baseCost: 4,
    costRatio: 2.4,
  },
  {
    id: 'cos_pollen_nova',
    icon: '🍂',
    accent: '#C4531E',
    nameKey: 'planets.upgrades.cos_pollen_nova.name',
    descKey: 'planets.upgrades.cos_pollen_nova.desc',
    maxLevel: 8,
    baseCost: 6,
    costRatio: 2.8,
  },
  {
    id: 'cos_essence_resonance',
    icon: '🔮',
    accent: '#6B4CA3',
    nameKey: 'planets.upgrades.cos_essence_resonance.name',
    descKey: 'planets.upgrades.cos_essence_resonance.desc',
    maxLevel: 8,
    baseCost: 8,
    costRatio: 3.0,
  },
  {
    id: 'cos_bridge_catalyst',
    icon: '🌉',
    accent: '#A64272',
    nameKey: 'planets.upgrades.cos_bridge_catalyst.name',
    descKey: 'planets.upgrades.cos_bridge_catalyst.desc',
    maxLevel: 5,
    baseCost: 10,
    costRatio: 2.2,
  },
] as const;

export const ENDLESS_CHALLENGES: readonly EndlessChallengeDefinition[] = [
  {
    id: 'speedrun_planet',
    icon: '⚡',
    accent: '#B87B14',
    nameKey: 'endless.challenges.speedrun_planet.name',
    descKey: 'endless.challenges.speedrun_planet.desc',
    rewardKey: 'endless.challenges.speedrun_planet.reward',
    maxDurationSec: 3600,
  },
  {
    id: 'no_active_guardians',
    icon: '🧘',
    accent: '#1E73A6',
    nameKey: 'endless.challenges.no_active_guardians.name',
    descKey: 'endless.challenges.no_active_guardians.desc',
    rewardKey: 'endless.challenges.no_active_guardians.reward',
  },
  {
    id: 'strict_harmony',
    icon: '🎼',
    accent: '#A64272',
    nameKey: 'endless.challenges.strict_harmony.name',
    descKey: 'endless.challenges.strict_harmony.desc',
    rewardKey: 'endless.challenges.strict_harmony.reward',
  },
] as const;

const PLANET_MAP = new Map<PlanetId, PlanetDefinition>(PLANETS.map((p) => [p.id, p]));
const COSMIC_UPGRADE_MAP = new Map<string, CosmicUpgradeDefinition>(
  COSMIC_UPGRADES.map((u) => [u.id, u]),
);
const CHALLENGE_MAP = new Map<string, EndlessChallengeDefinition>(
  ENDLESS_CHALLENGES.map((c) => [c.id, c]),
);

export function getPlanetDefinition(id: PlanetId): PlanetDefinition {
  return PLANET_MAP.get(id) ?? PLANETS[0]!;
}

export function getNextPlanetId(id: PlanetId): PlanetId | null {
  const current = getPlanetDefinition(id);
  const next = PLANETS.find((p) => p.order === current.order + 1);
  return next ? next.id : null;
}

export function getCosmicUpgradeDefinition(id: string): CosmicUpgradeDefinition | undefined {
  return COSMIC_UPGRADE_MAP.get(id);
}

export function getEndlessChallengeDefinition(id: string): EndlessChallengeDefinition | undefined {
  return CHALLENGE_MAP.get(id);
}

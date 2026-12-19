import type { GuardianSector } from '../core/types';
import type { TranslationKey } from '../i18n';

export type GuardianId =
  | 'micelio_batedor'
  | 'tatu_cristal'
  | 'verme_magma'
  | 'nautilus_osmotico'
  | 'valvula_abissal'
  | 'sapo_prisma'
  | 'mariposa_lumen'
  | 'beija_estrela'
  | 'coruja_eclipse'
  | 'golem_raiz'
  | 'medusa_eter'
  | 'fenix_semente';

export interface GuardianDefinition {
  id: GuardianId;
  sector: GuardianSector;
  icon: string;
  accent: string;
  nameKey: TranslationKey;
  passiveKey: TranslationKey;
  activeNameKey: TranslationKey;
  activeDescKey: TranslationKey;
  synergyKey: TranslationKey;
  unlockCostLumen: number;
  upgradeCostBase: number;
  upgradeCostRatio: number;
  activeDurationSec: number;
  cooldownSec: number;
  requiresCompletedPlanets?: number;
}

export const GUARDIANS: readonly GuardianDefinition[] = [
  {
    id: 'micelio_batedor',
    sector: 'roots',
    icon: '🍄',
    accent: '#4ADE80',
    nameKey: 'guardians.list.micelio_batedor.name',
    passiveKey: 'guardians.list.micelio_batedor.passive',
    activeNameKey: 'guardians.list.micelio_batedor.activeName',
    activeDescKey: 'guardians.list.micelio_batedor.activeDesc',
    synergyKey: 'guardians.list.micelio_batedor.synergy',
    unlockCostLumen: 35,
    upgradeCostBase: 120,
    upgradeCostRatio: 2.6,
    activeDurationSec: 45,
    cooldownSec: 180,
  },
  {
    id: 'tatu_cristal',
    sector: 'roots',
    icon: '💎',
    accent: '#22D3EE',
    nameKey: 'guardians.list.tatu_cristal.name',
    passiveKey: 'guardians.list.tatu_cristal.passive',
    activeNameKey: 'guardians.list.tatu_cristal.activeName',
    activeDescKey: 'guardians.list.tatu_cristal.activeDesc',
    synergyKey: 'guardians.list.tatu_cristal.synergy',
    unlockCostLumen: 4_000,
    upgradeCostBase: 12_000,
    upgradeCostRatio: 2.8,
    activeDurationSec: 30,
    cooldownSec: 240,
  },
  {
    id: 'verme_magma',
    sector: 'roots',
    icon: '🔥',
    accent: '#FB923C',
    nameKey: 'guardians.list.verme_magma.name',
    passiveKey: 'guardians.list.verme_magma.passive',
    activeNameKey: 'guardians.list.verme_magma.activeName',
    activeDescKey: 'guardians.list.verme_magma.activeDesc',
    synergyKey: 'guardians.list.verme_magma.synergy',
    unlockCostLumen: 5e15,
    upgradeCostBase: 2e16,
    upgradeCostRatio: 3.1,
    activeDurationSec: 30,
    cooldownSec: 360,
  },
  {
    id: 'nautilus_osmotico',
    sector: 'trunk',
    icon: '🐚',
    accent: '#34D399',
    nameKey: 'guardians.list.nautilus_osmotico.name',
    passiveKey: 'guardians.list.nautilus_osmotico.passive',
    activeNameKey: 'guardians.list.nautilus_osmotico.activeName',
    activeDescKey: 'guardians.list.nautilus_osmotico.activeDesc',
    synergyKey: 'guardians.list.nautilus_osmotico.synergy',
    unlockCostLumen: 50,
    upgradeCostBase: 160,
    upgradeCostRatio: 2.6,
    activeDurationSec: 40,
    cooldownSec: 180,
  },
  {
    id: 'valvula_abissal',
    sector: 'trunk',
    icon: '🌀',
    accent: '#38BDF8',
    nameKey: 'guardians.list.valvula_abissal.name',
    passiveKey: 'guardians.list.valvula_abissal.passive',
    activeNameKey: 'guardians.list.valvula_abissal.activeName',
    activeDescKey: 'guardians.list.valvula_abissal.activeDesc',
    synergyKey: 'guardians.list.valvula_abissal.synergy',
    unlockCostLumen: 25_000,
    upgradeCostBase: 80_000,
    upgradeCostRatio: 2.8,
    activeDurationSec: 35,
    cooldownSec: 300,
  },
  {
    id: 'sapo_prisma',
    sector: 'trunk',
    icon: '🐸',
    accent: '#A5F3FC',
    nameKey: 'guardians.list.sapo_prisma.name',
    passiveKey: 'guardians.list.sapo_prisma.passive',
    activeNameKey: 'guardians.list.sapo_prisma.activeName',
    activeDescKey: 'guardians.list.sapo_prisma.activeDesc',
    synergyKey: 'guardians.list.sapo_prisma.synergy',
    unlockCostLumen: 1e9,
    upgradeCostBase: 4e9,
    upgradeCostRatio: 2.9,
    activeDurationSec: 25,
    cooldownSec: 300,
  },
  {
    id: 'mariposa_lumen',
    sector: 'canopy',
    icon: '🦋',
    accent: '#FACC15',
    nameKey: 'guardians.list.mariposa_lumen.name',
    passiveKey: 'guardians.list.mariposa_lumen.passive',
    activeNameKey: 'guardians.list.mariposa_lumen.activeName',
    activeDescKey: 'guardians.list.mariposa_lumen.activeDesc',
    synergyKey: 'guardians.list.mariposa_lumen.synergy',
    unlockCostLumen: 65,
    upgradeCostBase: 220,
    upgradeCostRatio: 2.6,
    activeDurationSec: 45,
    cooldownSec: 180,
  },
  {
    id: 'beija_estrela',
    sector: 'canopy',
    icon: '✨',
    accent: '#FDE68A',
    nameKey: 'guardians.list.beija_estrela.name',
    passiveKey: 'guardians.list.beija_estrela.passive',
    activeNameKey: 'guardians.list.beija_estrela.activeName',
    activeDescKey: 'guardians.list.beija_estrela.activeDesc',
    synergyKey: 'guardians.list.beija_estrela.synergy',
    unlockCostLumen: 5e5,
    upgradeCostBase: 2e6,
    upgradeCostRatio: 2.8,
    activeDurationSec: 20,
    cooldownSec: 360,
  },
  {
    id: 'coruja_eclipse',
    sector: 'canopy',
    icon: '🦉',
    accent: '#818CF8',
    nameKey: 'guardians.list.coruja_eclipse.name',
    passiveKey: 'guardians.list.coruja_eclipse.passive',
    activeNameKey: 'guardians.list.coruja_eclipse.activeName',
    activeDescKey: 'guardians.list.coruja_eclipse.activeDesc',
    synergyKey: 'guardians.list.coruja_eclipse.synergy',
    unlockCostLumen: 5e7,
    upgradeCostBase: 2e8,
    upgradeCostRatio: 2.9,
    activeDurationSec: 0,
    cooldownSec: 1200,
  },
  {
    id: 'golem_raiz',
    sector: 'flexible',
    icon: '🗿',
    accent: '#A3E635',
    nameKey: 'guardians.list.golem_raiz.name',
    passiveKey: 'guardians.list.golem_raiz.passive',
    activeNameKey: 'guardians.list.golem_raiz.activeName',
    activeDescKey: 'guardians.list.golem_raiz.activeDesc',
    synergyKey: 'guardians.list.golem_raiz.synergy',
    unlockCostLumen: 5e10,
    upgradeCostBase: 2e11,
    upgradeCostRatio: 3.0,
    activeDurationSec: 60,
    cooldownSec: 420,
  },
  {
    id: 'medusa_eter',
    sector: 'flexible',
    icon: '🪼',
    accent: '#C084FC',
    nameKey: 'guardians.list.medusa_eter.name',
    passiveKey: 'guardians.list.medusa_eter.passive',
    activeNameKey: 'guardians.list.medusa_eter.activeName',
    activeDescKey: 'guardians.list.medusa_eter.activeDesc',
    synergyKey: 'guardians.list.medusa_eter.synergy',
    unlockCostLumen: 5e13,
    upgradeCostBase: 2e14,
    upgradeCostRatio: 3.1,
    activeDurationSec: 20,
    cooldownSec: 480,
  },
  {
    id: 'fenix_semente',
    sector: 'global',
    icon: '🕊️',
    accent: '#F472B6',
    nameKey: 'guardians.list.fenix_semente.name',
    passiveKey: 'guardians.list.fenix_semente.passive',
    activeNameKey: 'guardians.list.fenix_semente.activeName',
    activeDescKey: 'guardians.list.fenix_semente.activeDesc',
    synergyKey: 'guardians.list.fenix_semente.synergy',
    unlockCostLumen: 1e25,
    upgradeCostBase: 5e25,
    upgradeCostRatio: 3.5,
    activeDurationSec: 30,
    cooldownSec: 600,
    requiresCompletedPlanets: 2,
  },
] as const;

export function getGuardianDefinition(id: string): GuardianDefinition | undefined {
  return GUARDIANS.find((g) => g.id === id);
}

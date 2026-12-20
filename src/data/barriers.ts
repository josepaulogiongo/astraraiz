import type { TranslationKey } from '../i18n';

export interface SoilBarrierDefinition {
  id: 1 | 2 | 3 | 4 | 5;
  nameKey: TranslationKey;
  descKey: TranslationKey;
  gatesRootId: number;
  requiredRootUnlocked: number;
  lumenCost: number;
  starDewCost: number;
  minRootRate?: number;
  minResonanceStreakSec?: number;
  altEffectiveRate?: number;
  minTrunkLevel?: number;
  altTrunkRate?: number;
  requiresSymphonyOrRate?: number;
  minMutations?: number;
  accentColor: string;
}

export interface SkyBarrierDefinition {
  id: 1 | 2 | 3 | 4 | 5;
  nameKey: TranslationKey;
  descKey: TranslationKey;
  gatesCanopyTier: 2 | 3 | 4 | 5 | 6;
  lumenCost: number;
  starDewCost: number;
  minLumenPerSec?: number;
  minTrunkRate?: number;
  minStarDew?: number;
  requiresSymphonyOrLumenRate?: number;
  minMutations?: number;
  minCanopyLevel?: number;
  altLumenPerSec?: number;
  requiresHarmonicAndRate?: number;
  altEffectiveRate?: number;
  accentColor: string;
}

export const SOIL_BARRIERS: readonly SoilBarrierDefinition[] = [
  {
    id: 1,
    nameKey: 'barriers.soil.1.name',
    descKey: 'barriers.soil.1.desc',
    gatesRootId: 6,
    requiredRootUnlocked: 5,
    lumenCost: 1.2e7,
    starDewCost: 0,
    minRootRate: 30_000,
    accentColor: '#1F838C',
  },
  {
    id: 2,
    nameKey: 'barriers.soil.2.name',
    descKey: 'barriers.soil.2.desc',
    gatesRootId: 11,
    requiredRootUnlocked: 10,
    lumenCost: 3e12,
    starDewCost: 5,
    minResonanceStreakSec: 45,
    altEffectiveRate: 1e9,
    accentColor: '#1E73A6',
  },
  {
    id: 3,
    nameKey: 'barriers.soil.3.name',
    descKey: 'barriers.soil.3.desc',
    gatesRootId: 16,
    requiredRootUnlocked: 15,
    lumenCost: 3e18,
    starDewCost: 25,
    minTrunkLevel: 75,
    altTrunkRate: 5e14,
    accentColor: '#C4531E',
  },
  {
    id: 4,
    nameKey: 'barriers.soil.4.name',
    descKey: 'barriers.soil.4.desc',
    gatesRootId: 21,
    requiredRootUnlocked: 20,
    lumenCost: 3e24,
    starDewCost: 90,
    requiresSymphonyOrRate: 5e19,
    accentColor: '#6F4CA8',
  },
  {
    id: 5,
    nameKey: 'barriers.soil.5.name',
    descKey: 'barriers.soil.5.desc',
    gatesRootId: 26,
    requiredRootUnlocked: 25,
    lumenCost: 3e30,
    starDewCost: 250,
    minMutations: 3,
    altEffectiveRate: 5e24,
    accentColor: '#9E436E',
  },
] as const;

export const SKY_BARRIERS: readonly SkyBarrierDefinition[] = [
  {
    id: 1,
    nameKey: 'barriers.sky.1.name',
    descKey: 'barriers.sky.1.desc',
    gatesCanopyTier: 2,
    lumenCost: 3e6,
    starDewCost: 0,
    minLumenPerSec: 300,
    accentColor: '#B87B14',
  },
  {
    id: 2,
    nameKey: 'barriers.sky.2.name',
    descKey: 'barriers.sky.2.desc',
    gatesCanopyTier: 3,
    lumenCost: 2.5e9,
    starDewCost: 3,
    minTrunkRate: 1e5,
    minStarDew: 3,
    accentColor: '#4A5CA8',
  },
  {
    id: 3,
    nameKey: 'barriers.sky.3.name',
    descKey: 'barriers.sky.3.desc',
    gatesCanopyTier: 4,
    lumenCost: 5e13,
    starDewCost: 15,
    requiresSymphonyOrLumenRate: 1e10,
    accentColor: '#1F7D9E',
  },
  {
    id: 4,
    nameKey: 'barriers.sky.4.name',
    descKey: 'barriers.sky.4.desc',
    gatesCanopyTier: 5,
    lumenCost: 5e17,
    starDewCost: 60,
    minMutations: 2,
    minCanopyLevel: 90,
    altLumenPerSec: 1e14,
    accentColor: '#B87B14',
  },
  {
    id: 5,
    nameKey: 'barriers.sky.5.name',
    descKey: 'barriers.sky.5.desc',
    gatesCanopyTier: 6,
    lumenCost: 5e21,
    starDewCost: 180,
    requiresHarmonicAndRate: 1e17,
    altEffectiveRate: 1e18,
    accentColor: '#9E436E',
  },
] as const;

export function getSoilBarrierForRoot(rootId: number): SoilBarrierDefinition | undefined {
  return SOIL_BARRIERS.find((b) => b.gatesRootId === rootId);
}

export function getSoilBarrierById(id: number): SoilBarrierDefinition | undefined {
  return SOIL_BARRIERS.find((b) => b.id === id);
}

export function getSkyBarrierForTier(targetTier: number): SkyBarrierDefinition | undefined {
  return SKY_BARRIERS.find((b) => b.gatesCanopyTier === targetTier);
}

export function getSkyBarrierById(id: number): SkyBarrierDefinition | undefined {
  return SKY_BARRIERS.find((b) => b.id === id);
}

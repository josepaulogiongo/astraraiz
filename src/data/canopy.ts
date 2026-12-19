import type { TranslationKey } from '../i18n';

export const MAX_CANOPY_TIER = 6;
export const MAX_SLICE_CANOPY_TIER = MAX_CANOPY_TIER;

export type CanopyGlowKey =
  | 'leaf'
  | 'cloudGold'
  | 'aurora'
  | 'dew'
  | 'starGold'
  | 'cosmic';

export interface CanopyTierDefinition {
  id: 1 | 2 | 3 | 4 | 5 | 6;
  nameKey: TranslationKey;
  bonusKey: TranslationKey;
  branchKeys: readonly [TranslationKey, TranslationKey, TranslationKey];
  altitudeLabel: string;
  skyTop: string;
  skyBottom: string;
  glowColor: string;
  accentColor: string;
  glowKey: CanopyGlowKey;
  playableInSlice: boolean;
}

export const CANOPY_TIERS: readonly CanopyTierDefinition[] = [
  {
    id: 1,
    nameKey: 'canopyTiers.1',
    bonusKey: 'canopyBonuses.1',
    branchKeys: ['canopyBranches.1', 'canopyBranches.2', 'canopyBranches.3'],
    altitudeLabel: '0–50 m',
    skyTop: '#6BA7CD',
    skyBottom: '#CEE0CE',
    glowColor: '#2F7A4A',
    accentColor: '#B87B14',
    glowKey: 'leaf',
    playableInSlice: true,
  },
  {
    id: 2,
    nameKey: 'canopyTiers.2',
    bonusKey: 'canopyBonuses.2',
    branchKeys: ['canopyBranches.4', 'canopyBranches.5', 'canopyBranches.6'],
    altitudeLabel: '50–500 m',
    skyTop: '#366FA8',
    skyBottom: '#6BA7CD',
    glowColor: '#B87B14',
    accentColor: '#1E6E9E',
    glowKey: 'cloudGold',
    playableInSlice: true,
  },
  {
    id: 3,
    nameKey: 'canopyTiers.3',
    bonusKey: 'canopyBonuses.3',
    branchKeys: ['canopyBranches.7', 'canopyBranches.8', 'canopyBranches.9'],
    altitudeLabel: '500 m–30 km',
    skyTop: '#1C3C70',
    skyBottom: '#366FA8',
    glowColor: '#247A68',
    accentColor: '#4A5CA8',
    glowKey: 'aurora',
    playableInSlice: true,
  },
  {
    id: 4,
    nameKey: 'canopyTiers.4',
    bonusKey: 'canopyBonuses.4',
    branchKeys: ['canopyBranches.10', 'canopyBranches.11', 'canopyBranches.12'],
    altitudeLabel: '30–400 km',
    skyTop: '#102247',
    skyBottom: '#1C3C70',
    glowColor: '#1E74A6',
    accentColor: '#2983B8',
    glowKey: 'dew',
    playableInSlice: true,
  },
  {
    id: 5,
    nameKey: 'canopyTiers.5',
    bonusKey: 'canopyBonuses.5',
    branchKeys: ['canopyBranches.13', 'canopyBranches.14', 'canopyBranches.15'],
    altitudeLabel: '400–5.000 km',
    skyTop: '#091228',
    skyBottom: '#102247',
    glowColor: '#B87B14',
    accentColor: '#C98A1C',
    glowKey: 'starGold',
    playableInSlice: true,
  },
  {
    id: 6,
    nameKey: 'canopyTiers.6',
    bonusKey: 'canopyBonuses.6',
    branchKeys: ['canopyBranches.16', 'canopyBranches.17', 'canopyBranches.18'],
    altitudeLabel: 'Espaço Profundo',
    skyTop: '#060914',
    skyBottom: '#091228',
    glowColor: '#A66C14',
    accentColor: '#8A3E68',
    glowKey: 'cosmic',
    playableInSlice: true,
  },
] as const;

export function getCanopyTierMeta(tier: number): CanopyTierDefinition {
  const clamped = Math.max(1, Math.min(CANOPY_TIERS.length, Math.floor(tier)));
  return CANOPY_TIERS[clamped - 1]!;
}

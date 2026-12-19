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
    skyTop: '#0F2027',
    skyBottom: '#1E3A3A',
    glowColor: '#86EFAC',
    accentColor: '#FACC15',
    glowKey: 'leaf',
    playableInSlice: true,
  },
  {
    id: 2,
    nameKey: 'canopyTiers.2',
    bonusKey: 'canopyBonuses.2',
    branchKeys: ['canopyBranches.4', 'canopyBranches.5', 'canopyBranches.6'],
    altitudeLabel: '50–500 m',
    skyTop: '#172554',
    skyBottom: '#2563EB',
    glowColor: '#FDE68A',
    accentColor: '#38BDF8',
    glowKey: 'cloudGold',
    playableInSlice: true,
  },
  {
    id: 3,
    nameKey: 'canopyTiers.3',
    bonusKey: 'canopyBonuses.3',
    branchKeys: ['canopyBranches.7', 'canopyBranches.8', 'canopyBranches.9'],
    altitudeLabel: '500 m–30 km',
    skyTop: '#0B1120',
    skyBottom: '#1E1B4B',
    glowColor: '#34D399',
    accentColor: '#818CF8',
    glowKey: 'aurora',
    playableInSlice: true,
  },
  {
    id: 4,
    nameKey: 'canopyTiers.4',
    bonusKey: 'canopyBonuses.4',
    branchKeys: ['canopyBranches.10', 'canopyBranches.11', 'canopyBranches.12'],
    altitudeLabel: '30–400 km',
    skyTop: '#060918',
    skyBottom: '#0F172A',
    glowColor: '#67E8F9',
    accentColor: '#38BDF8',
    glowKey: 'dew',
    playableInSlice: true,
  },
  {
    id: 5,
    nameKey: 'canopyTiers.5',
    bonusKey: 'canopyBonuses.5',
    branchKeys: ['canopyBranches.13', 'canopyBranches.14', 'canopyBranches.15'],
    altitudeLabel: '400–5.000 km',
    skyTop: '#03050F',
    skyBottom: '#090D1E',
    glowColor: '#FBBF24',
    accentColor: '#FACC15',
    glowKey: 'starGold',
    playableInSlice: true,
  },
  {
    id: 6,
    nameKey: 'canopyTiers.6',
    bonusKey: 'canopyBonuses.6',
    branchKeys: ['canopyBranches.16', 'canopyBranches.17', 'canopyBranches.18'],
    altitudeLabel: 'Espaço Profundo',
    skyTop: '#020208',
    skyBottom: '#140B29',
    glowColor: '#FEF08A',
    accentColor: '#F472B6',
    glowKey: 'cosmic',
    playableInSlice: true,
  },
] as const;

export function getCanopyTierMeta(tier: number): CanopyTierDefinition {
  const clamped = Math.max(1, Math.min(CANOPY_TIERS.length, Math.floor(tier)));
  return CANOPY_TIERS[clamped - 1]!;
}

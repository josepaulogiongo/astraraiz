import type { TranslationKey } from '../i18n';

export const MAX_ROOT_NODE = 30;
export const MAX_SLICE_ROOT_NODE = MAX_ROOT_NODE;

export type BiomeGlowKey =
  | 'emerald'
  | 'cyan'
  | 'turquoise'
  | 'magma'
  | 'violet'
  | 'cosmic';

export interface BiomeDefinition {
  id: 1 | 2 | 3 | 4 | 5 | 6;
  nameKey: TranslationKey;
  bgTop: string;
  bgBottom: string;
  accent: string;
  accentSecondary: string;
  particleColor: string;
  soilStroke: string;
  glowKey: BiomeGlowKey;
  startNodeId: number;
  endNodeId: number;
  playableInSlice: boolean;
}

export interface RootNodeMeta {
  id: number;
  biomeId: 1 | 2 | 3 | 4 | 5 | 6;
  nameKey: TranslationKey;
  depthMeters: number;
}

export const BIOMES: readonly BiomeDefinition[] = [
  {
    id: 1,
    nameKey: 'biomes.1',
    bgTop: '#4A3524',
    bgBottom: '#352417',
    accent: '#2D7A4D',
    accentSecondary: '#5CA66B',
    particleColor: '#A9DFB4',
    soilStroke: '#593F2B',
    glowKey: 'emerald',
    startNodeId: 1,
    endNodeId: 5,
    playableInSlice: true,
  },
  {
    id: 2,
    nameKey: 'biomes.2',
    bgTop: '#2B303C',
    bgBottom: '#212633',
    accent: '#1F838C',
    accentSecondary: '#4FAAB0',
    particleColor: '#A7E4E8',
    soilStroke: '#3A4254',
    glowKey: 'cyan',
    startNodeId: 6,
    endNodeId: 10,
    playableInSlice: true,
  },
  {
    id: 3,
    nameKey: 'biomes.3',
    bgTop: '#1B3645',
    bgBottom: '#132A38',
    accent: '#1E73A6',
    accentSecondary: '#4EA2CF',
    particleColor: '#B5E2F7',
    soilStroke: '#274E63',
    glowKey: 'turquoise',
    startNodeId: 11,
    endNodeId: 15,
    playableInSlice: true,
  },
  {
    id: 4,
    nameKey: 'biomes.4',
    bgTop: '#2E1E1A',
    bgBottom: '#3D221A',
    accent: '#C4531E',
    accentSecondary: '#E08434',
    particleColor: '#F7C286',
    soilStroke: '#573024',
    glowKey: 'magma',
    startNodeId: 16,
    endNodeId: 20,
    playableInSlice: true,
  },
  {
    id: 5,
    nameKey: 'biomes.5',
    bgTop: '#241F36',
    bgBottom: '#2D2446',
    accent: '#6F4CA8',
    accentSecondary: '#9B7AD1',
    particleColor: '#D6C4F5',
    soilStroke: '#423663',
    glowKey: 'violet',
    startNodeId: 21,
    endNodeId: 25,
    playableInSlice: true,
  },
  {
    id: 6,
    nameKey: 'biomes.6',
    bgTop: '#141322',
    bgBottom: '#1E1830',
    accent: '#9E436E',
    accentSecondary: '#D4A138',
    particleColor: '#F7DF94',
    soilStroke: '#362A4F',
    glowKey: 'cosmic',
    startNodeId: 26,
    endNodeId: 30,
    playableInSlice: true,
  },
] as const;

export const ROOT_NODES_META: readonly RootNodeMeta[] = [
  // Biome 1 — Solo Fértil
  { id: 1, biomeId: 1, nameKey: 'roots.nodes.1', depthMeters: 4 },
  { id: 2, biomeId: 1, nameKey: 'roots.nodes.2', depthMeters: 12 },
  { id: 3, biomeId: 1, nameKey: 'roots.nodes.3', depthMeters: 25 },
  { id: 4, biomeId: 1, nameKey: 'roots.nodes.4', depthMeters: 45 },
  { id: 5, biomeId: 1, nameKey: 'roots.nodes.5', depthMeters: 75 },
  // Biome 2 — Gruta Micelial
  { id: 6, biomeId: 2, nameKey: 'roots.nodes.6', depthMeters: 120 },
  { id: 7, biomeId: 2, nameKey: 'roots.nodes.7', depthMeters: 190 },
  { id: 8, biomeId: 2, nameKey: 'roots.nodes.8', depthMeters: 290 },
  { id: 9, biomeId: 2, nameKey: 'roots.nodes.9', depthMeters: 430 },
  { id: 10, biomeId: 2, nameKey: 'roots.nodes.10', depthMeters: 620 },
  // Biome 3 — Aquífero Cristalino
  { id: 11, biomeId: 3, nameKey: 'roots.nodes.11', depthMeters: 860 },
  { id: 12, biomeId: 3, nameKey: 'roots.nodes.12', depthMeters: 1150 },
  { id: 13, biomeId: 3, nameKey: 'roots.nodes.13', depthMeters: 1500 },
  { id: 14, biomeId: 3, nameKey: 'roots.nodes.14', depthMeters: 1920 },
  { id: 15, biomeId: 3, nameKey: 'roots.nodes.15', depthMeters: 2400 },
  // Biome 4 — Veios de Magma
  { id: 16, biomeId: 4, nameKey: 'roots.nodes.16', depthMeters: 2950 },
  { id: 17, biomeId: 4, nameKey: 'roots.nodes.17', depthMeters: 3580 },
  { id: 18, biomeId: 4, nameKey: 'roots.nodes.18', depthMeters: 4300 },
  { id: 19, biomeId: 4, nameKey: 'roots.nodes.19', depthMeters: 5100 },
  { id: 20, biomeId: 4, nameKey: 'roots.nodes.20', depthMeters: 6000 },
  // Biome 5 — Manto Etéreo
  { id: 21, biomeId: 5, nameKey: 'roots.nodes.21', depthMeters: 6900 },
  { id: 22, biomeId: 5, nameKey: 'roots.nodes.22', depthMeters: 7800 },
  { id: 23, biomeId: 5, nameKey: 'roots.nodes.23', depthMeters: 8700 },
  { id: 24, biomeId: 5, nameKey: 'roots.nodes.24', depthMeters: 9500 },
  { id: 25, biomeId: 5, nameKey: 'roots.nodes.25', depthMeters: 10200 },
  // Biome 6 — Fissura Cósmica
  { id: 26, biomeId: 6, nameKey: 'roots.nodes.26', depthMeters: 10700 },
  { id: 27, biomeId: 6, nameKey: 'roots.nodes.27', depthMeters: 11100 },
  { id: 28, biomeId: 6, nameKey: 'roots.nodes.28', depthMeters: 11450 },
  { id: 29, biomeId: 6, nameKey: 'roots.nodes.29', depthMeters: 11750 },
  { id: 30, biomeId: 6, nameKey: 'roots.nodes.30', depthMeters: 12000 },
] as const;

export function getBiomeById(id: number): BiomeDefinition {
  const clamped = Math.max(1, Math.min(BIOMES.length, Math.floor(id)));
  return BIOMES[clamped - 1]!;
}

export function getBiomeForRoot(rootId: number): BiomeDefinition {
  const clamped = Math.max(1, Math.min(MAX_ROOT_NODE, Math.floor(rootId)));
  const biomeId = Math.floor((clamped - 1) / 5) + 1;
  return getBiomeById(biomeId);
}

export function getRootNodeMeta(rootId: number): RootNodeMeta | undefined {
  return ROOT_NODES_META.find((node) => node.id === rootId);
}

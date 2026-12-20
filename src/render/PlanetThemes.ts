import { getEterPhase, type GameState, type PlanetId } from '../core';
import type { GlowKey } from './GlowCache';

export type PlanetThemeKey =
  | 'gaia'
  | 'cristalia'
  | 'ignis'
  | 'vespera'
  | 'eter_lunar'
  | 'eter_solar'
  | 'eter_ethereal';

export type CelestialStyle =
  | 'sun'
  | 'twin_moons'
  | 'binary_crimson'
  | 'ringed_giant'
  | 'nebula_lunar'
  | 'nebula_solar'
  | 'nebula_ethereal';

export type RidgeStyle =
  | 'alpine'
  | 'crystal_spires'
  | 'volcanic_peaks'
  | 'floating_mesas'
  | 'nebula_waves';

export type FloraStyle =
  | 'meadow'
  | 'crystal_clusters'
  | 'magma_fissures'
  | 'violet_reeds'
  | 'astral_lotus';

export type WildlifeStyle =
  | 'butterflies'
  | 'prism_wisps'
  | 'embers'
  | 'gravity_motes'
  | 'stardust';

export interface PlanetVisualTheme {
  key: PlanetThemeKey;
  planetId: PlanetId;
  badgeBg: string;
  badgeBorder: string;
  badgeText: string;
  accentGlow: GlowKey;
  celestialStyle: CelestialStyle;
  ridgeStyle: RidgeStyle;
  floraStyle: FloraStyle;
  wildlifeStyle: WildlifeStyle;
  isDarkDaySky: boolean;
  /** 8 sky stops from Deep Space (-2500) to Horizon (GROUND_Y + 18) */
  skyStops: readonly [string, string, string, string, string, string, string, string];
  /** Far, mid, and near mountain ridge gradients [top, bottom] */
  farRidge: readonly [string, string];
  midRidge: readonly [string, string];
  nearRidge: readonly [string, string];
  nearTreeColor: string;
  valleyFogRgb: string;
  /** Cloud tint alpha & color */
  cloudAlphaScale: number;
  /** Ground turf gradient [top, mid, bottom], crest highlight & grass blade colors */
  turfGrad: readonly [string, string, string];
  turfCrest: string;
  bladeDark: string;
  bladeLight: string;
  flowerColors: readonly [string, string, string];
  /** Topsoil geology colors (Biome 1 upper strata) */
  topSoilStops: readonly [string, string, string, string];
  /** 6-stop horizontal bark gradient across the unified tree wood */
  barkStops: readonly [string, string, string, string, string, string];
  barkRimLight: string;
  mossColor: string;
  xylemIdleColor: string;
  /** Foliage tint applied gently on top of each tier's botanical sprite (null = pure Gaia) */
  foliageTintColor: string | null;
  foliageTintAlpha: number;
  /** Subtle ambient screen edge glaze */
  atmosphereTop: string;
  atmosphereBottom: string;
  atmosphereAlpha: number;
}

const PLANET_THEMES: Record<PlanetThemeKey, PlanetVisualTheme> = {
  gaia: {
    key: 'gaia',
    planetId: 'gaia',
    badgeBg: '#E3F2EA',
    badgeBorder: '#2D7D4E',
    badgeText: '#1F5C39',
    accentGlow: 'emerald',
    celestialStyle: 'sun',
    ridgeStyle: 'alpine',
    floraStyle: 'meadow',
    wildlifeStyle: 'butterflies',
    isDarkDaySky: false,
    skyStops: [
      '#050914',
      '#0B162E',
      '#142B54',
      '#234C82',
      '#4B86BC',
      '#80B7D8',
      '#CCE2D0',
      '#E8EBD2',
    ],
    farRidge: ['#88AEC2', '#B6D0CB'],
    midRidge: ['#639087', '#85B09B'],
    nearRidge: ['#447254', '#365C43'],
    nearTreeColor: '#3E6A4E',
    valleyFogRgb: '232, 240, 218',
    cloudAlphaScale: 1,
    turfGrad: ['#78B556', '#4F893F', '#315727'],
    turfCrest: 'rgba(170, 222, 120, 0.68)',
    bladeDark: '#386A2E',
    bladeLight: '#75B454',
    flowerColors: ['#FFFBF0', '#FAD165', '#D9E8FA'],
    topSoilStops: ['#4E3724', '#543C27', '#483220', '#332216'],
    barkStops: ['#462D1D', '#4F3421', '#5D3E27', '#755034', '#865C3B', '#6B472C'],
    barkRimLight: 'rgba(255, 224, 174, 0.16)',
    mossColor: 'rgba(72, 128, 56, 0.54)',
    xylemIdleColor: '128, 210, 148',
    foliageTintColor: null,
    foliageTintAlpha: 0,
    atmosphereTop: 'rgba(16, 48, 36, 0)',
    atmosphereBottom: 'rgba(12, 30, 22, 0)',
    atmosphereAlpha: 0,
  },

  cristalia: {
    key: 'cristalia',
    planetId: 'cristalia',
    badgeBg: '#E0F4F8',
    badgeBorder: '#1E8096',
    badgeText: '#135768',
    accentGlow: 'cyan',
    celestialStyle: 'twin_moons',
    ridgeStyle: 'crystal_spires',
    floraStyle: 'crystal_clusters',
    wildlifeStyle: 'prism_wisps',
    isDarkDaySky: false,
    skyStops: [
      '#040C18',
      '#091E36',
      '#0F3659',
      '#1A567F',
      '#2E81A8',
      '#61B5CC',
      '#A8DFEA',
      '#DCF4F7',
    ],
    farRidge: ['#679CB8', '#99CCD9'],
    midRidge: ['#3C7A96', '#67ABB8'],
    nearRidge: ['#235870', '#184054'],
    nearTreeColor: '#2A6A82',
    valleyFogRgb: '198, 240, 248',
    cloudAlphaScale: 0.82,
    turfGrad: ['#5EC5CF', '#328E9C', '#1B5A6B'],
    turfCrest: 'rgba(196, 250, 255, 0.85)',
    bladeDark: '#1C6C7D',
    bladeLight: '#7EE0EB',
    flowerColors: ['#E6FBFF', '#7CE8F5', '#C2F0FF'],
    topSoilStops: ['#204054', '#264B62', '#1E3C4F', '#162C3C'],
    barkStops: ['#3D4B59', '#4A5B6B', '#5E7282', '#7C93A4', '#98B2C4', '#6E8596'],
    barkRimLight: 'rgba(194, 245, 255, 0.24)',
    mossColor: 'rgba(84, 212, 224, 0.48)',
    xylemIdleColor: '110, 232, 248',
    foliageTintColor: '#36B8CC',
    foliageTintAlpha: 0.34,
    atmosphereTop: 'rgba(18, 92, 122, 0.16)',
    atmosphereBottom: 'rgba(10, 44, 72, 0.14)',
    atmosphereAlpha: 0.22,
  },

  ignis: {
    key: 'ignis',
    planetId: 'ignis',
    badgeBg: '#FDECE2',
    badgeBorder: '#C8561F',
    badgeText: '#8E360C',
    accentGlow: 'magma',
    celestialStyle: 'binary_crimson',
    ridgeStyle: 'volcanic_peaks',
    floraStyle: 'magma_fissures',
    wildlifeStyle: 'embers',
    isDarkDaySky: true,
    skyStops: [
      '#0B0509',
      '#1C090E',
      '#341214',
      '#581D18',
      '#8A321C',
      '#BD5224',
      '#E2883A',
      '#F4B85B',
    ],
    farRidge: ['#7D3624', '#B85F34'],
    midRidge: ['#572219', '#8A3820'],
    nearRidge: ['#341612', '#220E0C'],
    nearTreeColor: '#4A1D14',
    valleyFogRgb: '245, 162, 82',
    cloudAlphaScale: 0.48,
    turfGrad: ['#6B321C', '#451E14', '#28110C'],
    turfCrest: 'rgba(255, 178, 72, 0.82)',
    bladeDark: '#5E2414',
    bladeLight: '#E88532',
    flowerColors: ['#FFE082', '#FF8A3D', '#FFF0B8'],
    topSoilStops: ['#381A14', '#452016', '#331610', '#240E0B'],
    barkStops: ['#281915', '#342019', '#472B1F', '#613824', '#7C4728', '#522E1C'],
    barkRimLight: 'rgba(255, 186, 102, 0.26)',
    mossColor: 'rgba(235, 124, 42, 0.48)',
    xylemIdleColor: '252, 168, 66',
    foliageTintColor: '#E07020',
    foliageTintAlpha: 0.42,
    atmosphereTop: 'rgba(130, 38, 12, 0.22)',
    atmosphereBottom: 'rgba(64, 18, 10, 0.18)',
    atmosphereAlpha: 0.24,
  },

  vespera: {
    key: 'vespera',
    planetId: 'vespera',
    badgeBg: '#EFE8FA',
    badgeBorder: '#6B4CA3',
    badgeText: '#492E7A',
    accentGlow: 'violet',
    celestialStyle: 'ringed_giant',
    ridgeStyle: 'floating_mesas',
    floraStyle: 'violet_reeds',
    wildlifeStyle: 'gravity_motes',
    isDarkDaySky: true,
    skyStops: [
      '#060514',
      '#120D2C',
      '#221649',
      '#38226E',
      '#543592',
      '#7A54B5',
      '#A885D8',
      '#D2B8ED',
    ],
    farRidge: ['#5D448E', '#8F76BA'],
    midRidge: ['#402C6C', '#664B98'],
    nearRidge: ['#281A4A', '#1B1136'],
    nearTreeColor: '#362361',
    valleyFogRgb: '204, 178, 240',
    cloudAlphaScale: 0.56,
    turfGrad: ['#7E5AB8', '#4F3582', '#2E1E54'],
    turfCrest: 'rgba(218, 192, 255, 0.82)',
    bladeDark: '#472E7A',
    bladeLight: '#B491F0',
    flowerColors: ['#F2E6FF', '#D699FF', '#FCE09B'],
    topSoilStops: ['#2B1E45', '#342454', '#261A3E', '#1B122E'],
    barkStops: ['#2C213B', '#38294B', '#4A3663', '#61487D', '#795C99', '#533C6D'],
    barkRimLight: 'rgba(218, 188, 255, 0.24)',
    mossColor: 'rgba(156, 114, 224, 0.52)',
    xylemIdleColor: '192, 152, 252',
    foliageTintColor: '#7B52BD',
    foliageTintAlpha: 0.36,
    atmosphereTop: 'rgba(66, 28, 112, 0.20)',
    atmosphereBottom: 'rgba(34, 14, 68, 0.16)',
    atmosphereAlpha: 0.22,
  },

  eter_lunar: {
    key: 'eter_lunar',
    planetId: 'eter',
    badgeBg: '#E6F1FA',
    badgeBorder: '#3B7EA8',
    badgeText: '#1F4F72',
    accentGlow: 'cyan',
    celestialStyle: 'nebula_lunar',
    ridgeStyle: 'nebula_waves',
    floraStyle: 'astral_lotus',
    wildlifeStyle: 'stardust',
    isDarkDaySky: true,
    skyStops: [
      '#050712',
      '#0C1329',
      '#152345',
      '#1E3A64',
      '#2B5884',
      '#447DA2',
      '#78B2C8',
      '#B8DCE6',
    ],
    farRidge: ['#3C698A', '#6FA1BA'],
    midRidge: ['#244666', '#42708F'],
    nearRidge: ['#162C46', '#0E1E32'],
    nearTreeColor: '#203E5E',
    valleyFogRgb: '176, 228, 246',
    cloudAlphaScale: 0.45,
    turfGrad: ['#4D9BB8', '#2C6482', '#183C54'],
    turfCrest: 'rgba(202, 244, 255, 0.85)',
    bladeDark: '#1E5470',
    bladeLight: '#8AD9F0',
    flowerColors: ['#FFF8DC', '#99EAFF', '#E4C4FF'],
    topSoilStops: ['#1B2642', '#212E4F', '#17203A', '#11162B'],
    barkStops: ['#2B2D47', '#383B5C', '#4B4F78', '#646A99', '#7E86B8', '#525782'],
    barkRimLight: 'rgba(196, 236, 255, 0.26)',
    mossColor: 'rgba(110, 206, 232, 0.50)',
    xylemIdleColor: '146, 226, 252',
    foliageTintColor: '#56A4CC',
    foliageTintAlpha: 0.34,
    atmosphereTop: 'rgba(24, 72, 110, 0.20)',
    atmosphereBottom: 'rgba(14, 34, 62, 0.16)',
    atmosphereAlpha: 0.2,
  },

  eter_solar: {
    key: 'eter_solar',
    planetId: 'eter',
    badgeBg: '#FDF1DE',
    badgeBorder: '#C77A1C',
    badgeText: '#7D4808',
    accentGlow: 'starGold',
    celestialStyle: 'nebula_solar',
    ridgeStyle: 'nebula_waves',
    floraStyle: 'astral_lotus',
    wildlifeStyle: 'stardust',
    isDarkDaySky: true,
    skyStops: [
      '#0B0612',
      '#1F0E26',
      '#3C1834',
      '#642736',
      '#94432E',
      '#C46D32',
      '#E2A04E',
      '#F5CE7E',
    ],
    farRidge: ['#8C4D46', '#C27A58'],
    midRidge: ['#633138', '#944F44'],
    nearRidge: ['#3C1C2A', '#26111C'],
    nearTreeColor: '#4F2436',
    valleyFogRgb: '250, 204, 128',
    cloudAlphaScale: 0.45,
    turfGrad: ['#C98A3E', '#8A5226', '#542D18'],
    turfCrest: 'rgba(255, 232, 152, 0.88)',
    bladeDark: '#703D1E',
    bladeLight: '#F0B85A',
    flowerColors: ['#FFFCE0', '#FFD875', '#FFA8C8'],
    topSoilStops: ['#331C2B', '#3E2233', '#2B1624', '#1E0F1A'],
    barkStops: ['#36222E', '#472C3B', '#5E3A4B', '#7B4D5E', '#99646F', '#684152'],
    barkRimLight: 'rgba(255, 220, 150, 0.28)',
    mossColor: 'rgba(232, 176, 72, 0.50)',
    xylemIdleColor: '252, 212, 108',
    foliageTintColor: '#D98E32',
    foliageTintAlpha: 0.36,
    atmosphereTop: 'rgba(128, 62, 26, 0.20)',
    atmosphereBottom: 'rgba(56, 22, 34, 0.16)',
    atmosphereAlpha: 0.2,
  },

  eter_ethereal: {
    key: 'eter_ethereal',
    planetId: 'eter',
    badgeBg: '#F7E7F0',
    badgeBorder: '#A64272',
    badgeText: '#75254D',
    accentGlow: 'cosmic',
    celestialStyle: 'nebula_ethereal',
    ridgeStyle: 'nebula_waves',
    floraStyle: 'astral_lotus',
    wildlifeStyle: 'stardust',
    isDarkDaySky: true,
    skyStops: [
      '#080514',
      '#1A0B2B',
      '#32144A',
      '#541E68',
      '#7D3282',
      '#A84F92',
      '#CE82AD',
      '#EABFD0',
    ],
    farRidge: ['#784282', '#AD74AD'],
    midRidge: ['#522863', '#7E468A'],
    nearRidge: ['#321744', '#200E2E'],
    nearTreeColor: '#421E58',
    valleyFogRgb: '238, 184, 216',
    cloudAlphaScale: 0.48,
    turfGrad: ['#A85284', '#6E305D', '#421B3D'],
    turfCrest: 'rgba(255, 216, 236, 0.85)',
    bladeDark: '#5C2650',
    bladeLight: '#E892BE',
    flowerColors: ['#FFF6DE', '#F5A8D8', '#F7D274'],
    topSoilStops: ['#2A1636', '#331B42', '#24122E', '#180C21'],
    barkStops: ['#301D36', '#3F2647', '#54335E', '#6E4478', '#8A5A94', '#5E3969'],
    barkRimLight: 'rgba(255, 206, 236, 0.26)',
    mossColor: 'rgba(218, 118, 174, 0.48)',
    xylemIdleColor: '246, 172, 218',
    foliageTintColor: '#B54E88',
    foliageTintAlpha: 0.36,
    atmosphereTop: 'rgba(104, 28, 84, 0.22)',
    atmosphereBottom: 'rgba(42, 14, 58, 0.18)',
    atmosphereAlpha: 0.22,
  },
};

export function getPlanetVisualTheme(state: GameState): PlanetVisualTheme {
  const pid = state.meta.activePlanetId;
  if (pid === 'eter') {
    const phase = getEterPhase(state).phase;
    return PLANET_THEMES[`eter_${phase}`];
  }
  return PLANET_THEMES[pid] ?? PLANET_THEMES.gaia;
}

export function getPlanetThemeById(planetId: PlanetId): PlanetVisualTheme {
  if (planetId === 'eter') {
    return PLANET_THEMES.eter_ethereal;
  }
  return PLANET_THEMES[planetId] ?? PLANET_THEMES.gaia;
}

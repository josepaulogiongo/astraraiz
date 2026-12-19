import { MAX_ROOT_NODE } from '../data/biomes';

export const GROUND_Y = 0;
export const TRUNK_FOCUS_Y = -55;
export const CANOPY_TIER1_Y = -225;
export const CANOPY_TIER2_Y = -510;
export const CANOPY_TIER3_Y = -840;
export const CANOPY_TIER4_Y = -1180;
export const CANOPY_TIER5_Y = -1540;
export const CANOPY_TIER6_Y = -1920;

export const ROOT_START_Y = 110;
export const ROOT_STEP_Y = 135;
export const BIOME_BOUNDARY_Y = 718; // Between root 5 (650) and root 6 (785)

const CANOPY_Y_BY_TIER: readonly number[] = [
  CANOPY_TIER1_Y,
  CANOPY_TIER2_Y,
  CANOPY_TIER3_Y,
  CANOPY_TIER4_Y,
  CANOPY_TIER5_Y,
  CANOPY_TIER6_Y,
];

const SKY_BARRIER_Y_BY_ID: readonly number[] = [
  -355, // Sky barrier 1 (before Tier 2)
  -675, // Sky barrier 2 (before Tier 3)
  -1010, // Sky barrier 3 (before Tier 4)
  -1360, // Sky barrier 4 (before Tier 5)
  -1730, // Sky barrier 5 (before Tier 6)
];

export interface Point2D {
  x: number;
  y: number;
}

export interface CubicBezierCurve {
  p0: Point2D;
  cp1: Point2D;
  cp2: Point2D;
  p3: Point2D;
  width: number;
}

export interface RootBranchGeometry {
  main: CubicBezierCurve;
  side: -1 | 1;
  subBranches: CubicBezierCurve[];
  nodules: Array<{ x: number; y: number; radius: number; phase: number }>;
}

export interface RootNodeGeometry {
  rootId: number;
  y: number;
  biomeId: 1 | 2 | 3 | 4 | 5 | 6;
  branches: RootBranchGeometry[];
}

export interface CanopyLeafCluster {
  x: number;
  y: number;
  rx: number;
  ry: number;
  angle: number;
  phase: number;
}

export interface CanopyBloomPoint {
  x: number;
  y: number;
  radius: number;
  phase: number;
  isDewFruit: boolean;
}

export interface CanopyBranchGeometry {
  tier: 1 | 2 | 3 | 4 | 5 | 6;
  branches: CubicBezierCurve[];
  clusters: CanopyLeafCluster[];
  blooms: CanopyBloomPoint[];
}

export interface CloudBand {
  offsetX: number;
  y: number;
  width: number;
  height: number;
  speed: number;
  alpha: number;
}

export interface SkyStar {
  x: number;
  y: number;
  radius: number;
  phase: number;
  alpha: number;
}

export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getRootNodeY(rootId: number): number {
  const safeId = Math.max(1, Math.floor(rootId));
  return ROOT_START_Y + (safeId - 1) * ROOT_STEP_Y;
}

export function getBiomeBoundaryY(soilBarrierId: number): number {
  const clamped = Math.max(1, Math.min(5, Math.floor(soilBarrierId)));
  const lastRootPrev = clamped * 5;
  const firstRootNext = lastRootPrev + 1;
  return Math.round((getRootNodeY(lastRootPrev) + getRootNodeY(firstRootNext)) * 0.5);
}

export function getCanopyTierY(tier: number): number {
  const clamped = Math.max(1, Math.min(6, Math.floor(tier)));
  return CANOPY_Y_BY_TIER[clamped - 1]!;
}

export function getSkyBarrierY(skyBarrierId: number): number {
  const clamped = Math.max(1, Math.min(5, Math.floor(skyBarrierId)));
  return SKY_BARRIER_Y_BY_ID[clamped - 1]!;
}

export function getWorldBounds(
  deepestUnlockedRootId: number,
  canopyTier: number,
): { minY: number; maxY: number } {
  const clampedRoot = Math.max(1, Math.min(MAX_ROOT_NODE, deepestUnlockedRootId));
  const nextPeekRoot = Math.min(MAX_ROOT_NODE, clampedRoot + 1);
  const maxY = Math.max(getRootNodeY(nextPeekRoot) + 180, 360);
  const activeTier = Math.max(1, Math.min(6, Math.floor(canopyTier)));
  const peekTier = Math.min(6, activeTier + 1);
  const minY = Math.min(getCanopyTierY(activeTier) - 210, getSkyBarrierY(Math.max(1, peekTier - 1)) - 120);
  return { minY, maxY };
}

function evalCubicBezier(
  curve: CubicBezierCurve,
  t: number,
  out: Point2D,
): Point2D {
  const u = 1 - t;
  const tt = t * t;
  const uu = u * u;
  const uuu = uu * u;
  const ttt = tt * t;

  out.x =
    uuu * curve.p0.x +
    3 * uu * t * curve.cp1.x +
    3 * u * tt * curve.cp2.x +
    ttt * curve.p3.x;
  out.y =
    uuu * curve.p0.y +
    3 * uu * t * curve.cp1.y +
    3 * u * tt * curve.cp2.y +
    ttt * curve.p3.y;
  return out;
}

const rootGeometryCache = new Map<number, RootNodeGeometry>();

export function getRootGeometry(rootId: number): RootNodeGeometry {
  const safeId = Math.max(1, Math.min(MAX_ROOT_NODE, Math.floor(rootId)));
  const cached = rootGeometryCache.get(safeId);
  if (cached) {
    return cached;
  }

  const rng = mulberry32(safeId * 7919 + 104729);
  const y = getRootNodeY(safeId);
  const biomeId = (Math.floor((safeId - 1) / 5) + 1) as 1 | 2 | 3 | 4 | 5 | 6;
  const depthFactor = 1 + (safeId - 1) * 0.02;
  const branches: RootBranchGeometry[] = [];
  const tempPoint: Point2D = { x: 0, y: 0 };

  const sides: Array<-1 | 1> = [-1, 1];
  for (const side of sides) {
    const startX = side * (16 + rng() * 5);
    const startY = y - 10 + (rng() - 0.5) * 16;
    const reach = (118 + rng() * 52) * Math.min(1.42, depthFactor);
    const endY = y + 36 + rng() * 54;

    const main: CubicBezierCurve = {
      p0: { x: startX, y: startY },
      cp1: { x: side * (reach * 0.34), y: startY + (rng() - 0.2) * 32 },
      cp2: { x: side * (reach * 0.72), y: y + 18 + rng() * 34 },
      p3: { x: side * reach, y: endY },
      width: 5.5 + rng() * 2.2,
    };

    const subBranches: CubicBezierCurve[] = [];
    const nodules: Array<{ x: number; y: number; radius: number; phase: number }> = [];

    const subCount = 4;
    for (let i = 0; i < subCount; i += 1) {
      const tAnchor = 0.24 + i * 0.19 + (rng() - 0.5) * 0.05;
      evalCubicBezier(main, tAnchor, tempPoint);
      const subSide = i % 2 === 0 ? 1 : -1;
      const subLen = 34 + rng() * 38;
      const subDx = side * (subLen * (0.45 + rng() * 0.45));
      const subDy = subSide * (20 + rng() * 30) + 12;

      const subCurve: CubicBezierCurve = {
        p0: { x: tempPoint.x, y: tempPoint.y },
        cp1: {
          x: tempPoint.x + subDx * 0.42,
          y: tempPoint.y + subDy * 0.28,
        },
        cp2: {
          x: tempPoint.x + subDx * 0.78,
          y: tempPoint.y + subDy * 0.85,
        },
        p3: {
          x: tempPoint.x + subDx,
          y: tempPoint.y + subDy,
        },
        width: 2.1 + rng() * 1.4,
      };
      subBranches.push(subCurve);

      nodules.push({
        x: subCurve.p3.x,
        y: subCurve.p3.y,
        radius: 2.8 + rng() * 2.4,
        phase: rng() * Math.PI * 2,
      });
    }

    for (let j = 0; j < 2; j += 1) {
      const t = 0.42 + j * 0.36;
      evalCubicBezier(main, t, tempPoint);
      nodules.push({
        x: tempPoint.x,
        y: tempPoint.y,
        radius: 3.4 + rng() * 2,
        phase: rng() * Math.PI * 2,
      });
    }

    branches.push({ main, side, subBranches, nodules });
  }

  const geometry: RootNodeGeometry = {
    rootId: safeId,
    y,
    biomeId,
    branches,
  };
  rootGeometryCache.set(safeId, geometry);
  return geometry;
}

const canopyCache = new Map<number, CanopyBranchGeometry>();

export function getCanopyGeometry(tier: 1 | 2 | 3 | 4 | 5 | 6): CanopyBranchGeometry {
  const cached = canopyCache.get(tier);
  if (cached) {
    return cached;
  }

  const rng = mulberry32(tier * 31337 + 17);
  const branches: CubicBezierCurve[] = [];
  const clusters: CanopyLeafCluster[] = [];
  const blooms: CanopyBloomPoint[] = [];
  const tempPoint: Point2D = { x: 0, y: 0 };

  const tierCenterY = getCanopyTierY(tier);
  const spreadScale = 1 + (tier - 1) * 0.14;
  const startBaseY = tier === 1 ? -125 : getSkyBarrierY(tier - 1) - 10;

  const defs: Array<{ side: -1 | 1; startY: number; reach: number; rise: number }> = [
    { side: -1, startY: startBaseY, reach: 138 * spreadScale, rise: 108 },
    { side: 1, startY: startBaseY - 10, reach: 144 * spreadScale, rise: 118 },
    { side: -1, startY: startBaseY - 52, reach: 112 * spreadScale, rise: 132 },
    { side: 1, startY: startBaseY - 60, reach: 118 * spreadScale, rise: 138 },
    { side: -1, startY: startBaseY - 88, reach: 58 * spreadScale, rise: 142 },
    { side: 1, startY: startBaseY - 94, reach: 62 * spreadScale, rise: 148 },
  ];

  defs.forEach((def) => {
    const curve: CubicBezierCurve = {
      p0: { x: def.side * 10, y: def.startY },
      cp1: { x: def.side * def.reach * 0.44, y: def.startY - def.rise * 0.28 },
      cp2: { x: def.side * def.reach * 0.78, y: def.startY - def.rise * 0.88 },
      p3: { x: def.side * def.reach, y: def.startY - def.rise },
      width: Math.max(4.5, 8 - tier * 0.4) + rng() * 2.4,
    };
    branches.push(curve);

    evalCubicBezier(curve, 0.62, tempPoint);
    clusters.push({
      x: tempPoint.x,
      y: tempPoint.y - 8,
      rx: (42 + rng() * 14) * Math.min(1.35, spreadScale * 0.92),
      ry: 24 + rng() * 9,
      angle: def.side * (0.12 + rng() * 0.14),
      phase: rng() * Math.PI * 2,
    });

    clusters.push({
      x: curve.p3.x,
      y: curve.p3.y - 5,
      rx: (48 + rng() * 18) * Math.min(1.35, spreadScale * 0.92),
      ry: 28 + rng() * 10,
      angle: def.side * (0.06 + rng() * 0.16),
      phase: rng() * Math.PI * 2,
    });

    blooms.push({
      x: curve.p3.x + (rng() - 0.5) * 34,
      y: curve.p3.y + (rng() - 0.5) * 18,
      radius: 3.6 + rng() * 2.2 + (tier - 1) * 0.35,
      phase: rng() * Math.PI * 2,
      isDewFruit: tier >= 2,
    });
  });

  // Central luminous crown cluster
  clusters.push({
    x: 0,
    y: tierCenterY - 82,
    rx: 88 + (tier - 1) * 12,
    ry: 46 + (tier - 1) * 4,
    angle: 0,
    phase: tier * 0.7,
  });
  blooms.push(
    { x: -28 - tier * 4, y: tierCenterY - 94, radius: 4.5 + tier * 0.3, phase: 0.4, isDewFruit: tier >= 2 },
    { x: 0, y: tierCenterY - 118, radius: 5.2 + tier * 0.35, phase: 1.8, isDewFruit: tier >= 2 },
    { x: 30 + tier * 4, y: tierCenterY - 88, radius: 4.3 + tier * 0.3, phase: 3.1, isDewFruit: tier >= 2 },
  );

  const result: CanopyBranchGeometry = { tier, branches, clusters, blooms };
  canopyCache.set(tier, result);
  return result;
}

const cloudBandsCache: CloudBand[] = (() => {
  const rng = mulberry32(99001);
  const bands: CloudBand[] = [];
  for (let i = 0; i < 8; i += 1) {
    bands.push({
      offsetX: rng() * 2 - 1,
      y: -410 - i * 38 + (rng() - 0.5) * 16,
      width: 150 + rng() * 170,
      height: 28 + rng() * 26,
      speed: 8 + rng() * 12,
      alpha: 0.11 + rng() * 0.13,
    });
  }
  return bands;
})();

export function getCloudBands(): readonly CloudBand[] {
  return cloudBandsCache;
}

const skyStarsCache: SkyStar[] = (() => {
  const rng = mulberry32(77331);
  const stars: SkyStar[] = [];
  for (let i = 0; i < 90; i += 1) {
    stars.push({
      x: rng() * 2 - 1, // normalized -1..1 of viewport width
      y: -720 - rng() * 1550,
      radius: 0.9 + rng() * 2.1,
      phase: rng() * Math.PI * 2,
      alpha: 0.35 + rng() * 0.65,
    });
  }
  return stars;
})();

export function getSkyStars(): readonly SkyStar[] {
  return skyStarsCache;
}

export function sampleXylemVein(
  veinIndex: number,
  veinCount: number,
  t: number,
  bottomY: number,
  topY: number,
  trunkHalfWidth: number,
  out: Point2D,
): Point2D {
  const clampedT = Math.max(0, Math.min(1, t));
  const safeCount = Math.max(1, veinCount);
  const normalized = safeCount === 1 ? 0 : (veinIndex / (safeCount - 1)) * 2 - 1;
  const sway = Math.sin(clampedT * Math.PI * 3 + veinIndex * 1.35) * (trunkHalfWidth * 0.2);
  const taper = 1 - clampedT * 0.28;

  out.x = normalized * trunkHalfWidth * 0.62 * taper + sway;
  out.y = bottomY + (topY - bottomY) * clampedT;
  return out;
}

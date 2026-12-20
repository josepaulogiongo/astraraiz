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
  depth?: 'back' | 'mid' | 'front';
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
  subBranches: CubicBezierCurve[];
  backClusters: CanopyLeafCluster[];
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

export function evalCubicBezier(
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
  const depthFactor = 1 + (safeId - 1) * 0.018;
  const branches: RootBranchGeometry[] = [];
  const tempPoint: Point2D = { x: 0, y: 0 };

  // Stagger left & right roots slightly vertically for natural gnarled asymmetry
  const sides: Array<-1 | 1> = [-1, 1];
  for (let sIdx = 0; sIdx < sides.length; sIdx += 1) {
    const side = sides[sIdx]!;
    // Anchor squarely inside the central taproot spine so roots NEVER detach!
    const startX = side * (2 + rng() * 3);
    const staggerY = (sIdx === 0 ? -10 : 4) + (rng() - 0.5) * 14;
    const startY = y + staggerY;
    const reach = (132 + rng() * 54) * Math.min(1.42, depthFactor);
    const endY = startY + 42 + rng() * 48;

    const main: CubicBezierCurve = {
      p0: { x: startX, y: startY },
      // Sweep naturally downward-outward from the taproot tangent first
      cp1: { x: side * (reach * 0.24), y: startY + 18 + rng() * 20 },
      cp2: { x: side * (reach * 0.68), y: startY + 16 + rng() * 34 },
      p3: { x: side * reach, y: endY },
      width: Math.max(6.2, 9.8 - Math.min(3, (safeId - 1) * 0.14)) + rng() * 2.2,
    };

    const subBranches: CubicBezierCurve[] = [];
    const nodules: Array<{ x: number; y: number; radius: number; phase: number }> = [];

    const subCount = 5;
    for (let i = 0; i < subCount; i += 1) {
      const tAnchor = 0.2 + i * 0.165 + (rng() - 0.5) * 0.04;
      evalCubicBezier(main, tAnchor, tempPoint);
      // Mostly grow downward & outward with organic forks
      const downwardBias = i % 3 === 1 ? -0.35 : 1;
      const subLen = (36 + rng() * 42) * (1 - i * 0.08);
      const subDx = side * (subLen * (0.42 + rng() * 0.5));
      const subDy = downwardBias * (24 + rng() * 28) + 14;

      const subCurve: CubicBezierCurve = {
        p0: { x: tempPoint.x, y: tempPoint.y },
        cp1: {
          x: tempPoint.x + subDx * 0.38,
          y: tempPoint.y + subDy * 0.24,
        },
        cp2: {
          x: tempPoint.x + subDx * 0.76,
          y: tempPoint.y + subDy * 0.84,
        },
        p3: {
          x: tempPoint.x + subDx,
          y: tempPoint.y + subDy,
        },
        width: Math.max(2.2, (main.width * (1 - tAnchor * 0.55)) * 0.52) + rng() * 0.9,
      };
      subBranches.push(subCurve);

      nodules.push({
        x: subCurve.p3.x,
        y: subCurve.p3.y,
        radius: 2.6 + rng() * 2.2,
        phase: rng() * Math.PI * 2,
      });
    }

    for (let j = 0; j < 2; j += 1) {
      const t = 0.45 + j * 0.42;
      evalCubicBezier(main, t, tempPoint);
      nodules.push({
        x: tempPoint.x,
        y: tempPoint.y,
        radius: 3.0 + rng() * 1.8,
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

  const rng = mulberry32(tier * 31337 + 193);
  const branches: CubicBezierCurve[] = [];
  const subBranches: CubicBezierCurve[] = [];
  const backClusters: CanopyLeafCluster[] = [];
  const clusters: CanopyLeafCluster[] = [];
  const blooms: CanopyBloomPoint[] = [];
  const tempPoint: Point2D = { x: 0, y: 0 };

  const tierCenterY = getCanopyTierY(tier);
  const spreadScale = 1 + (tier - 1) * 0.13;
  // Start lower boughs closer together in a compact, organic crown fork zone
  const crownBaseY = tier === 1 ? -112 : getSkyBarrierY(tier - 1) - 18;

  // Cohesive, naturally asymmetrical primary boughs (sweeping gracefully outward & curving into the crown)
  const defs: Array<{
    side: -1 | 1;
    startY: number;
    reach: number;
    rise: number;
    bendOut: number;
    widthScale: number;
    archDip: number;
  }> = [
    // Sturdy sweeping lower-left & lower-right framing limbs
    { side: -1, startY: crownBaseY, reach: 124 * spreadScale, rise: 78, bendOut: 0.42, widthScale: 1.12, archDip: 14 },
    { side: 1, startY: crownBaseY - 10, reach: 132 * spreadScale, rise: 88, bendOut: 0.44, widthScale: 1.15, archDip: 12 },
    // Mid-crown arching structural boughs
    { side: -1, startY: crownBaseY - 26, reach: 96 * spreadScale, rise: 112, bendOut: 0.36, widthScale: 0.96, archDip: 6 },
    { side: 1, startY: crownBaseY - 34, reach: 102 * spreadScale, rise: 118, bendOut: 0.38, widthScale: 0.98, archDip: 6 },
    // Inner upper-crown limbs uniting seamlessly into the central dome
    { side: -1, startY: crownBaseY - 46, reach: 48 * spreadScale, rise: 126, bendOut: 0.3, widthScale: 0.82, archDip: 2 },
    { side: 1, startY: crownBaseY - 50, reach: 52 * spreadScale, rise: 130, bendOut: 0.32, widthScale: 0.84, archDip: 2 },
  ];

  const baseBranchW = Math.max(7.2, 11.4 - tier * 0.55);

  defs.forEach((def, idx) => {
    // Anchor squarely inside the trunk centerline so branches melt seamlessly from the trunk wood
    const p0x = def.side * 2.5;
    const p0y = def.startY;
    const tipX = def.side * def.reach;
    const tipY = def.startY - def.rise;

    // Smooth S-curve: leaves the trunk tangent upward first, then arches gracefully outward!
    const curve: CubicBezierCurve = {
      p0: { x: p0x, y: p0y },
      cp1: { x: def.side * (def.reach * 0.16), y: p0y - def.rise * 0.48 },
      cp2: { x: def.side * (def.reach * (0.58 + def.bendOut * 0.25)), y: tipY - def.archDip },
      p3: { x: tipX, y: tipY },
      width: baseBranchW * def.widthScale + rng() * 1.4,
    };
    branches.push(curve);

    // Forked organic secondary limb sprouting naturally from each primary bough
    const forkT = 0.42 + (idx % 2) * 0.1;
    evalCubicBezier(curve, forkT, tempPoint);
    const subDir = idx % 2 === 0 ? 1 : -1;
    const subReachX = def.side * (28 + rng() * 24) * Math.min(1.25, spreadScale) + subDir * 8;
    const subRiseY = 34 + rng() * 26;
    const subCurve: CubicBezierCurve = {
      p0: { x: tempPoint.x, y: tempPoint.y },
      cp1: {
        x: tempPoint.x + subReachX * 0.25,
        y: tempPoint.y - subRiseY * 0.55,
      },
      cp2: {
        x: tempPoint.x + subReachX * 0.72,
        y: tempPoint.y - subRiseY * 0.92,
      },
      p3: {
        x: tempPoint.x + subReachX,
        y: tempPoint.y - subRiseY,
      },
      width: Math.max(3.6, curve.width * 0.52),
    };
    subBranches.push(subCurve);

    // Back-layer deep shaded foliage tucked BEHIND the upper bough for authentic 3D canopy volume
    evalCubicBezier(curve, 0.58, tempPoint);
    backClusters.push({
      x: tempPoint.x * 0.88,
      y: tempPoint.y - 10,
      rx: (52 + rng() * 12) * Math.min(1.3, spreadScale * 0.94),
      ry: 34 + rng() * 8,
      angle: def.side * (0.06 + rng() * 0.08),
      phase: rng() * Math.PI * 2,
      depth: 'back',
    });

    // Mid-bough lush overlapping leaf mass bridging branch to crown (closes bald gaps!)
    evalCubicBezier(curve, 0.64, tempPoint);
    clusters.push({
      x: tempPoint.x,
      y: tempPoint.y - 14,
      rx: (48 + rng() * 14) * Math.min(1.32, spreadScale * 0.95),
      ry: 30 + rng() * 9,
      angle: def.side * (0.08 + rng() * 0.1),
      phase: rng() * Math.PI * 2,
      depth: 'mid',
    });

    // Outer bough foliage dome nestled closely around the limb tip
    clusters.push({
      x: curve.p3.x * 0.95,
      y: curve.p3.y - 8,
      rx: (52 + rng() * 16) * Math.min(1.34, spreadScale * 0.95),
      ry: 32 + rng() * 10,
      angle: def.side * (0.05 + rng() * 0.1),
      phase: rng() * Math.PI * 2,
      depth: 'front',
    });

    // Secondary twig crown tuft to keep the silhouette billowing and full
    clusters.push({
      x: subCurve.p3.x,
      y: subCurve.p3.y - 6,
      rx: (42 + rng() * 12) * Math.min(1.28, spreadScale * 0.92),
      ry: 27 + rng() * 8,
      angle: def.side * 0.06,
      phase: rng() * Math.PI * 2,
      depth: 'front',
    });

    blooms.push({
      x: curve.p3.x * 0.92 + (rng() - 0.5) * 26,
      y: curve.p3.y - 8 + (rng() - 0.5) * 16,
      radius: 3.4 + rng() * 2.0 + (tier - 1) * 0.3,
      phase: rng() * Math.PI * 2,
      isDewFruit: tier >= 2,
    });
  });

  // Cohesive central shadow-back heart behind the main fork so the crown reads as ONE lush organism
  backClusters.push(
    {
      x: 0,
      y: tierCenterY - 26,
      rx: 102 * Math.min(1.32, spreadScale),
      ry: 58 + (tier - 1) * 4,
      angle: 0,
      phase: tier * 0.5,
      depth: 'back',
    },
    {
      x: -46 * spreadScale,
      y: tierCenterY - 12,
      rx: 68 * Math.min(1.25, spreadScale),
      ry: 42,
      angle: -0.08,
      phase: tier * 1.1,
      depth: 'back',
    },
    {
      x: 48 * spreadScale,
      y: tierCenterY - 14,
      rx: 70 * Math.min(1.25, spreadScale),
      ry: 42,
      angle: 0.08,
      phase: tier * 1.7,
      depth: 'back',
    },
  );

  // Overlapping sunlit central crown domes uniting the entire tree top
  clusters.push(
    {
      x: -34 * Math.min(1.2, spreadScale),
      y: tierCenterY - 46,
      rx: 64 + (tier - 1) * 9,
      ry: 38 + (tier - 1) * 3,
      angle: -0.05,
      phase: tier * 0.9 + 0.5,
      depth: 'front',
    },
    {
      x: 34 * Math.min(1.2, spreadScale),
      y: tierCenterY - 50,
      rx: 66 + (tier - 1) * 9,
      ry: 38 + (tier - 1) * 3,
      angle: 0.05,
      phase: tier * 0.9 + 1.6,
      depth: 'front',
    },
    {
      x: 0,
      y: tierCenterY - 72,
      rx: 78 + (tier - 1) * 11,
      ry: 44 + (tier - 1) * 4,
      angle: 0,
      phase: tier * 0.7,
      depth: 'front',
    },
  );

  blooms.push(
    { x: -32 - tier * 4, y: tierCenterY - 56, radius: 4.1 + tier * 0.28, phase: 0.4, isDewFruit: tier >= 2 },
    { x: 4, y: tierCenterY - 82, radius: 4.8 + tier * 0.32, phase: 1.8, isDewFruit: tier >= 2 },
    { x: 38 + tier * 4, y: tierCenterY - 52, radius: 4.0 + tier * 0.28, phase: 3.1, isDewFruit: tier >= 2 },
  );

  const result: CanopyBranchGeometry = {
    tier,
    branches,
    subBranches,
    backClusters,
    clusters,
    blooms,
  };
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

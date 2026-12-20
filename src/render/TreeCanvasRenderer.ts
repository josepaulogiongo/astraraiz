import { getAmbientToneForWorldY, soundEngine } from '../audio/SoundEngine';
import {
  formatDecimal,
  getMilestoneProgress,
  getSymphonyStatus,
  type ActiveWorldEvent,
  type FlowSnapshot,
  type GameState,
} from '../core';
import { SKY_BARRIERS, SOIL_BARRIERS } from '../data/barriers';
import { getBiomeById, getRootNodeMeta, MAX_ROOT_NODE } from '../data/biomes';
import { getCanopyTierMeta } from '../data/canopy';
import { getGuardianDefinition } from '../data/guardians';
import { PLANETS } from '../data/planets';
import { t } from '../i18n';
import { BotanicalArtCache, PAINTERLY_TIER_PALETTES } from './BotanicalArtCache';
import { CameraController } from './CameraController';
import { GlowCache, type GlowKey } from './GlowCache';
import type { TreeHitTarget } from './HitTesting';
import { ParticlePool } from './ParticlePool';
import {
  getPlanetVisualTheme,
  type PlanetThemeKey,
  type PlanetVisualTheme,
} from './PlanetThemes';
import {
  evalCubicBezier,
  getBiomeBoundaryY,
  getCanopyGeometry,
  getCanopyTierY,
  getCloudBands,
  getRootGeometry,
  getRootNodeY,
  getSkyBarrierY,
  getSkyStars,
  getWorldBounds,
  GROUND_Y,
  mulberry32,
  type CubicBezierCurve,
  type Point2D,
} from './RootGeometry';

export interface RenderSnapshot {
  game: GameState;
  flow: FlowSnapshot;
}

export interface VisualEvent {
  type:
    | 'burst'
    | 'floatingText'
    | 'shake'
    | 'unlockRoot'
    | 'unlockCanopy'
    | 'barrierBreak'
    | 'symphony'
    | 'guardianActivate'
    | 'eventSpawn'
    | 'eventCatch'
    | 'pollination'
    | 'stellarSeed'
    | 'transcendence';
  worldX?: number;
  worldY?: number;
  glow?: GlowKey;
  count?: number;
  speed?: number;
  text?: string;
  color?: string;
  scale?: number;
  intensity?: number;
  duration?: number;
  rootId?: number;
  canopyTier?: number;
  symphonyTier?: 2 | 3;
}

const CULL_MARGIN_PX = 320;
const BATTERY_SAVER_FRAME_MS = 1000 / 30;
const FONT_UI = '"Plus Jakarta Sans", "Segoe UI", system-ui, -apple-system, sans-serif';

interface SymphonyWave {
  t: number;
  speed: number;
  tier: 2 | 3;
}

interface TapRipple {
  x: number;
  y: number;
  r: number;
  maxR: number;
  color: string;
  alpha: number;
}

interface FallingLeaf {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  rotSpeed: number;
  phase: number;
  size: number;
  color: string;
  age: number;
  life: number;
}

interface Butterfly {
  homeX: number;
  homeY: number;
  phase: number;
  speed: number;
  wingA: string;
  wingB: string;
  scale: number;
}

interface SoilDetail {
  xFrac: number;
  y: number;
  rx: number;
  ry: number;
  rot: number;
  kind: 'pebble' | 'boulder' | 'fleck' | 'crystal' | 'ember';
  tone: number;
}

const SOIL_DETAILS: readonly SoilDetail[] = (() => {
  const rng = mulberry32(42199);
  const items: SoilDetail[] = [];
  for (let i = 0; i < 290; i += 1) {
    const y = 26 + rng() * 4220;
    const biomeIdx = Math.min(6, Math.max(1, Math.floor(y / 680) + 1));
    const kind: SoilDetail['kind'] =
      biomeIdx === 3 && rng() < 0.36
        ? 'crystal'
        : biomeIdx === 4 && rng() < 0.4
          ? 'ember'
          : rng() < 0.14
            ? 'boulder'
            : rng() < 0.56
              ? 'pebble'
              : 'fleck';
    items.push({
      xFrac: rng() * 2 - 1,
      y,
      rx:
        kind === 'boulder'
          ? 12 + rng() * 14
          : kind === 'pebble'
            ? 4 + rng() * 7.5
            : kind === 'crystal'
              ? 3.5 + rng() * 6
              : 2 + rng() * 3.5,
      ry:
        kind === 'boulder'
          ? 7 + rng() * 8
          : kind === 'pebble'
            ? 2.5 + rng() * 4.5
            : kind === 'crystal'
              ? 8 + rng() * 13
              : 1.5 + rng() * 2.5,
      rot: (rng() - 0.5) * 1.4,
      kind,
      tone: rng(),
    });
  }
  return items;
})();

const GRASS_TUFTS: ReadonlyArray<{ x: number; h: number; lean: number; flower: number }> = (() => {
  const rng = mulberry32(88129);
  const list: Array<{ x: number; h: number; lean: number; flower: number }> = [];
  for (let i = 0; i < 104; i += 1) {
    const x = (rng() - 0.5) * 1480;
    if (Math.abs(x) < 38) continue;
    list.push({
      x,
      h: 7 + rng() * 12,
      lean: (rng() - 0.5) * 6.5,
      flower: rng() < 0.22 ? (rng() < 0.5 ? 1 : rng() < 0.8 ? 2 : 3) : 0,
    });
  }
  return list;
})();

const BUTTERFLIES: readonly Butterfly[] = [
  { homeX: -148, homeY: -76, phase: 0.4, speed: 0.65, wingA: '#FCE18A', wingB: '#E29636', scale: 1.0 },
  { homeX: 162, homeY: -124, phase: 2.3, speed: 0.56, wingA: '#F4FAFF', wingB: '#8AC8E8', scale: 0.9 },
  { homeX: 112, homeY: -48, phase: 4.5, speed: 0.78, wingA: '#F7BE7C', wingB: '#D46E3A', scale: 0.85 },
];

const SOARING_BIRDS: ReadonlyArray<{ speed: number; baseY: number; offset: number; scale: number }> = [
  { speed: 15, baseY: -268, offset: 0.15, scale: 1.0 },
  { speed: 13.5, baseY: -286, offset: 0.21, scale: 0.82 },
  { speed: 11, baseY: -328, offset: 0.62, scale: 0.7 },
];

function strokeBezier(ctx: CanvasRenderingContext2D, curve: CubicBezierCurve): void {
  ctx.beginPath();
  ctx.moveTo(curve.p0.x, curve.p0.y);
  ctx.bezierCurveTo(
    curve.cp1.x,
    curve.cp1.y,
    curve.cp2.x,
    curve.cp2.y,
    curve.p3.x,
    curve.p3.y,
  );
  ctx.stroke();
}

/**
 * Adds a smooth, continuous, strictly clockwise-wound tapered ribbon along a cubic Bezier
 * directly onto the current canvas path. Because every ribbon and the trunk share consistent
 * clockwise winding, `ctx.fill('nonzero')` and `ctx.clip('nonzero')` fuse all overlapping
 * branches, buttresses, and roots into ONE seamless organic silhouette with ZERO visible seams!
 */
function addTaperedRibbonSubpath(
  ctx: CanvasRenderingContext2D,
  curve: CubicBezierCurve,
  startHalfW: number,
  endHalfW: number,
  baseFlare = 0,
  steps = 16,
): void {
  const leftX: number[] = new Array(steps + 1);
  const leftY: number[] = new Array(steps + 1);
  const rightX: number[] = new Array(steps + 1);
  const rightY: number[] = new Array(steps + 1);

  const p0 = curve.p0;
  const cp1 = curve.cp1;
  const cp2 = curve.cp2;
  const p3 = curve.p3;

  let lastUx = 1;
  let lastUy = 0;

  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const u = 1 - t;
    const uu = u * u;
    const tt = t * t;

    const x = uu * u * p0.x + 3 * uu * t * cp1.x + 3 * u * tt * cp2.x + tt * t * p3.x;
    const y = uu * u * p0.y + 3 * uu * t * cp1.y + 3 * u * tt * cp2.y + tt * t * p3.y;

    // Exact cubic Bezier derivative for smooth continuous normals
    let dx =
      3 * uu * (cp1.x - p0.x) +
      6 * u * t * (cp2.x - cp1.x) +
      3 * tt * (p3.x - cp2.x);
    let dy =
      3 * uu * (cp1.y - p0.y) +
      6 * u * t * (cp2.y - cp1.y) +
      3 * tt * (p3.y - cp2.y);

    const len = Math.hypot(dx, dy);
    if (len > 1e-4) {
      dx /= len;
      dy /= len;
      lastUx = dx;
      lastUy = dy;
    } else {
      dx = lastUx;
      dy = lastUy;
    }

    // Left normal in screen coordinates (+X right, +Y down): (dy, -dx)
    // Tracing left[0..N] then right[N..0] guarantees strictly clockwise (positive) winding!
    const nx = dy;
    const ny = -dx;

    // Organic concave fillet flare right where the limb merges out of its parent wood
    const flare = baseFlare > 0 ? baseFlare * Math.pow(u, 3.2) : 0;
    const taperCurve = Math.pow(u, 0.85);
    const halfW = Math.max(0.55, endHalfW + (startHalfW - endHalfW) * taperCurve + flare);

    leftX[i] = x + nx * halfW;
    leftY[i] = y + ny * halfW;
    rightX[i] = x - nx * halfW;
    rightY[i] = y - ny * halfW;
  }

  ctx.moveTo(leftX[0]!, leftY[0]!);
  for (let i = 1; i <= steps; i += 1) {
    ctx.lineTo(leftX[i]!, leftY[i]!);
  }
  // Smooth rounded tip cap
  const tipX = p3.x + lastUx * Math.max(0.8, endHalfW * 0.9);
  const tipY = p3.y + lastUy * Math.max(0.8, endHalfW * 0.9);
  ctx.quadraticCurveTo(tipX, tipY, rightX[steps]!, rightY[steps]!);
  for (let i = steps - 1; i >= 0; i -= 1) {
    ctx.lineTo(rightX[i]!, rightY[i]!);
  }
  ctx.closePath();
}

function getDeepestUnlockedRootId(state: GameState): number {
  let deepest = 1;
  for (let i = 1; i <= MAX_ROOT_NODE; i += 1) {
    if (state.run.roots[i]?.unlocked) {
      deepest = i;
    }
  }
  return deepest;
}

function computeTrunkHalfWidth(trunkLevel: number): number {
  return Math.min(34, 17 + Math.log10(Math.max(1, trunkLevel) + 1) * 7.2);
}

function computeSapSpawnInterval(trunkRateLog: number): number {
  const rateFactor = Math.max(0, Math.min(1, (trunkRateLog - 0.3) / 6.5));
  return 0.54 - rateFactor * 0.4;
}

function computeSapOrbSpeed(trunkRateLog: number): number {
  const rateFactor = Math.max(0, Math.min(1, (trunkRateLog - 0.3) / 6.5));
  return 0.22 + rateFactor * 0.32;
}

function groundMoundY(x: number): number {
  const mound = Math.exp(-(x * x) / (156 * 156)) * -15;
  return GROUND_Y + mound + Math.sin(x * 0.016) * 3.8 + Math.cos(x * 0.038) * 1.6;
}

/** Gentle living organic curve of the tree centerline so trunk & taproot feel truly natural */
function treeSpineCenterX(y: number): number {
  if (y <= 0) {
    return Math.sin(y * 0.011) * 3.2;
  }
  return Math.sin(y * 0.015) * 6.5 + Math.cos(y * 0.032) * 2.2 - 2.2;
}

/** Smooth continuous half-width of the trunk & taproot from crown top down to deepest root */
function treeSpineHalfWidth(
  y: number,
  halfW: number,
  topY: number,
  bottomY: number,
): number {
  if (y < GROUND_Y) {
    // Above ground: graceful organic flare into root buttresses near ground, tapering seamlessly into crown top
    const span = Math.max(120, GROUND_Y - topY);
    const hNorm = Math.max(0, Math.min(1, (GROUND_Y - y) / span)); // 0 at ground, 1 at topY
    // Smooth graceful taper all the way to a fine crown apex hidden inside the central foliage
    const crownTaper = Math.pow(Math.max(0, 1 - hNorm), 0.72);
    const baseTaper = halfW * (0.14 + crownTaper * 0.84);
    // Smooth natural root-buttress flare near the soil crest (peaking RIGHT at ground, NOT below!)
    const collarFlare = Math.exp(-(y * y) / (46 * 46)) * (halfW * 0.46);
    return Math.max(2.6, baseTaper + collarFlare);
  }
  // Below ground: smooth natural transition from rootstock into gnarled tapering taproot
  const rootSpan = Math.max(110, bottomY - GROUND_Y);
  const dNorm = Math.max(0, Math.min(1, y / rootSpan));
  const collarFade = Math.exp(-(y * y) / (34 * 34)) * (halfW * 0.42);
  const taprootCore = halfW * (0.9 * Math.pow(1 - dNorm * 0.82, 0.85));
  return Math.max(2.2, taprootCore + collarFade);
}

/** Traces the continuous trunk + taproot spine with strictly clockwise winding */
function addTrunkAndTaprootSubpath(
  ctx: CanvasRenderingContext2D,
  halfW: number,
  topY: number,
  bottomY: number,
): void {
  const stepPx = 12;
  const totalH = Math.max(40, bottomY - topY);
  const count = Math.max(18, Math.ceil(totalH / stepPx));

  const leftPts: Point2D[] = [];
  const rightPts: Point2D[] = [];

  for (let i = 0; i <= count; i += 1) {
    const t = i / count;
    const y = bottomY + (topY - bottomY) * t; // trace bottom -> top on left edge
    const cx = treeSpineCenterX(y);
    const hw = treeSpineHalfWidth(y, halfW, topY, bottomY);
    leftPts.push({ x: cx - hw, y });
    rightPts.push({ x: cx + hw, y });
  }

  // Left edge: bottom -> top
  ctx.moveTo(leftPts[0]!.x, leftPts[0]!.y);
  for (let i = 1; i < leftPts.length; i += 1) {
    ctx.lineTo(leftPts[i]!.x, leftPts[i]!.y);
  }
  // Fine tapered crown apex smoothly hidden inside central foliage
  const topCx = treeSpineCenterX(topY);
  ctx.quadraticCurveTo(topCx, topY - 12, rightPts[rightPts.length - 1]!.x, topY);
  // Right edge: top -> bottom
  for (let i = rightPts.length - 2; i >= 0; i -= 1) {
    ctx.lineTo(rightPts[i]!.x, rightPts[i]!.y);
  }
  // Organic fine tapering taproot tip curving gently into the earth
  const botCx = treeSpineCenterX(bottomY);
  ctx.quadraticCurveTo(botCx + 2, bottomY + 18, leftPts[0]!.x, leftPts[0]!.y);
  ctx.closePath();
}

/**
 * Builds broad, sweeping, natural surface root buttresses that hug the grassy hill contour
 * and gracefully sinuous asymmetrical topsoil feeder roots (zero spiky hanging fangs!).
 */
function buildSurfaceButtresses(halfW: number): Array<{
  curve: CubicBezierCurve;
  startHalfW: number;
  endHalfW: number;
  flare: number;
}> {
  const leftReach = -halfW * 2.95;
  const rightReach = halfW * 3.1;
  const leftMid = -halfW * 1.65;
  const rightMid = halfW * 1.75;

  return [
    // Sweeping outer-left structural buttress hugging the hill slope smoothly into the topsoil
    {
      curve: {
        p0: { x: -halfW * 0.22, y: -32 },
        cp1: { x: -halfW * 0.95, y: -6 },
        cp2: { x: leftMid, y: groundMoundY(leftMid) + 2 },
        p3: { x: leftReach, y: groundMoundY(leftReach) + 15 },
        width: halfW * 0.62,
      },
      startHalfW: halfW * 0.48,
      endHalfW: 1.5,
      flare: halfW * 0.3,
    },
    // Sweeping outer-right structural buttress gliding across the sunlit mound into the earth
    {
      curve: {
        p0: { x: halfW * 0.24, y: -28 },
        cp1: { x: halfW * 1.0, y: -5 },
        cp2: { x: rightMid, y: groundMoundY(rightMid) + 2 },
        p3: { x: rightReach, y: groundMoundY(rightReach) + 17 },
        width: halfW * 0.66,
      },
      startHalfW: halfW * 0.5,
      endHalfW: 1.6,
      flare: halfW * 0.32,
    },
    // Organic S-curved upper-left topsoil root weaving naturally through dark loam
    {
      curve: {
        p0: { x: -halfW * 0.14, y: 12 },
        cp1: { x: -halfW * 1.05, y: 15 },
        cp2: { x: -halfW * 1.85, y: 36 },
        p3: { x: -halfW * 3.05, y: 42 },
        width: halfW * 0.34,
      },
      startHalfW: halfW * 0.24,
      endHalfW: 0.85,
      flare: halfW * 0.16,
    },
    // Organic S-curved upper-right topsoil root staggered lower for authentic natural asymmetry
    {
      curve: {
        p0: { x: halfW * 0.12, y: 24 },
        cp1: { x: halfW * 1.1, y: 26 },
        cp2: { x: halfW * 2.05, y: 48 },
        p3: { x: halfW * 3.25, y: 54 },
        width: halfW * 0.32,
      },
      startHalfW: halfW * 0.23,
      endHalfW: 0.85,
      flare: halfW * 0.15,
    },
  ];
}

export class TreeCanvasRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private camera: CameraController;
  private getSnapshot: () => RenderSnapshot;
  private glowCache = new GlowCache();
  private artCache = new BotanicalArtCache();
  private particles = new ParticlePool();
  private symphonyWaves: SymphonyWave[] = [];
  private tapRipples: TapRipple[] = [];
  private fallingLeaves: FallingLeaf[] = [];
  private soilPattern: CanvasPattern | null = null;
  private cachedBarkGrad: CanvasGradient | null = null;
  private cachedBarkThemeKey: PlanetThemeKey | null = null;
  private cachedSubShadeGrad: CanvasGradient | null = null;
  private isTouchDevice = false;
  private adaptiveQualityLevel: 0 | 1 | 2 = 0; // 0 = full, 1 = lite DPR, 2 = ultra-lite
  private frameCostSumMs = 0;
  private frameCostSamples = 0;
  private goodFrameStreak = 0;
  private hoveredTarget: TreeHitTarget | null = null;

  // Tactile spring "juice" on tap
  private canopyPulseBounce = 0;
  private trunkPulseGlow = 0;

  private rafId: number | null = null;
  private lastFrameMs = 0;
  private lastRenderMs = 0;
  private elapsedSec = 0;
  private sapSpawnTimer = 0;
  private ambientSpawnTimer = 0;
  private leafSpawnTimer = 0;
  private ambientSyncTimer = 0;
  private symphonyWaveTimer = 0;
  private veinCursor = 0;

  private cssWidth = 390;
  private cssHeight = 844;
  private lastDpr = 1;
  private resizeObserver: ResizeObserver | null = null;
  private boundVisibility: () => void;

  constructor(
    canvas: HTMLCanvasElement,
    camera: CameraController,
    getSnapshot: () => RenderSnapshot,
  ) {
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) {
      throw new Error('Could not acquire 2D rendering context');
    }
    this.canvas = canvas;
    this.ctx = ctx;
    this.camera = camera;
    this.getSnapshot = getSnapshot;

    this.isTouchDevice =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: coarse)').matches;

    this.artCache.ensureInitialized();
    const soilTile = this.artCache.getSoilTile();
    if (soilTile) {
      this.soilPattern = this.ctx.createPattern(soilTile, 'repeat');
    }

    this.boundVisibility = () => {
      if (!document.hidden) {
        this.lastFrameMs = performance.now();
        this.lastRenderMs = 0;
      }
    };

    this.updateCanvasSize();
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.updateCanvasSize());
      this.resizeObserver.observe(canvas);
    }
  }

  setHoveredTarget(target: TreeHitTarget | null): void {
    this.hoveredTarget = target;
  }

  private getTargetDpr(batterySaver: boolean): number {
    const raw = window.devicePixelRatio || 1;
    if (batterySaver) {
      return Math.min(raw, 1.0);
    }
    const maxForDevice = this.isTouchDevice ? 1.5 : 2.0;
    const adaptiveCap =
      this.adaptiveQualityLevel === 2 ? 1.0 : this.adaptiveQualityLevel === 1 ? 1.25 : maxForDevice;
    return Math.min(raw, maxForDevice, adaptiveCap);
  }

  private updateCanvasSize(batterySaver?: boolean): void {
    const rect = this.canvas.getBoundingClientRect();
    const width = Math.max(1, Math.round(rect.width));
    const height = Math.max(1, Math.round(rect.height));
    const effectiveBattery = batterySaver ?? this.getSnapshot().game.settings.batterySaver;
    const dpr = this.getTargetDpr(effectiveBattery);

    this.cssWidth = width;
    this.cssHeight = height;
    this.lastDpr = dpr;

    const targetW = Math.round(width * dpr);
    const targetH = Math.round(height * dpr);
    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
    }
  }

  getSize(): { width: number; height: number } {
    return { width: this.cssWidth, height: this.cssHeight };
  }

  private spawnFallingLeaf(x: number, y: number, tier: number, boosted = false): void {
    if (this.fallingLeaves.length >= 24) return;
    const pal = PAINTERLY_TIER_PALETTES[Math.max(0, Math.min(5, tier - 1))]!;
    const colors = [pal.midB, pal.lightA, pal.lightB, pal.rim];
    this.fallingLeaves.push({
      x,
      y,
      vx: (Math.random() - 0.5) * (boosted ? 48 : 16),
      vy: boosted ? 22 + Math.random() * 24 : 15 + Math.random() * 14,
      rot: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 3.0,
      phase: Math.random() * Math.PI * 2,
      size: 5.5 + Math.random() * 3.5,
      color: colors[Math.floor(Math.random() * colors.length)]!,
      age: 0,
      life: 3.6 + Math.random() * 2.2,
    });
  }

  private spawnTapRipple(x: number, y: number, color: string, maxR = 64): void {
    if (this.tapRipples.length >= 10) {
      this.tapRipples.shift();
    }
    this.tapRipples.push({ x, y, r: 10, maxR, color, alpha: 0.82 });
  }

  handleVisualEvent(ev: VisualEvent): void {
    const { game } = this.getSnapshot();
    const { batterySaver, reducedMotion } = game.settings;

    if (ev.type === 'burst' && ev.worldX !== undefined && ev.worldY !== undefined) {
      this.particles.spawnBurst(
        ev.worldX,
        ev.worldY,
        ev.glow ?? 'lumen',
        ev.count ?? 12,
        ev.speed ?? 120,
        batterySaver,
        reducedMotion,
      );
      if (!reducedMotion) {
        const rippleColor =
          ev.glow === 'lumen' || ev.glow === 'leaf'
            ? '#F6D365'
            : ev.glow === 'sap'
              ? '#7ECFA0'
              : '#9BD8F0';
        this.spawnTapRipple(ev.worldX, ev.worldY, rippleColor, 58);

        if (ev.worldY < -110) {
          this.canopyPulseBounce = 1;
          for (let i = 0; i < (batterySaver ? 2 : 4); i += 1) {
            this.spawnFallingLeaf(
              ev.worldX + (Math.random() - 0.5) * 110,
              ev.worldY + (Math.random() - 0.5) * 40,
              game.run.canopyTier,
              true,
            );
          }
        } else if (ev.worldY <= 25) {
          this.trunkPulseGlow = 1;
        }
      }
      return;
    }

    if (ev.type === 'floatingText' && ev.text && ev.worldX !== undefined && ev.worldY !== undefined) {
      this.particles.spawnFloatingText(
        ev.worldX,
        ev.worldY,
        ev.text,
        ev.color ?? '#FFF7D6',
        ev.scale ?? 1,
      );
      return;
    }

    if (ev.type === 'shake') {
      this.camera.triggerShake(ev.intensity ?? 4, ev.duration ?? 0.22, reducedMotion);
      return;
    }

    if (ev.type === 'unlockRoot' && ev.rootId !== undefined) {
      const y = getRootNodeY(ev.rootId);
      const biome = getBiomeById(Math.floor((ev.rootId - 1) / 5) + 1);
      this.particles.spawnBurst(0, y, biome.glowKey, 22, 165, batterySaver, reducedMotion);
      this.spawnTapRipple(0, y, biome.accentSecondary, 82);
      this.camera.triggerShake(4.8, 0.25, reducedMotion);
      return;
    }

    if (ev.type === 'unlockCanopy') {
      const tier = Math.max(1, Math.min(6, ev.canopyTier ?? 2));
      const y = getCanopyTierY(tier);
      const meta = getCanopyTierMeta(tier);
      this.particles.spawnBurst(0, y, meta.glowKey, 26, 185, batterySaver, reducedMotion);
      this.particles.spawnBurst(0, y - 20, 'dew', 14, 140, batterySaver, reducedMotion);
      this.spawnTapRipple(0, y, '#FCE38A', 110);
      this.camera.triggerShake(5.5, 0.3, reducedMotion);
      return;
    }

    if (ev.type === 'barrierBreak' && ev.worldY !== undefined) {
      const glow = ev.glow ?? 'lumen';
      this.particles.spawnBurst(0, ev.worldY, glow, 32, 210, batterySaver, reducedMotion);
      this.particles.spawnBurst(-75, ev.worldY, 'white', 14, 175, batterySaver, reducedMotion);
      this.particles.spawnBurst(75, ev.worldY, 'white', 14, 175, batterySaver, reducedMotion);
      this.spawnTapRipple(0, ev.worldY, '#FCE38A', 130);
      this.camera.triggerShake(6.5, 0.35, reducedMotion);
      return;
    }

    if (ev.type === 'symphony') {
      this.symphonyWaves.push({
        t: 0,
        speed: ev.symphonyTier === 3 ? 0.6 : 0.46,
        tier: ev.symphonyTier ?? 2,
      });
      this.camera.triggerShake(ev.symphonyTier === 3 ? 5.5 : 3.2, 0.28, reducedMotion);
      return;
    }

    if (ev.type === 'guardianActivate' && ev.worldY !== undefined) {
      this.particles.spawnBurst(
        ev.worldX ?? 0,
        ev.worldY,
        ev.glow ?? 'starGold',
        18,
        145,
        batterySaver,
        reducedMotion,
      );
      this.spawnTapRipple(ev.worldX ?? 0, ev.worldY, '#F5C451', 78);
      return;
    }

    if (ev.type === 'pollination' || ev.type === 'stellarSeed' || ev.type === 'transcendence') {
      this.symphonyWaves.push({ t: 0, speed: 0.42, tier: 3 });
      const glowA: GlowKey =
        ev.type === 'stellarSeed' ? 'cosmic' : ev.type === 'transcendence' ? 'violet' : 'lumen';
      const glowB: GlowKey =
        ev.type === 'stellarSeed' ? 'cyan' : ev.type === 'transcendence' ? 'white' : 'starGold';
      for (let i = 0; i < 4; i += 1) {
        const y = 80 - i * 160;
        this.particles.spawnBurst(
          (i % 2 === 0 ? -1 : 1) * 40,
          y,
          i % 2 === 0 ? glowA : glowB,
          24,
          180,
          batterySaver,
          reducedMotion,
        );
      }
      this.camera.triggerShake(6, 0.42, reducedMotion);
      return;
    }

    if ((ev.type === 'eventSpawn' || ev.type === 'eventCatch') && ev.worldY !== undefined) {
      this.particles.spawnBurst(
        ev.worldX ?? 0,
        ev.worldY,
        ev.glow ?? 'starGold',
        ev.type === 'eventCatch' ? 24 : 12,
        ev.type === 'eventCatch' ? 180 : 100,
        batterySaver,
        reducedMotion,
      );
      if (ev.type === 'eventCatch') {
        this.spawnTapRipple(ev.worldX ?? 0, ev.worldY, '#F5C451', 72);
        this.camera.triggerShake(3.8, 0.2, reducedMotion);
      }
    }
  }

  start(): void {
    if (this.rafId !== null) {
      return;
    }
    this.lastFrameMs = performance.now();
    this.lastRenderMs = 0;
    document.addEventListener('visibilitychange', this.boundVisibility);

    this.seedInitialParticles();

    const loop = (nowMs: number) => {
      this.rafId = requestAnimationFrame(loop);
      if (document.hidden) {
        this.lastFrameMs = nowMs;
        return;
      }

      const { game } = this.getSnapshot();
      if (
        game.settings.batterySaver &&
        this.lastRenderMs > 0 &&
        nowMs - this.lastRenderMs < BATTERY_SAVER_FRAME_MS
      ) {
        return;
      }

      const rawDt = (nowMs - this.lastFrameMs) / 1000;
      const dtSec = Math.max(0.001, Math.min(0.05, rawDt));
      this.lastFrameMs = nowMs;
      this.lastRenderMs = nowMs;

      const t0 = performance.now();
      this.update(dtSec);
      this.render();
      const renderMs = performance.now() - t0;

      // Adaptive quality: keep mobile butter-smooth by stepping DPR down if frames exceed budget.
      if (!game.settings.batterySaver) {
        this.frameCostSumMs += renderMs;
        this.frameCostSamples += 1;
        if (this.frameCostSamples >= 45) {
          const avgMs = this.frameCostSumMs / this.frameCostSamples;
          this.frameCostSumMs = 0;
          this.frameCostSamples = 0;
          if (avgMs > 18 && this.adaptiveQualityLevel < 2) {
            this.adaptiveQualityLevel = (this.adaptiveQualityLevel + 1) as 1 | 2;
            this.goodFrameStreak = 0;
            this.updateCanvasSize(false);
          } else if (avgMs < 8) {
            this.goodFrameStreak += 1;
            if (this.goodFrameStreak >= 4 && this.adaptiveQualityLevel > 0) {
              this.adaptiveQualityLevel = (this.adaptiveQualityLevel - 1) as 0 | 1;
              this.goodFrameStreak = 0;
              this.updateCanvasSize(false);
            }
          } else {
            this.goodFrameStreak = 0;
          }
        }
      }
    };

    this.rafId = requestAnimationFrame(loop);
  }

  stop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    document.removeEventListener('visibilitychange', this.boundVisibility);
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
  }

  private seedInitialParticles(): void {
    const { game } = this.getSnapshot();
    const battery = game.settings.batterySaver;
    const deepest = getDeepestUnlockedRootId(game);
    const bottomY = getRootNodeY(deepest);
    const topY = getCanopyTierY(game.run.canopyTier) + 35;
    const halfW = computeTrunkHalfWidth(game.run.trunkLevel);

    for (let i = 0; i < 4; i += 1) {
      this.particles.spawnSapOrb(i % 3, 3, bottomY, topY, halfW, 0.24, 'sap', 7.5, battery);
      const p = this.particles.particles[this.particles.getActiveCount() - 1];
      if (p) {
        p.t = i * 0.24;
      }
    }

    for (let i = 0; i < 8; i += 1) {
      const isSky = i % 2 === 0;
      this.particles.spawnAmbient(
        isSky ? 'firefly' : 'spore',
        (Math.random() - 0.5) * 340,
        isSky ? -60 - Math.random() * 220 : 60 + Math.random() * 240,
        isSky ? 'cloudGold' : 'emerald',
        isSky ? 3.8 : 3.4,
        4.8 + Math.random() * 3,
        battery,
      );
    }
  }

  private update(dtSec: number): void {
    const { game, flow } = this.getSnapshot();
    const { batterySaver, reducedMotion } = game.settings;
    const deepest = getDeepestUnlockedRootId(game);
    const bounds = getWorldBounds(deepest, game.run.canopyTier);
    this.camera.setBounds(bounds.minY, bounds.maxY);
    this.camera.step(dtSec);

    this.elapsedSec += dtSec;

    // Decay tactile spring impulses
    this.canopyPulseBounce = Math.max(0, this.canopyPulseBounce - dtSec * 3.2);
    this.trunkPulseGlow = Math.max(0, this.trunkPulseGlow - dtSec * 2.8);

    // Update tap ripples
    for (let i = this.tapRipples.length - 1; i >= 0; i -= 1) {
      const rp = this.tapRipples[i]!;
      rp.r += (rp.maxR - rp.r) * Math.min(1, dtSec * 8.5) + dtSec * 28;
      rp.alpha -= dtSec * 1.9;
      if (rp.alpha <= 0 || rp.r >= rp.maxR) {
        this.tapRipples.splice(i, 1);
      }
    }

    // Gentle ambient falling leaves from canopy
    if (!reducedMotion) {
      this.leafSpawnTimer += dtSec;
      const leafInterval = batterySaver ? 4.2 : 2.1;
      if (this.leafSpawnTimer >= leafInterval) {
        this.leafSpawnTimer = 0;
        const topTierY = getCanopyTierY(game.run.canopyTier);
        this.spawnFallingLeaf(
          (Math.random() - 0.5) * 210,
          topTierY - 25 + (Math.random() - 0.5) * 50,
          game.run.canopyTier,
          false,
        );
      }

      for (let i = this.fallingLeaves.length - 1; i >= 0; i -= 1) {
        const lf = this.fallingLeaves[i]!;
        lf.age += dtSec;
        if (lf.age >= lf.life || lf.y > GROUND_Y + 6) {
          this.fallingLeaves.splice(i, 1);
          continue;
        }
        const flutter = Math.sin(lf.age * 2.8 + lf.phase) * 24;
        lf.x += (lf.vx + flutter) * dtSec;
        lf.vx *= Math.exp(-1.5 * dtSec);
        lf.y += lf.vy * dtSec;
        lf.rot += lf.rotSpeed * dtSec;
      }
    }

    this.ambientSyncTimer += dtSec;
    if (this.ambientSyncTimer >= 0.25) {
      this.ambientSyncTimer = 0;
      soundEngine.syncAmbient(
        game.settings.ambientVolume,
        game.settings.muted,
        getAmbientToneForWorldY(this.camera.y),
      );
    }

    const nowMs = Date.now();
    const symphony = getSymphonyStatus(game, nowMs);
    if (symphony.tier >= 2 && !reducedMotion) {
      const activeTier: 2 | 3 = symphony.tier === 3 ? 3 : 2;
      this.symphonyWaveTimer += dtSec;
      const interval = activeTier === 3 ? 1.25 : 1.9;
      if (this.symphonyWaveTimer >= interval) {
        this.symphonyWaveTimer = 0;
        this.symphonyWaves.push({
          t: 0,
          speed: activeTier === 3 ? 0.52 : 0.4,
          tier: activeTier,
        });
      }
    }
    for (let i = this.symphonyWaves.length - 1; i >= 0; i -= 1) {
      const wave = this.symphonyWaves[i]!;
      wave.t += wave.speed * dtSec;
      if (wave.t >= 1.08) {
        this.symphonyWaves.splice(i, 1);
      }
    }

    const trunkLogRaw = flow.trunkRate.gt(0) ? flow.trunkRate.log10().toNumber() : 0;
    const trunkRateLog = Number.isFinite(trunkLogRaw) ? Math.max(0, trunkLogRaw) : 0;
    const orbInterval = computeSapSpawnInterval(trunkRateLog) * (batterySaver ? 1.55 : 1);
    const orbSpeed = computeSapOrbSpeed(trunkRateLog);
    const veinCount = Math.min(
      5,
      Math.max(3, 2 + Math.floor(game.run.trunkLevel / 12) + Math.min(2, game.run.canopyTier)),
    );
    const trunkHalfW = computeTrunkHalfWidth(game.run.trunkLevel);
    const bottomY = getRootNodeY(deepest);
    const topY = getCanopyTierY(game.run.canopyTier) + 32;

    this.sapSpawnTimer += dtSec;
    if (this.sapSpawnTimer >= orbInterval) {
      this.sapSpawnTimer = 0;
      const glow: GlowKey =
        symphony.tier >= 2
          ? 'starGold'
          : flow.isHarmonicResonance
            ? 'lumen'
            : flow.bottleneck === 'trunk'
              ? 'amber'
              : flow.bottleneck === 'canopy'
                ? 'dew'
                : 'sap';
      const orbRadius =
        symphony.tier >= 2
          ? 9.2
          : flow.isHarmonicResonance
            ? 8.2
            : 6.2 + Math.min(2.6, trunkRateLog * 0.36);
      this.particles.spawnSapOrb(
        this.veinCursor % veinCount,
        veinCount,
        bottomY,
        topY,
        trunkHalfW * 0.8,
        orbSpeed * (symphony.tier >= 2 ? 1.35 : 1),
        glow,
        orbRadius,
        batterySaver,
      );
      this.veinCursor += 1;
    }

    this.ambientSpawnTimer += dtSec;
    const ambientInterval = batterySaver ? 0.65 : 0.32;
    if (this.ambientSpawnTimer >= ambientInterval) {
      this.ambientSpawnTimer = 0;
      const viewTop = this.camera.screenToWorldY(0, this.cssHeight);
      const viewBottom = this.camera.screenToWorldY(this.cssHeight, this.cssHeight);
      const spawnY = viewTop + Math.random() * (viewBottom - viewTop);
      const spawnX = (Math.random() - 0.5) * Math.max(340, this.cssWidth * 0.9);

      if (spawnY < GROUND_Y - 16) {
        const tierGlow: GlowKey =
          spawnY < -1600
            ? 'cosmic'
            : spawnY < -1200
              ? 'starGold'
              : spawnY < -900
                ? 'dew'
                : spawnY < -620
                  ? 'aurora'
                  : 'cloudGold';
        this.particles.spawnAmbient(
          'firefly',
          spawnX,
          spawnY,
          tierGlow,
          3.4,
          4.8 + Math.random() * 2.5,
          batterySaver,
        );
      } else if (spawnY > GROUND_Y + 30) {
        const biomeIdx = Math.min(
          6,
          Math.max(1, Math.floor((spawnY - GROUND_Y) / (135 * 5)) + 1),
        );
        const biome = getBiomeById(biomeIdx);
        this.particles.spawnAmbient(
          'spore',
          spawnX,
          spawnY,
          biome.glowKey,
          3.4,
          4.8 + Math.random() * 2.8,
          batterySaver,
        );
      }
    }

    this.particles.update(dtSec, { reducedMotion, batterySaver });
  }

  private render(): void {
    const ctx = this.ctx;
    const width = this.cssWidth;
    const height = this.cssHeight;
    const { game, flow } = this.getSnapshot();
    const targetDpr = this.getTargetDpr(game.settings.batterySaver);
    if (targetDpr !== this.lastDpr) {
      this.updateCanvasSize(game.settings.batterySaver);
    }
    const animSec = game.settings.reducedMotion ? 0 : this.elapsedSec;
    const nowMs = Date.now();
    const symphony = getSymphonyStatus(game, nowMs);
    const theme = getPlanetVisualTheme(game);

    ctx.setTransform(targetDpr, 0, 0, targetDpr, 0, 0);

    const viewTop = this.camera.screenToWorldY(-CULL_MARGIN_PX, height);
    const viewBottom = this.camera.screenToWorldY(height + CULL_MARGIN_PX, height);
    const centerX = width * 0.5 + this.camera.getShakeOffset().x;
    const camOffsetY =
      height * 0.5 +
      this.camera.viewportOffsetY +
      this.camera.getShakeOffset().y -
      this.camera.y;

    // 1. Continuous Planet-Specific Sky + Celestial Body + Parallax Terrain + Stratified Soil
    this.drawBackground(
      ctx,
      width,
      height,
      viewTop,
      viewBottom,
      centerX,
      camOffsetY,
      game,
      theme,
      animSec,
    );

    ctx.save();
    ctx.translate(centerX, camOffsetY);

    // 2. Soil Barriers
    this.drawSoilBarriers(ctx, width, game, viewTop, viewBottom, animSec);

    // 3. Planet Horizon Surface & Flora (behind trunk & buttresses)
    if (viewTop <= GROUND_Y + 95 && viewBottom >= GROUND_Y - 95) {
      this.drawGroundLine(ctx, width, flow, theme, animSec);
    }

    const deepest = getDeepestUnlockedRootId(game);
    const trunkBottomY = getRootNodeY(deepest) + 36;
    const trunkTopY = getCanopyTierY(game.run.canopyTier) - 10;
    const trunkHalfW = computeTrunkHalfWidth(game.run.trunkLevel);

    // 4. Subtle Dormant Hints for Next Locked Root (behind wood)
    this.drawNextLockedRootHint(ctx, game, viewTop, viewBottom);

    // 5. Back-Layer Deep Interior Canopy Foliage (BEHIND boughs for true 3D lush crown volume!)
    this.drawCanopyBackFoliage(ctx, game, theme, viewTop, viewBottom, animSec);

    // 6. UNIFIED SEAMLESS LIVING WOOD SKELETON
    this.drawUnifiedTreeWood(
      ctx,
      game,
      flow,
      theme,
      symphony.tier,
      trunkBottomY,
      trunkTopY,
      trunkHalfW,
      viewTop,
      viewBottom,
      animSec,
    );

    // 7. Luminous Root Sap Filaments & Delicate Mycorrhizal Tips
    this.drawRootLuminescence(ctx, game, viewTop, viewBottom, animSec);

    // 8. Planet-Themed Turf Collar, Ferns, Crystals, Magma or Astral Flora wrapping the Root Buttresses
    if (viewTop <= GROUND_Y + 75 && viewBottom >= GROUND_Y - 75) {
      this.drawTrunkCollarFlora(ctx, trunkHalfW, theme, animSec);
    }

    // 9. Front Painterly Canopy Foliage Domes, Blossoms & Clean Sky Barriers
    this.drawCanopyFrontAndSkyBarriers(
      ctx,
      width,
      height,
      camOffsetY,
      game,
      flow,
      theme,
      viewTop,
      viewBottom,
      animSec,
    );

    // 9b. Dormant / Awakening Stellar Core above Canopy Tier 6
    if (viewTop <= -1940 && viewBottom >= -2340) {
      this.drawStellarCore(ctx, game, animSec);
    }

    // 10. Living Planet Wildlife (Butterflies / Prism Wisps / Embers / Gravity Motes / Stardust), Leaves & Orbs
    this.drawFallingLeaves(ctx);
    if (!game.settings.reducedMotion && viewTop < 24 && viewBottom > -280) {
      this.drawPlanetWildlife(ctx, theme, animSec);
    }
    this.drawSymphonyWaves(ctx, trunkBottomY, trunkTopY, trunkHalfW);
    this.drawParticles(ctx, viewTop, viewBottom);
    this.drawTapRipples(ctx);

    // 11. Subtle, Minimal Diegetic Indicators (tree art shines completely unobstructed!)
    this.drawSubtleWorldIndicators(ctx, game, flow, symphony.tier, viewTop, viewBottom, animSec);

    // 11b. Gentle first-time tap cue on the canvas (fades away after 2 clicks)
    if (game.stats.totalManualPulses < 2 && viewTop < 40 && viewBottom > -220) {
      this.drawFirstTapCue(ctx, animSec);
    }

    // 12. Rare Active World Event
    if (game.run.activeEvent) {
      this.drawActiveWorldEvent(ctx, game.run.activeEvent, nowMs, animSec);
    }

    // 13. Floating tap/upgrade feedback texts
    this.drawFloatingTexts(ctx);

    ctx.restore();

    // 14. Subtle planetary atmosphere glaze (non-Gaia worlds)
    this.drawPlanetAtmosphereTint(ctx, width, height, theme);

    // 15. Clean Delicate Left-Edge Altitude / Depth Scale Ruler
    this.drawDepthRuler(ctx, height, camOffsetY, width, theme);
  }

  private drawFirstTapCue(ctx: CanvasRenderingContext2D, animSec: number): void {
    const pulse = 0.5 + 0.5 * Math.sin(animSec * 3.0);
    ctx.save();
    ctx.strokeStyle = `rgba(255, 246, 206, ${(0.28 + pulse * 0.36).toFixed(2)})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, -145, 16 + pulse * 9, 0, Math.PI * 2);
    ctx.stroke();

    const y = -76;
    const x = this.cssWidth >= 560 ? -156 : 0;
    this.drawWorldPlaque(
      ctx,
      x,
      y,
      'Toque na árvore para acelerar',
      '#FFF8DE',
      'rgba(28, 42, 32, 0.80)',
      'rgba(232, 190, 84, 0.72)',
    );
    ctx.restore();
  }

  private drawPlanetAtmosphereTint(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    theme: PlanetVisualTheme,
  ): void {
    if (theme.atmosphereAlpha <= 0.005) {
      return;
    }
    ctx.save();
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, theme.atmosphereTop);
    grad.addColorStop(1, theme.atmosphereBottom);
    ctx.fillStyle = grad;
    ctx.globalAlpha = theme.atmosphereAlpha;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  private drawDepthRuler(
    ctx: CanvasRenderingContext2D,
    height: number,
    camOffsetY: number,
    width: number,
    theme: PlanetVisualTheme,
  ): void {
    if (width < 540) {
      return;
    }
    const markers: Array<{ y: number; label: string }> = [
      { y: -1920, label: 'Coroa Estelar' },
      { y: -1540, label: '+5.000 km' },
      { y: -1180, label: '+400 km' },
      { y: -840, label: '+30 km' },
      { y: -510, label: '+500 m' },
      { y: -225, label: '+50 m' },
      { y: 0, label: '0 m · Solo' },
      { y: getRootNodeY(1), label: '-4 m' },
      { y: getRootNodeY(3), label: '-25 m' },
      { y: getRootNodeY(5), label: '-75 m' },
      { y: getRootNodeY(10), label: '-620 m' },
      { y: getRootNodeY(15), label: '-2,4 km' },
      { y: getRootNodeY(20), label: '-6 km' },
      { y: getRootNodeY(25), label: '-10 km' },
      { y: getRootNodeY(30), label: '-12 km' },
    ];

    ctx.save();
    ctx.font = `600 10px ${FONT_UI}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';

    for (const m of markers) {
      const sy = m.y + camOffsetY;
      if (sy < 72 || sy > height - 118) {
        continue;
      }
      const isDaySky = !theme.isDarkDaySky && m.y < 0 && m.y > -620;
      ctx.strokeStyle = isDaySky ? 'rgba(30, 48, 56, 0.30)' : 'rgba(244, 238, 226, 0.28)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(10, sy);
      ctx.lineTo(18, sy);
      ctx.stroke();

      if (m.y === 0) {
        const tw = ctx.measureText(m.label).width;
        ctx.fillStyle = 'rgba(28, 22, 17, 0.68)';
        ctx.beginPath();
        ctx.roundRect(22, sy - 8, tw + 10, 16, 5);
        ctx.fill();
        ctx.fillStyle = '#F7F1E3';
        ctx.fillText(m.label, 27, sy + 0.5);
      } else {
        ctx.lineWidth = 2.4;
        ctx.strokeStyle = isDaySky ? 'rgba(235, 244, 248, 0.7)' : 'rgba(18, 14, 10, 0.68)';
        ctx.strokeText(m.label, 24, sy);
        ctx.fillStyle = isDaySky ? 'rgba(28, 44, 52, 0.78)' : 'rgba(244, 238, 226, 0.68)';
        ctx.fillText(m.label, 24, sy);
      }
    }
    ctx.restore();
  }

  private drawPlanetCelestialBody(
    ctx: CanvasRenderingContext2D,
    centerX: number,
    width: number,
    camShift: number,
    theme: PlanetVisualTheme,
    animSec: number,
  ): void {
    const sunX = centerX + Math.min(width * 0.28, 255);
    const sunY = -252 + camShift * 0.14;
    ctx.save();

    if (theme.celestialStyle === 'sun') {
      const sunHalo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 225);
      sunHalo.addColorStop(0, 'rgba(255, 252, 232, 0.94)');
      sunHalo.addColorStop(0.18, 'rgba(255, 241, 194, 0.44)');
      sunHalo.addColorStop(0.55, 'rgba(255, 230, 166, 0.10)');
      sunHalo.addColorStop(1, 'rgba(255, 230, 166, 0)');
      ctx.fillStyle = sunHalo;
      ctx.beginPath();
      ctx.arc(sunX, sunY, 225, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(255, 253, 242, 0.96)';
      ctx.beginPath();
      ctx.arc(sunX, sunY, 22, 0, Math.PI * 2);
      ctx.fill();

      const beamAlpha = 0.068 + Math.sin(animSec * 0.42) * 0.012;
      const beamGrad = ctx.createLinearGradient(0, -540, 0, GROUND_Y + 4);
      beamGrad.addColorStop(0.0, 'rgba(255, 247, 218, 0)');
      beamGrad.addColorStop(0.32, `rgba(255, 247, 218, ${(beamAlpha * 0.78).toFixed(3)})`);
      beamGrad.addColorStop(0.68, `rgba(255, 247, 218, ${beamAlpha.toFixed(3)})`);
      beamGrad.addColorStop(1.0, `rgba(255, 247, 218, ${(beamAlpha * 0.32).toFixed(3)})`);
      ctx.fillStyle = beamGrad;
      for (let i = 0; i < 4; i += 1) {
        const bx = sunX - 10 - i * 115;
        const beamW = 38 + (i % 2) * 28;
        ctx.beginPath();
        ctx.moveTo(bx, -540);
        ctx.lineTo(bx + beamW, -540);
        ctx.lineTo(bx - 140, GROUND_Y + 4);
        ctx.lineTo(bx - 140 - beamW * 1.4, GROUND_Y + 4);
        ctx.closePath();
        ctx.fill();
      }
    } else if (theme.celestialStyle === 'twin_moons') {
      // Cristália: Twin Crystalline Moons + Prismatic Glacial Rays
      const halo = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 210);
      halo.addColorStop(0, 'rgba(220, 252, 255, 0.86)');
      halo.addColorStop(0.25, 'rgba(116, 222, 238, 0.36)');
      halo.addColorStop(1, 'rgba(116, 222, 238, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(sunX, sunY, 210, 0, Math.PI * 2);
      ctx.fill();

      // Primary ice moon with delicate crystalline ring
      ctx.strokeStyle = 'rgba(204, 248, 255, 0.62)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(sunX, sunY, 52, 14, -0.28, 0, Math.PI * 2);
      ctx.stroke();

      const moonGrad = ctx.createRadialGradient(sunX - 7, sunY - 7, 3, sunX, sunY, 28);
      moonGrad.addColorStop(0, '#F5FEFF');
      moonGrad.addColorStop(0.6, '#9CE5F2');
      moonGrad.addColorStop(1, '#3B8FA8');
      ctx.fillStyle = moonGrad;
      ctx.beginPath();
      ctx.arc(sunX, sunY, 26, 0, Math.PI * 2);
      ctx.fill();

      // Companion crystal moon on the opposite flank
      const m2x = centerX - Math.min(width * 0.25, 220);
      const m2y = -210 + camShift * 0.16;
      ctx.fillStyle = 'rgba(218, 250, 255, 0.85)';
      ctx.beginPath();
      ctx.arc(m2x, m2y, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(140, 234, 248, 0.5)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(m2x, m2y, 19, 0, Math.PI * 2);
      ctx.stroke();

      // Prismatic cyan shafts
      const rayGrad = ctx.createLinearGradient(0, -520, 0, GROUND_Y);
      rayGrad.addColorStop(0, 'rgba(180, 248, 255, 0)');
      rayGrad.addColorStop(0.55, 'rgba(180, 248, 255, 0.085)');
      rayGrad.addColorStop(1, 'rgba(180, 248, 255, 0.02)');
      ctx.fillStyle = rayGrad;
      for (let i = 0; i < 3; i += 1) {
        const bx = sunX - 24 - i * 135;
        ctx.beginPath();
        ctx.moveTo(bx, -520);
        ctx.lineTo(bx + 44, -520);
        ctx.lineTo(bx - 105, GROUND_Y);
        ctx.lineTo(bx - 165, GROUND_Y);
        ctx.closePath();
        ctx.fill();
      }
    } else if (theme.celestialStyle === 'binary_crimson') {
      // Ignis-IV: Massive Blazing Binary Crimson-Gold Solar Forge
      const pulse = 1 + Math.sin(animSec * 1.4) * 0.04;
      const halo = ctx.createRadialGradient(sunX - 18, sunY + 12, 16, sunX - 18, sunY + 12, 260 * pulse);
      halo.addColorStop(0, 'rgba(255, 238, 178, 0.92)');
      halo.addColorStop(0.24, 'rgba(246, 136, 48, 0.48)');
      halo.addColorStop(0.58, 'rgba(196, 54, 24, 0.16)');
      halo.addColorStop(1, 'rgba(196, 54, 24, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(sunX - 18, sunY + 12, 260 * pulse, 0, Math.PI * 2);
      ctx.fill();

      // Giant crimson primary star
      const s1Grad = ctx.createRadialGradient(sunX - 24, sunY + 6, 4, sunX - 18, sunY + 14, 42);
      s1Grad.addColorStop(0, '#FFF8D6');
      s1Grad.addColorStop(0.55, '#F59A38');
      s1Grad.addColorStop(1, '#C43A18');
      ctx.fillStyle = s1Grad;
      ctx.beginPath();
      ctx.arc(sunX - 18, sunY + 14, 42, 0, Math.PI * 2);
      ctx.fill();

      // Orbiting white-gold companion star
      const s2x = sunX + 34;
      const s2y = sunY - 22;
      ctx.fillStyle = '#FFFCE0';
      ctx.beginPath();
      ctx.arc(s2x, s2y, 14, 0, Math.PI * 2);
      ctx.fill();

      // Solar flare ring
      ctx.strokeStyle = 'rgba(255, 206, 108, 0.42)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(sunX - 18, sunY + 14, 52 * pulse, 0, Math.PI * 2);
      ctx.stroke();
    } else if (theme.celestialStyle === 'ringed_giant') {
      // Vespera: Massive Tilted Ringed Gas Giant looming across the twilight sky
      const gx = centerX + Math.min(width * 0.22, 205);
      const gy = -228 + camShift * 0.13;
      const halo = ctx.createRadialGradient(gx, gy, 24, gx, gy, 195);
      halo.addColorStop(0, 'rgba(210, 174, 255, 0.42)');
      halo.addColorStop(0.55, 'rgba(132, 86, 212, 0.16)');
      halo.addColorStop(1, 'rgba(132, 86, 212, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(gx, gy, 195, 0, Math.PI * 2);
      ctx.fill();

      // Back arc of planetary rings
      ctx.strokeStyle = 'rgba(232, 206, 255, 0.55)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.ellipse(gx, gy, 112, 26, -0.32, Math.PI, Math.PI * 2);
      ctx.stroke();

      // Giant gas planet sphere with atmospheric bands
      const gGrad = ctx.createLinearGradient(gx - 56, gy - 56, gx + 56, gy + 56);
      gGrad.addColorStop(0, '#E2C8FF');
      gGrad.addColorStop(0.35, '#9F74DB');
      gGrad.addColorStop(0.7, '#583799');
      gGrad.addColorStop(1, '#291652');
      ctx.fillStyle = gGrad;
      ctx.beginPath();
      ctx.arc(gx, gy, 58, 0, Math.PI * 2);
      ctx.fill();

      // Front arc of planetary rings (passes over the sphere!)
      ctx.strokeStyle = 'rgba(246, 228, 255, 0.78)';
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.ellipse(gx, gy, 112, 26, -0.32, 0, Math.PI);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(182, 138, 242, 0.42)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(gx, gy, 128, 30, -0.32, 0, Math.PI);
      ctx.stroke();
    } else {
      // Nebulosa Éter: Living Phase-Reactive Cosmic Nebula & Celestial Vortex
      const nx = centerX;
      const ny = -246 + camShift * 0.12;
      const pulse = 1 + Math.sin(animSec * 1.2) * 0.06;
      const isLunar = theme.celestialStyle === 'nebula_lunar';
      const isSolar = theme.celestialStyle === 'nebula_solar';

      // Broad swirling nebula clouds spanning the sky
      const nebA = ctx.createRadialGradient(nx - 90, ny - 20, 12, nx - 90, ny - 20, 260 * pulse);
      nebA.addColorStop(
        0,
        isLunar
          ? 'rgba(128, 224, 248, 0.34)'
          : isSolar
            ? 'rgba(255, 186, 86, 0.36)'
            : 'rgba(228, 110, 186, 0.36)',
      );
      nebA.addColorStop(1, 'rgba(20, 10, 38, 0)');
      ctx.fillStyle = nebA;
      ctx.fillRect(0, ny - 300, width, 540);

      const nebB = ctx.createRadialGradient(nx + 110, ny + 18, 10, nx + 110, ny + 18, 230);
      nebB.addColorStop(
        0,
        isLunar
          ? 'rgba(176, 198, 255, 0.28)'
          : isSolar
            ? 'rgba(232, 92, 68, 0.28)'
            : 'rgba(248, 196, 102, 0.30)',
      );
      nebB.addColorStop(1, 'rgba(20, 10, 38, 0)');
      ctx.fillStyle = nebB;
      ctx.fillRect(0, ny - 260, width, 500);

      // Phase celestial emblem in upper right sky
      const ex = sunX;
      const ey = sunY;
      ctx.strokeStyle = isLunar
        ? 'rgba(192, 242, 255, 0.72)'
        : isSolar
          ? 'rgba(255, 228, 138, 0.78)'
          : 'rgba(246, 182, 230, 0.75)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ex, ey, 34 * pulse, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = isLunar ? '#DFF9FF' : isSolar ? '#FFF2BE' : '#FBD6F2';
      ctx.beginPath();
      ctx.arc(ex, ey, 20, 0, Math.PI * 2);
      ctx.fill();
      if (isLunar) {
        // Carve crisp silver lunar crescent
        ctx.fillStyle = theme.skyStops[5];
        ctx.beginPath();
        ctx.arc(ex + 8, ey - 4, 17, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  private drawBackground(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    viewTop: number,
    viewBottom: number,
    centerX: number,
    camOffsetY: number,
    game: GameState,
    theme: PlanetVisualTheme,
    animSec: number,
  ): void {
    ctx.fillStyle = theme.skyStops[0];
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.translate(0, camOffsetY);

    // 1. CONTINUOUS PLANET ATMOSPHERIC SKY GRADIENT (-2500 .. GROUND_Y + 20)
    if (viewTop < GROUND_Y + 24) {
      const skyTopY = -2500;
      const skyBottomY = GROUND_Y + 18;
      const skyGrad = ctx.createLinearGradient(0, skyTopY, 0, skyBottomY);
      skyGrad.addColorStop(0.0, theme.skyStops[0]);
      skyGrad.addColorStop(0.24, theme.skyStops[1]);
      skyGrad.addColorStop(0.42, theme.skyStops[2]);
      skyGrad.addColorStop(0.58, theme.skyStops[3]);
      skyGrad.addColorStop(0.73, theme.skyStops[4]);
      skyGrad.addColorStop(0.86, theme.skyStops[5]);
      skyGrad.addColorStop(0.95, theme.skyStops[6]);
      skyGrad.addColorStop(1.0, theme.skyStops[7]);
      ctx.fillStyle = skyGrad;
      const drawTop = Math.max(skyTopY, viewTop - 40);
      const drawBottom = Math.min(skyBottomY, viewBottom + 40);
      if (drawBottom > drawTop) {
        ctx.fillRect(0, drawTop, width, drawBottom - drawTop);
      }
    }

    const camShift = Math.max(-320, Math.min(240, this.camera.y + 55));

    // Planet-Specific Celestial Body (Sun / Twin Moons / Binary Crimson Sun / Ringed Giant / Cosmic Nebula)
    if (viewTop < GROUND_Y && viewBottom > -620) {
      this.drawPlanetCelestialBody(ctx, centerX, width, camShift, theme, animSec);
    }

    // Subtle twilight stars visible at lower altitudes on dark-sky planets (Vespera / Ignis / Éter)
    if (theme.isDarkDaySky && viewTop < -120 && viewBottom > -720) {
      ctx.save();
      const stars = getSkyStars();
      for (let i = 0; i < 36; i += 1) {
        const star = stars[i]!;
        const sx = (star.x * 0.5 + 0.5) * width;
        const sy = -150 - ((i * 59) % 440);
        if (sy < viewTop || sy > viewBottom) continue;
        const twinkle = 0.45 + Math.sin(animSec * 1.9 + star.phase) * 0.35;
        ctx.fillStyle = `rgba(255, 246, 232, ${(twinkle * 0.55).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, 1.1 + (i % 2) * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Soaring distant birds on Gaia only (other worlds have their own alien sky life)
    if (
      theme.planetId === 'gaia' &&
      !game.settings.reducedMotion &&
      viewTop < -120 &&
      viewBottom > -420
    ) {
      ctx.save();
      ctx.strokeStyle = 'rgba(42, 66, 78, 0.48)';
      ctx.lineWidth = 1.4;
      ctx.lineCap = 'round';
      for (const b of SOARING_BIRDS) {
        const bx = ((animSec * b.speed + b.offset * width) % (width + 80)) - 40;
        const by = b.baseY + Math.sin(animSec * 1.4 + b.offset * 10) * 6 + camShift * 0.18;
        const flap = Math.sin(animSec * 5.2 + b.offset * 18) * 3.0 * b.scale;
        const span = 6.5 * b.scale;
        ctx.beginPath();
        ctx.moveTo(bx - span, by - flap);
        ctx.quadraticCurveTo(bx - span * 0.4, by - 2.2 * b.scale, bx, by);
        ctx.quadraticCurveTo(bx + span * 0.4, by - 2.2 * b.scale, bx + span, by - flap);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Smooth Painterly Multi-Layer Parallax Mountain Ridges (styled uniquely per planet!)
    if (viewTop < GROUND_Y + 24 && viewBottom > -350) {
      // Plane 1: Far horizon ridges (0.24x parallax)
      const p1 = camShift * 0.24;
      const farGrad = ctx.createLinearGradient(0, -165 + p1, 0, GROUND_Y + 6);
      farGrad.addColorStop(0, theme.farRidge[0]);
      farGrad.addColorStop(1, theme.farRidge[1]);
      ctx.fillStyle = farGrad;
      ctx.beginPath();
      ctx.moveTo(0, GROUND_Y + 10);
      for (let x = 0; x <= width + 24; x += 24) {
        let peak: number;
        if (theme.ridgeStyle === 'crystal_spires') {
          peak = Math.abs(Math.sin(x * 0.011 + 0.5)) * -74 + Math.cos(x * 0.029) * 16 + 22;
        } else if (theme.ridgeStyle === 'volcanic_peaks') {
          peak = Math.pow(Math.abs(Math.sin(x * 0.007 + 0.8)), 1.6) * -86 + Math.cos(x * 0.022) * 12 + 24;
        } else if (theme.ridgeStyle === 'floating_mesas') {
          const step = Math.sin(x * 0.008 + 0.3);
          peak = (step > 0.25 ? -48 : step < -0.35 ? 18 : -16) + Math.cos(x * 0.021) * 5;
        } else if (theme.ridgeStyle === 'nebula_waves') {
          peak = Math.sin(x * 0.006 + animSec * 0.12) * 38 + Math.cos(x * 0.015) * 16;
        } else {
          peak =
            Math.sin(x * 0.0054 + 0.4) * 52 +
            Math.cos(x * 0.013 + 1.1) * 20 +
            Math.sin(x * 0.028) * 6;
        }
        ctx.lineTo(x, -96 + peak + p1);
      }
      ctx.lineTo(width, GROUND_Y + 10);
      ctx.closePath();
      ctx.fill();

      // Plane 2: Mid-distance valley hills (0.14x parallax)
      const p2 = camShift * 0.14;
      const midGrad = ctx.createLinearGradient(0, -90 + p2, 0, GROUND_Y + 6);
      midGrad.addColorStop(0, theme.midRidge[0]);
      midGrad.addColorStop(1, theme.midRidge[1]);
      ctx.fillStyle = midGrad;
      ctx.beginPath();
      ctx.moveTo(0, GROUND_Y + 10);
      for (let x = 0; x <= width + 24; x += 24) {
        const hill =
          theme.ridgeStyle === 'crystal_spires'
            ? Math.abs(Math.cos(x * 0.014 + 1.2)) * -36 + 10
            : Math.sin(x * 0.0082 + 2.4) * 29 + Math.cos(x * 0.019 + 0.5) * 11;
        ctx.lineTo(x, -56 + hill + p2);
      }
      ctx.lineTo(width, GROUND_Y + 10);
      ctx.closePath();
      ctx.fill();

      // Soft planetary valley mist separating mid hills from foreground
      const fogGrad = ctx.createLinearGradient(0, -56, 0, GROUND_Y);
      fogGrad.addColorStop(0, `rgba(${theme.valleyFogRgb}, 0)`);
      fogGrad.addColorStop(0.62, `rgba(${theme.valleyFogRgb}, 0.28)`);
      fogGrad.addColorStop(1, `rgba(${theme.valleyFogRgb}, 0.08)`);
      ctx.fillStyle = fogGrad;
      ctx.fillRect(0, -56, width, 60);

      // Plane 3: Near foreground ridge (0.05x parallax)
      const p3 = camShift * 0.05;
      const nearGrad = ctx.createLinearGradient(0, -48 + p3, 0, GROUND_Y + 8);
      nearGrad.addColorStop(0, theme.nearRidge[0]);
      nearGrad.addColorStop(1, theme.nearRidge[1]);
      ctx.fillStyle = nearGrad;
      ctx.beginPath();
      ctx.moveTo(0, GROUND_Y + 10);
      for (let x = 0; x <= width + 16; x += 16) {
        const roll =
          Math.sin(x * 0.011 + 3.8) * 13 +
          Math.cos(x * 0.027 + 1.2) * 5.5 +
          Math.sin(x * 0.062) * 2.4;
        ctx.lineTo(x, -26 + roll + p3);
      }
      ctx.lineTo(width, GROUND_Y + 10);
      ctx.closePath();
      ctx.fill();

      // Distant ridge silhouettes (trees on Gaia, crystal shards on Cristália, basalt pillars on Ignis, floating rocks on Vespera!)
      ctx.fillStyle = theme.nearTreeColor;
      for (let x = 18; x < width; x += 42) {
        const hash = (x * 73) % 19;
        if (hash < 6) continue;
        const base =
          -26 + Math.sin(x * 0.011 + 3.8) * 13 + Math.cos(x * 0.027 + 1.2) * 5.5 + p3;
        if (theme.ridgeStyle === 'crystal_spires') {
          const h = 14 + (hash % 5) * 4;
          ctx.beginPath();
          ctx.moveTo(x - 5, base + 2);
          ctx.lineTo(x, base - h);
          ctx.lineTo(x + 6, base + 2);
          ctx.closePath();
          ctx.fill();
        } else if (theme.ridgeStyle === 'floating_mesas') {
          const floatY = base - 14 - (hash % 4) * 5 + Math.sin(animSec * 1.1 + x * 0.05) * 2.5;
          ctx.beginPath();
          ctx.ellipse(x, floatY, 8 + (hash % 4) * 2, 4.5, 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const r = 9 + (hash % 6) * 1.9;
          ctx.beginPath();
          ctx.arc(x, base - r * 0.25, r, 0, Math.PI * 2);
          ctx.arc(x + r * 0.72, base + 1, r * 0.78, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Soft Volumetric Painterly Cumulus Clouds (Cached Offscreen Sprites, alpha tuned per planet)
    if (viewTop < -150 && viewBottom > -720 && theme.cloudAlphaScale > 0.05) {
      const bands = getCloudBands();
      for (let idx = 0; idx < bands.length; idx += 1) {
        const band = bands[idx]!;
        const cloudY = (idx < 2 ? -262 - idx * 54 : band.y) + camShift * 0.12;
        if (cloudY + 75 < viewTop || cloudY - 75 > viewBottom) {
          continue;
        }
        const sprite = this.artCache.getCloudSprite(idx);
        if (!sprite) continue;
        const drift =
          ((animSec * band.speed * 0.65 + (band.offsetX + 1) * width * 0.5) %
            (width + 340)) -
          170;
        const scale = idx < 2 ? 0.72 + idx * 0.12 : 0.85 + (idx % 3) * 0.14;
        const drawW = sprite.width * scale;
        const drawH = sprite.height * scale;
        ctx.save();
        ctx.globalAlpha =
          (idx < 2 ? 0.72 : game.run.canopyTier >= 2 ? 0.78 : 0.42) * theme.cloudAlphaScale;
        ctx.drawImage(sprite, drift - drawW * 0.5, cloudY - drawH * 0.5, drawW, drawH);
        ctx.restore();
      }
    }

    // Tier 3 Subtle Aurora Ribbons (Stratosphere)
    if (viewTop < -680 && viewBottom > -1060) {
      ctx.save();
      for (let i = 0; i < 3; i += 1) {
        const yBase = -780 - i * 82;
        ctx.strokeStyle =
          i % 2 === 0 ? 'rgba(92, 196, 168, 0.15)' : 'rgba(130, 164, 224, 0.15)';
        ctx.lineWidth = 28;
        ctx.beginPath();
        for (let x = 0; x <= width; x += 48) {
          const wave = Math.sin(x * 0.008 + animSec * 0.45 + i * 2) * 24;
          if (x === 0) ctx.moveTo(x, yBase + wave);
          else ctx.lineTo(x, yBase + wave);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    // Crisp Starfield (Tiers 3–6)
    if (viewTop < -680) {
      const stars = getSkyStars();
      for (let i = 0; i < stars.length; i += 1) {
        const star = stars[i]!;
        if (star.y < viewTop - 10 || star.y > viewBottom + 10) {
          continue;
        }
        const sx = (star.x * 0.5 + 0.5) * width;
        const twinkle = 0.68 + Math.sin(animSec * 2.0 + star.phase) * 0.32;
        const altFade = Math.min(1, Math.max(0, (-star.y - 680) / 260));
        const starColor =
          i % 5 === 0
            ? '255, 240, 206'
            : i % 4 === 0
              ? '206, 232, 255'
              : '248, 250, 255';
        ctx.fillStyle = `rgba(${starColor}, ${(star.alpha * twinkle * altFade).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(sx, star.y, star.radius * 0.85, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Tier 5 Curved Planetary Atmospheric Horizon Arc
    if (viewTop < -1320 && viewBottom > -1760) {
      ctx.save();
      ctx.strokeStyle = 'rgba(148, 206, 242, 0.3)';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.arc(centerX, -960, 630, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 238, 196, 0.42)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(centerX, -960, 634, Math.PI * 1.16, Math.PI * 1.84);
      ctx.stroke();
      ctx.restore();
    }

    // Tier 6 Warm Astronomical Dust Glow around Stellar Core
    if (viewTop < -1740) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const corePulse = 0.85 + Math.sin(animSec * 1.6) * 0.15;
      this.glowCache.drawGlow(ctx, 'cosmic', centerX, -2100, 165 * corePulse, 0.32);
      this.glowCache.drawGlow(ctx, 'starGold', centerX, -2100, 80 * corePulse, 0.55);
      ctx.restore();
    }

    // 2. SEAMLESS STRATIFIED UNDERGROUND GEOLOGY — Clipped directly to the wavy groundMoundY contour!
    //    (Completely eliminates the straight horizontal seam under the grass!)
    if (viewBottom > GROUND_Y - 26) {
      const soilTop = Math.max(GROUND_Y - 24, viewTop - 40);
      const soilBottom = Math.min(4550, viewBottom + 40);
      if (soilBottom > soilTop) {
        const b1 = getBiomeBoundaryY(1);
        const b2 = getBiomeBoundaryY(2);
        const b3 = getBiomeBoundaryY(3);
        const b4 = getBiomeBoundaryY(4);
        const b5 = getBiomeBoundaryY(5);
        const maxD = 4550;

        ctx.save();
        // Clip underground region directly under the organic curved hill surface
        ctx.beginPath();
        for (let sx = 0; sx <= width + 24; sx += 24) {
          const wx = sx - centerX;
          const gy = groundMoundY(wx) + 4;
          if (sx === 0) ctx.moveTo(sx, gy);
          else ctx.lineTo(sx, gy);
        }
        ctx.lineTo(width + 24, soilBottom);
        ctx.lineTo(0, soilBottom);
        ctx.closePath();
        ctx.clip();

        const earthGrad = ctx.createLinearGradient(0, GROUND_Y - 20, 0, maxD);
        earthGrad.addColorStop(0.0, theme.topSoilStops[0]);
        earthGrad.addColorStop(0.015, theme.topSoilStops[1]);
        earthGrad.addColorStop(0.045, theme.topSoilStops[2]);
        earthGrad.addColorStop((b1 - 40) / maxD, theme.topSoilStops[3]);
        earthGrad.addColorStop((b1 + 50) / maxD, '#2B303D');
        earthGrad.addColorStop((b2 - 40) / maxD, '#212635');
        earthGrad.addColorStop((b2 + 50) / maxD, '#1A3846');
        earthGrad.addColorStop((b3 - 40) / maxD, '#132B39');
        earthGrad.addColorStop((b3 + 50) / maxD, '#2E1E1A');
        earthGrad.addColorStop((b4 - 40) / maxD, '#422219');
        earthGrad.addColorStop((b4 + 50) / maxD, '#241F38');
        earthGrad.addColorStop((b5 - 40) / maxD, '#2C2346');
        earthGrad.addColorStop((b5 + 50) / maxD, '#141322');
        earthGrad.addColorStop(1.0, '#1B162E');

        ctx.fillStyle = earthGrad;
        ctx.fillRect(0, soilTop, width, soilBottom - soilTop);

        if (this.soilPattern) {
          ctx.fillStyle = this.soilPattern;
          ctx.fillRect(0, soilTop, width, soilBottom - soilTop);
        }

        // Soft organic ambient occlusion shadow right beneath the grass turf overhang
        const topShadowGrad = ctx.createLinearGradient(0, GROUND_Y - 14, 0, GROUND_Y + 34);
        topShadowGrad.addColorStop(0, 'rgba(18, 11, 6, 0.42)');
        topShadowGrad.addColorStop(0.5, 'rgba(18, 11, 6, 0.14)');
        topShadowGrad.addColorStop(1, 'rgba(18, 11, 6, 0)');
        ctx.fillStyle = topShadowGrad;
        ctx.fillRect(0, GROUND_Y - 14, width, 48);

        // Undulating sedimentary clay & rock strata ribbons
        for (let y = Math.floor(soilTop / 78) * 78; y < soilBottom; y += 78) {
          if (y < GROUND_Y + 38) continue;
          ctx.fillStyle =
            y < b1
              ? y % 156 === 0
                ? 'rgba(136, 98, 64, 0.08)'
                : 'rgba(24, 15, 9, 0.11)'
              : 'rgba(220, 232, 245, 0.032)';
          ctx.beginPath();
          ctx.moveTo(0, y);
          for (let x = 0; x <= width + 64; x += 64) {
            ctx.lineTo(x, y + Math.sin(x * 0.011 + y * 0.025) * 7);
          }
          for (let x = width + 64; x >= 0; x -= 64) {
            ctx.lineTo(x, y + 18 + Math.cos(x * 0.013 + y * 0.02) * 5);
          }
          ctx.closePath();
          ctx.fill();
        }

        // Shaded 3D pebbles, buried river stones, quartz crystals & magma embers
        for (const d of SOIL_DETAILS) {
          if (d.y < soilTop - 24 || d.y > soilBottom + 24) continue;
          const dx = (d.xFrac * 0.48 + 0.5) * width;
          ctx.save();
          ctx.translate(dx, d.y);
          ctx.rotate(d.rot);
          if (d.kind === 'boulder' || d.kind === 'pebble') {
            ctx.fillStyle = 'rgba(10, 6, 4, 0.32)';
            ctx.beginPath();
            ctx.ellipse(1.2, 2.2, d.rx * 1.04, d.ry * 1.02, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle =
              d.tone > 0.55
                ? 'rgba(134, 116, 96, 0.34)'
                : d.tone > 0.25
                  ? 'rgba(96, 84, 72, 0.38)'
                  : 'rgba(66, 56, 48, 0.42)';
            ctx.beginPath();
            ctx.ellipse(0, 0, d.rx, d.ry, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = 'rgba(255, 245, 228, 0.12)';
            ctx.beginPath();
            ctx.ellipse(d.rx * 0.16, -d.ry * 0.28, d.rx * 0.52, d.ry * 0.34, 0, 0, Math.PI * 2);
            ctx.fill();
          } else if (d.kind === 'crystal') {
            ctx.fillStyle = 'rgba(138, 214, 240, 0.32)';
            ctx.beginPath();
            ctx.moveTo(0, -d.ry);
            ctx.lineTo(d.rx, 0);
            ctx.lineTo(0, d.ry);
            ctx.lineTo(-d.rx, 0);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = 'rgba(230, 250, 255, 0.24)';
            ctx.beginPath();
            ctx.moveTo(0, -d.ry);
            ctx.lineTo(d.rx * 0.45, 0);
            ctx.lineTo(0, d.ry * 0.4);
            ctx.closePath();
            ctx.fill();
          } else if (d.kind === 'ember') {
            ctx.fillStyle = 'rgba(236, 128, 52, 0.42)';
            ctx.beginPath();
            ctx.ellipse(0, 0, d.rx * 1.45, d.ry * 0.72, 0, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.fillStyle = 'rgba(20, 13, 8, 0.26)';
            ctx.beginPath();
            ctx.arc(0, 0, d.rx * 0.55, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }

        // Gentle side vignette underground to focus the root system
        const vigTop = Math.max(GROUND_Y - 18, viewTop);
        const vignette = ctx.createLinearGradient(0, vigTop, width, vigTop);
        vignette.addColorStop(0, 'rgba(12, 8, 6, 0.34)');
        vignette.addColorStop(0.18, 'rgba(12, 8, 6, 0)');
        vignette.addColorStop(0.82, 'rgba(12, 8, 6, 0)');
        vignette.addColorStop(1, 'rgba(12, 8, 6, 0.34)');
        ctx.fillStyle = vignette;
        ctx.fillRect(0, vigTop, width, viewBottom - vigTop);

        ctx.restore();
      }
    }

    ctx.restore();
  }

  private drawGroundLine(
    ctx: CanvasRenderingContext2D,
    width: number,
    flow: FlowSnapshot,
    theme: PlanetVisualTheme,
    animSec: number,
  ): void {
    const halfW = width * 0.5 + 48;

    // Soft tree canopy shadow cast gracefully across the ground mound
    ctx.save();
    ctx.fillStyle = 'rgba(18, 22, 16, 0.22)';
    ctx.beginPath();
    ctx.ellipse(-8, GROUND_Y - 7, 138, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Planet-themed organic surface turf / crystal crust / basalt shell sitting atop stratified soil
    const turfGrad = ctx.createLinearGradient(0, GROUND_Y - 22, 0, GROUND_Y + 14);
    turfGrad.addColorStop(0, theme.turfGrad[0]);
    turfGrad.addColorStop(0.48, theme.turfGrad[1]);
    turfGrad.addColorStop(1, theme.turfGrad[2]);
    ctx.fillStyle = turfGrad;
    ctx.beginPath();
    for (let x = -halfW; x <= halfW; x += 20) {
      const y = groundMoundY(x);
      if (x === -halfW) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    for (let x = halfW; x >= -halfW; x -= 20) {
      const lip = groundMoundY(x) + 10.5 + Math.sin(x * 0.065) * 2.6 + Math.cos(x * 0.14) * 1.1;
      ctx.lineTo(x, lip);
    }
    ctx.closePath();
    ctx.fill();

    // Planet horizon crest highlight
    ctx.strokeStyle = flow.isHarmonicResonance ? 'rgba(246, 214, 110, 0.85)' : theme.turfCrest;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    for (let x = -halfW; x <= halfW; x += 20) {
      const y = groundMoundY(x);
      if (x === -halfW) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Planet-specific surface flora / crystals / magma embers / violet reeds
    ctx.save();
    ctx.lineCap = 'round';
    for (const tuft of GRASS_TUFTS) {
      if (Math.abs(tuft.x) > halfW - 10) continue;
      const baseY = groundMoundY(tuft.x) + 1.5;
      const windWave = Math.sin(animSec * 1.5 + tuft.x * 0.024) * 2.0;

      if (theme.floraStyle === 'crystal_clusters') {
        if (tuft.flower === 0 && Math.abs(Math.round(tuft.x)) % 3 !== 0) continue;
        const h = tuft.h * 1.05;
        ctx.fillStyle = tuft.flower > 0 ? theme.bladeLight : theme.bladeDark;
        ctx.beginPath();
        ctx.moveTo(tuft.x - 2.6, baseY + 1);
        ctx.lineTo(tuft.x + tuft.lean * 0.35, baseY - h);
        ctx.lineTo(tuft.x + 2.8, baseY + 1);
        ctx.closePath();
        ctx.fill();
        if (tuft.flower > 0) {
          ctx.fillStyle = theme.flowerColors[0];
          ctx.beginPath();
          ctx.arc(tuft.x + tuft.lean * 0.35, baseY - h, 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
        continue;
      }

      if (theme.floraStyle === 'magma_fissures') {
        if (tuft.flower > 0) {
          const glow = 0.55 + Math.sin(animSec * 2.8 + tuft.x * 0.07) * 0.35;
          ctx.fillStyle = `rgba(255, 166, 56, ${glow.toFixed(2)})`;
          ctx.beginPath();
          ctx.ellipse(tuft.x, baseY + 2, 5.5, 2.0, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.strokeStyle = theme.bladeDark;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(tuft.x, baseY);
        ctx.lineTo(tuft.x + tuft.lean * 0.6 + windWave * 0.4, baseY - tuft.h * 0.72);
        ctx.stroke();
        if (tuft.flower > 0) {
          ctx.fillStyle = theme.flowerColors[1];
          ctx.beginPath();
          ctx.arc(tuft.x + tuft.lean * 0.6 + windWave * 0.4, baseY - tuft.h * 0.72, 2.0, 0, Math.PI * 2);
          ctx.fill();
        }
        continue;
      }

      ctx.strokeStyle = theme.bladeDark;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(tuft.x, baseY);
      ctx.quadraticCurveTo(
        tuft.x + tuft.lean * 0.5,
        baseY - tuft.h * 0.58,
        tuft.x + tuft.lean + windWave,
        baseY - tuft.h,
      );
      ctx.stroke();

      ctx.strokeStyle = theme.bladeLight;
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      ctx.moveTo(tuft.x + 2, baseY);
      ctx.quadraticCurveTo(
        tuft.x + 2 - tuft.lean * 0.3,
        baseY - tuft.h * 0.48,
        tuft.x + 3 - tuft.lean * 0.4 + windWave,
        baseY - tuft.h * 0.78,
      );
      ctx.stroke();

      if (tuft.flower > 0) {
        const fx = tuft.x + tuft.lean + windWave;
        const fy = baseY - tuft.h - 1;
        ctx.fillStyle =
          tuft.flower === 1
            ? theme.flowerColors[0]
            : tuft.flower === 2
              ? theme.flowerColors[1]
              : theme.flowerColors[2];
        ctx.beginPath();
        ctx.arc(fx, fy, 2.2, 0, Math.PI * 2);
        ctx.fill();
        if (tuft.flower === 1 && theme.floraStyle === 'meadow') {
          ctx.fillStyle = '#E8AE38';
          ctx.beginPath();
          ctx.arc(fx, fy, 0.9, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Two sculpted hillside stones / crystals / basalt rocks flanking the tree
    const stones = [
      { x: -84, rx: 13.5, ry: 7.2 },
      { x: 96, rx: 10.5, ry: 5.8 },
    ];
    for (const st of stones) {
      const sy = groundMoundY(st.x) + 1.5;
      ctx.fillStyle = 'rgba(18, 22, 16, 0.24)';
      ctx.beginPath();
      ctx.ellipse(st.x - 1, sy + 2.5, st.rx * 1.1, st.ry * 0.75, 0, 0, Math.PI * 2);
      ctx.fill();
      if (theme.floraStyle === 'crystal_clusters') {
        ctx.fillStyle = '#4FB5C9';
        ctx.beginPath();
        ctx.moveTo(st.x - st.rx * 0.7, sy + 2);
        ctx.lineTo(st.x - 2, sy - st.ry * 2.1);
        ctx.lineTo(st.x + st.rx * 0.65, sy + 2);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#B8F6FF';
        ctx.beginPath();
        ctx.moveTo(st.x - 2, sy - st.ry * 2.1);
        ctx.lineTo(st.x + st.rx * 0.2, sy + 1);
        ctx.lineTo(st.x + st.rx * 0.65, sy + 2);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillStyle =
          theme.floraStyle === 'magma_fissures'
            ? '#38221D'
            : theme.floraStyle === 'violet_reeds'
              ? '#4D3C6B'
              : '#6B675E';
        ctx.beginPath();
        ctx.ellipse(st.x, sy, st.rx, st.ry, -0.08, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle =
          theme.floraStyle === 'magma_fissures'
            ? '#5E382C'
            : theme.floraStyle === 'violet_reeds'
              ? '#7861A3'
              : '#949084';
        ctx.beginPath();
        ctx.ellipse(st.x + 1.5, sy - 1.5, st.rx * 0.62, st.ry * 0.5, -0.08, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = theme.turfGrad[1];
        ctx.beginPath();
        ctx.ellipse(st.x + 2, sy - st.ry * 0.55, st.rx * 0.45, st.ry * 0.34, 0, Math.PI, 0);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private drawTrunkCollarFlora(
    ctx: CanvasRenderingContext2D,
    trunkHalfW: number,
    theme: PlanetVisualTheme,
    animSec: number,
  ): void {
    ctx.save();

    // 1. Draped turf flanks tinted per planet
    const drawDrapedTurfFlank = (side: -1 | 1) => {
      const outerX = side * trunkHalfW * 3.8;
      const midX = side * trunkHalfW * 2.15;
      const innerX = side * trunkHalfW * 0.92;
      const gOuter = groundMoundY(outerX);
      const gMid = groundMoundY(midX);
      const gInner = groundMoundY(innerX);

      const g = ctx.createLinearGradient(0, gInner - 6, 0, gOuter + 14);
      g.addColorStop(0, theme.turfGrad[0]);
      g.addColorStop(0.55, theme.turfGrad[1]);
      g.addColorStop(1, theme.turfGrad[2]);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(outerX, gOuter - 1);
      ctx.quadraticCurveTo(midX, gMid - 2, innerX, gInner + 3);
      ctx.quadraticCurveTo(side * trunkHalfW * 1.15, gInner + 9, midX, gMid + 9.5);
      ctx.quadraticCurveTo(side * trunkHalfW * 2.9, gOuter + 9.5, outerX, gOuter + 9);
      ctx.closePath();
      ctx.fill();
    };
    drawDrapedTurfFlank(-1);
    drawDrapedTurfFlank(1);

    // 2. Delicate fine rootlets dangling softly from the turf flanks into the cutaway topsoil
    ctx.strokeStyle = 'rgba(136, 106, 74, 0.36)';
    ctx.lineWidth = 0.85;
    ctx.lineCap = 'round';
    const rootletXs = [-3.1, -2.35, -1.65, 1.7, 2.4, 3.15];
    for (let i = 0; i < rootletXs.length; i += 1) {
      const rx = rootletXs[i]! * trunkHalfW;
      const ry = groundMoundY(rx) + 8.5;
      const len = 7 + (i % 3) * 4;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.quadraticCurveTo(
        rx + (i % 2 === 0 ? -2.5 : 2.5),
        ry + len * 0.55,
        rx + (i % 2 === 0 ? 1.8 : -1.8),
        ry + len,
      );
      ctx.stroke();
    }

    // 3. Signature collar landmarks beside the left buttress (mushrooms / quartz crystals / ember geode / astral lotus)
    const props = [
      { x: -trunkHalfW * 1.72, s: 1.0 },
      { x: -trunkHalfW * 2.08, s: 0.74 },
    ];
    for (const m of props) {
      const my = groundMoundY(m.x) + 1.5;
      if (theme.floraStyle === 'crystal_clusters') {
        ctx.fillStyle = '#6CE2F0';
        ctx.beginPath();
        ctx.moveTo(m.x - 4 * m.s, my);
        ctx.lineTo(m.x, my - 13 * m.s);
        ctx.lineTo(m.x + 4 * m.s, my);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#E8FDFF';
        ctx.beginPath();
        ctx.moveTo(m.x, my - 13 * m.s);
        ctx.lineTo(m.x + 1.5 * m.s, my);
        ctx.lineTo(m.x + 4 * m.s, my);
        ctx.closePath();
        ctx.fill();
      } else if (theme.floraStyle === 'magma_fissures') {
        ctx.fillStyle = '#381812';
        ctx.beginPath();
        ctx.arc(m.x, my - 2 * m.s, 5.5 * m.s, Math.PI, 0);
        ctx.fill();
        ctx.fillStyle = '#FFB247';
        ctx.beginPath();
        ctx.arc(m.x, my - 4.2 * m.s, 2.2 * m.s, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = theme.floraStyle === 'meadow' ? '#EDE3CE' : '#DCD2F5';
        ctx.fillRect(m.x - 1.4 * m.s, my - 5.5 * m.s, 2.8 * m.s, 6 * m.s);
        ctx.fillStyle =
          theme.floraStyle === 'meadow'
            ? '#C65B38'
            : theme.floraStyle === 'violet_reeds'
              ? '#9E6BE0'
              : '#D670A8';
        ctx.beginPath();
        ctx.arc(m.x, my - 5.2 * m.s, 5.2 * m.s, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#FFF7E8';
        ctx.beginPath();
        ctx.arc(m.x - 1.4 * m.s, my - 7.5 * m.s, 0.9 * m.s, 0, Math.PI * 2);
        ctx.arc(m.x + 1.8 * m.s, my - 6.8 * m.s, 0.8 * m.s, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 4. Arching flora fronds framing the right buttress
    const sway = Math.sin(animSec * 1.55) * 1.4;
    const fernBaseX = trunkHalfW * 1.45;
    const fernBaseY = groundMoundY(fernBaseX) + 2;
    ctx.strokeStyle = theme.bladeDark;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(fernBaseX, fernBaseY);
    ctx.quadraticCurveTo(fernBaseX + 14, fernBaseY - 14, fernBaseX + 28 + sway, fernBaseY - 9);
    ctx.stroke();
    ctx.fillStyle = theme.bladeLight;
    for (let f = 1; f <= 4; f += 1) {
      const tVal = f / 5;
      const fx = fernBaseX + tVal * 27 + sway * tVal;
      const fy = fernBaseY - Math.sin(tVal * Math.PI) * 11 - tVal * 6.5;
      ctx.beginPath();
      ctx.ellipse(fx, fy - 1.5, 4.6, 1.8, -0.45, 0, Math.PI * 2);
      ctx.fill();
    }

    // 5. Swaying planet-tinted shoots around root collar
    const blades = [-2.55, -2.0, -1.42, -0.96, -0.42, 0.38, 0.98, 1.48, 2.05, 2.62];
    for (let i = 0; i < blades.length; i += 1) {
      const bx = blades[i]! * trunkHalfW;
      const isCenter = Math.abs(blades[i]!) < 0.7;
      const by = groundMoundY(bx) + (isCenter ? 2.5 : 3);
      const h = (isCenter ? 5.5 : 7.5) + (i % 3) * (isCenter ? 1.8 : 3.4);
      const bSway = Math.sin(animSec * 1.65 + i * 1.3) * 1.4;
      ctx.strokeStyle = i % 2 === 0 ? theme.bladeLight : theme.bladeDark;
      ctx.lineWidth = isCenter ? 1.35 : 1.55;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.quadraticCurveTo(
        bx + bSway * 0.5,
        by - h * 0.45,
        bx + (i % 2 === 0 ? 2.8 : -2.8) + bSway,
        by - h,
      );
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawSoilBarriers(
    ctx: CanvasRenderingContext2D,
    width: number,
    game: GameState,
    viewTop: number,
    viewBottom: number,
    animSec: number,
  ): void {
    const halfW = width * 0.5 + 40;
    for (const barrier of SOIL_BARRIERS) {
      const by = getBiomeBoundaryY(barrier.id);
      if (by + 70 < viewTop || by - 70 > viewBottom) {
        continue;
      }
      const broken = game.run.brokenSoilBarriers.includes(barrier.id);
      const nextBiome = getBiomeById(barrier.id + 1);
      const pulse = 0.72 + Math.sin(animSec * 2.4 + barrier.id) * 0.28;

      ctx.save();
      if (!broken) {
        ctx.fillStyle = 'rgba(24, 18, 14, 0.74)';
        ctx.fillRect(-halfW, by - 11, halfW * 2, 22);

        ctx.strokeStyle = barrier.accentColor;
        ctx.globalAlpha = 0.5 + pulse * 0.28;
        ctx.lineWidth = 1.7;
        ctx.beginPath();
        for (let x = -halfW; x <= halfW; x += 32) {
          const y = by - 9 + Math.sin(x * 0.03 + barrier.id) * 3;
          if (x === -halfW) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();

        ctx.beginPath();
        for (let x = -halfW; x <= halfW; x += 32) {
          const y = by + 9 + Math.cos(x * 0.028 + barrier.id) * 3;
          if (x === -halfW) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();

        ctx.globalAlpha = 1;
        this.drawWorldPlaque(
          ctx,
          0,
          by,
          `Barreira · ${t(barrier.nameKey)}`,
          '#FBE7B5',
          'rgba(34, 26, 20, 0.92)',
          barrier.accentColor,
        );
      } else {
        ctx.strokeStyle = `${nextBiome.accentSecondary}48`;
        ctx.lineWidth = 1.3;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        for (let x = -halfW; x <= halfW; x += 36) {
          const y = by + Math.sin(x * 0.025) * 4;
          if (x === -halfW) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.font = `700 10px ${FONT_UI}`;
        ctx.textAlign = 'right';
        ctx.fillStyle = `${nextBiome.particleColor}BB`;
        ctx.fillText(t(nextBiome.nameKey).toUpperCase(), Math.min(halfW - 44, 260), by - 11);
      }
      ctx.restore();
    }
  }

  private drawNextLockedRootHint(
    ctx: CanvasRenderingContext2D,
    game: GameState,
    viewTop: number,
    viewBottom: number,
  ): void {
    for (let id = 2; id <= MAX_ROOT_NODE; id += 1) {
      const node = game.run.roots[id];
      const prevUnlocked = Boolean(game.run.roots[id - 1]?.unlocked);
      if (!node || node.unlocked || !prevUnlocked) {
        continue;
      }
      const geom = getRootGeometry(id);
      if (geom.y + 125 < viewTop || geom.y - 95 > viewBottom) {
        continue;
      }
      const prevY = getRootNodeY(id - 1) + 22;
      ctx.save();
      ctx.globalAlpha = 0.24;
      ctx.strokeStyle = '#9C7E62';
      ctx.lineCap = 'round';
      ctx.setLineDash([4, 6]);
      // Faint dormant taproot tendril connecting down to next root
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(treeSpineCenterX(prevY), prevY);
      ctx.quadraticCurveTo(0, (prevY + geom.y) * 0.5, treeSpineCenterX(geom.y), geom.y);
      ctx.stroke();

      for (const branch of geom.branches) {
        ctx.lineWidth = 2.2;
        strokeBezier(ctx, branch.main);
      }
      ctx.setLineDash([]);
      ctx.restore();
    }
  }

  private drawCanopyBackFoliage(
    ctx: CanvasRenderingContext2D,
    game: GameState,
    theme: PlanetVisualTheme,
    viewTop: number,
    viewBottom: number,
    animSec: number,
  ): void {
    const bounceScale = 1 + Math.sin(this.canopyPulseBounce * Math.PI) * 0.032;

    for (let tier = 1; tier <= game.run.canopyTier; tier += 1) {
      const ty = getCanopyTierY(tier);
      if (ty + 270 < viewTop || ty - 270 > viewBottom) {
        continue;
      }
      const geom = getCanopyGeometry(tier as 1 | 2 | 3 | 4 | 5 | 6);

      ctx.save();
      if (tier === game.run.canopyTier && this.canopyPulseBounce > 0.001) {
        ctx.translate(0, ty);
        ctx.scale(bounceScale, 1 / Math.sqrt(bounceScale));
        ctx.translate(0, -ty);
      }

      for (let i = 0; i < geom.backClusters.length; i += 1) {
        const c = geom.backClusters[i]!;
        const variant = (i % 3) as 0 | 1 | 2;
        const sprite = this.artCache.getBackFoliageSprite(
          tier as 1 | 2 | 3 | 4 | 5 | 6,
          variant,
          theme.foliageTintColor,
          theme.foliageTintAlpha,
        );
        if (!sprite) continue;
        const swayX =
          Math.sin(animSec * 1.0 + c.phase) * (game.settings.reducedMotion ? 0 : 2.0);
        const swayY =
          Math.cos(animSec * 0.8 + c.phase) * (game.settings.reducedMotion ? 0 : 0.9);
        const drawW = c.rx * 2.45;
        const drawH = c.ry * 2.65;
        ctx.drawImage(
          sprite,
          c.x + swayX - drawW * 0.5,
          c.y + swayY - drawH * 0.5,
          drawW,
          drawH,
        );
      }
      ctx.restore();
    }
  }

  /**
   * Traces and renders the ENTIRE living wood skeleton (trunk + surface buttresses + taproot +
   * unlocked underground roots + canopy primary & secondary boughs) as ONE unified, seamless
   * botanical silhouette! Zero visible seam where branches meet the trunk or where roots leave the taproot!
   */
  private drawUnifiedTreeWood(
    ctx: CanvasRenderingContext2D,
    game: GameState,
    flow: FlowSnapshot,
    theme: PlanetVisualTheme,
    symphonyTier: 0 | 2 | 3,
    bottomY: number,
    topY: number,
    halfW: number,
    viewTop: number,
    viewBottom: number,
    animSec: number,
  ): void {
    const pulse = 0.72 + Math.sin(animSec * 2.4) * 0.28;
    const isHarmonic = flow.isHarmonicResonance;
    const trunkBottleneck = flow.bottleneck === 'trunk' && !isHarmonic;
    const bounceScale = 1 + Math.sin(this.canopyPulseBounce * Math.PI) * 0.032;

    // Harmonic / Symphony warm golden vertical aura behind the trunk
    if (isHarmonic || symphonyTier >= 2) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const gradAura = ctx.createLinearGradient(0, bottomY, 0, topY);
      if (symphonyTier === 3) {
        gradAura.addColorStop(0, 'rgba(104, 184, 122, 0.14)');
        gradAura.addColorStop(0.5, `rgba(235, 186, 68, ${(0.22 * pulse).toFixed(3)})`);
        gradAura.addColorStop(1, 'rgba(209, 126, 164, 0.18)');
      } else {
        gradAura.addColorStop(0, 'rgba(104, 184, 122, 0.08)');
        gradAura.addColorStop(
          0.5,
          `rgba(235, 186, 68, ${((symphonyTier === 2 ? 0.18 : 0.13) * pulse).toFixed(3)})`,
        );
        gradAura.addColorStop(1, 'rgba(150, 200, 110, 0.1)');
      }
      ctx.fillStyle = gradAura;
      const auraW = symphonyTier >= 2 ? halfW * 2.9 : halfW * 2.2;
      ctx.fillRect(-auraW, topY, auraW * 2, bottomY - topY);
      ctx.restore();
    }

    // Helper that builds the unified clockwise-wound wood path
    const traceAllWood = (forShadowOffset = false) => {
      ctx.beginPath();

      // A. Continuous trunk + gnarled taproot spine
      addTrunkAndTaprootSubpath(ctx, halfW, topY, bottomY);

      // B. Sculpted surface root buttresses gripping the mossy hill
      if (viewTop <= GROUND_Y + 95 && viewBottom >= GROUND_Y - 75) {
        const buttresses = buildSurfaceButtresses(halfW);
        for (const b of buttresses) {
          addTaperedRibbonSubpath(ctx, b.curve, b.startHalfW, b.endHalfW, b.flare, 14);
        }
      }

      // C. All unlocked underground primary & secondary roots seamlessly fused into the taproot
      for (let id = 1; id <= MAX_ROOT_NODE; id += 1) {
        const node = game.run.roots[id];
        if (!node || !node.unlocked) continue;
        const geom = getRootGeometry(id);
        if (geom.y + 135 < viewTop || geom.y - 105 > viewBottom) continue;

        const levelGrowth = Math.min(1, 0.25 + node.level / 40);
        const visibleSubs = Math.min(5, Math.max(2, Math.ceil(node.level / 3) + 1));

        for (const branch of geom.branches) {
          // Anchor squarely inside the taproot center spine at branch.main.p0.y!
          const spineX = treeSpineCenterX(branch.main.p0.y);
          const anchoredMain: CubicBezierCurve = {
            ...branch.main,
            p0: { x: spineX, y: branch.main.p0.y },
          };
          const startHalf = (branch.main.width + 2.2 + levelGrowth * 2.4) * 0.5;
          const endHalf = (1.3 + levelGrowth * 0.6) * 0.5;
          addTaperedRibbonSubpath(
            ctx,
            anchoredMain,
            startHalf,
            endHalf,
            Math.min(5.5, halfW * 0.22),
            14,
          );

          for (let s = 0; s < visibleSubs && s < branch.subBranches.length; s += 1) {
            const sub = branch.subBranches[s]!;
            const subStart = (sub.width + 1.0) * 0.5;
            addTaperedRibbonSubpath(ctx, sub, subStart, 0.65, 1.8, 10);
          }
        }
      }

      // Graceful forked natural taproot tail at the deepest unlocked root (no abrupt straight stump!)
      const tailCx = treeSpineCenterX(bottomY - 10);
      addTaperedRibbonSubpath(
        ctx,
        {
          p0: { x: tailCx, y: bottomY - 14 },
          cp1: { x: tailCx - 8, y: bottomY + 4 },
          cp2: { x: tailCx - 18, y: bottomY + 18 },
          p3: { x: tailCx - 28, y: bottomY + 30 },
          width: 4.5,
        },
        2.8,
        0.55,
        1.4,
        10,
      );
      addTaperedRibbonSubpath(
        ctx,
        {
          p0: { x: tailCx, y: bottomY - 12 },
          cp1: { x: tailCx + 6, y: bottomY + 8 },
          cp2: { x: tailCx + 15, y: bottomY + 22 },
          p3: { x: tailCx + 24, y: bottomY + 36 },
          width: 4.0,
        },
        2.4,
        0.55,
        1.2,
        10,
      );

      // D. All active canopy primary boughs & forked secondary limbs seamlessly fused into the trunk!
      if (!forShadowOffset) {
        for (let tier = 1; tier <= game.run.canopyTier; tier += 1) {
          const ty = getCanopyTierY(tier);
          if (ty + 280 < viewTop || ty - 280 > viewBottom) continue;
          const geom = getCanopyGeometry(tier as 1 | 2 | 3 | 4 | 5 | 6);
          const isBounce = tier === game.run.canopyTier && this.canopyPulseBounce > 0.001;
          const sx = isBounce ? bounceScale : 1;
          const sy = isBounce ? 1 / Math.sqrt(bounceScale) : 1;

          const transformCurve = (c: CubicBezierCurve, anchorToSpine: boolean): CubicBezierCurve => {
            const txPt = (pt: Point2D): Point2D => ({
              x: pt.x * sx,
              y: ty + (pt.y - ty) * sy,
            });
            const p0Base = anchorToSpine
              ? { x: treeSpineCenterX(c.p0.y), y: c.p0.y }
              : c.p0;
            return {
              p0: txPt(p0Base),
              cp1: txPt(c.cp1),
              cp2: txPt(c.cp2),
              p3: txPt(c.p3),
              width: c.width,
            };
          };

          for (const raw of geom.branches) {
            const anchored = transformCurve(raw, true);
            const startHalf = Math.min(halfW * 0.58, anchored.width * 0.64);
            const endHalf = Math.max(1.6, anchored.width * 0.18);
            // Generous concave crotch fillet (`baseFlare`) makes the limb sweep organically out of the trunk!
            addTaperedRibbonSubpath(ctx, anchored, startHalf, endHalf, Math.min(7.5, startHalf * 0.88), 16);
          }

          for (const rawSub of geom.subBranches) {
            const sub = transformCurve(rawSub, false);
            addTaperedRibbonSubpath(ctx, sub, sub.width * 0.56, 1.15, 2.4, 10);
          }
        }
      }
    };

    // 1. Subtle soft ambient earth shadow behind the underground roots & trunk
    ctx.save();
    ctx.translate(-2.5, 3.5);
    traceAllWood(true);
    ctx.fillStyle = 'rgba(10, 6, 4, 0.36)';
    ctx.fill();
    ctx.restore();

    // 2. UNIFIED SEAMLESS WOOD SILHOUETTE FILL (Zero seams & zero harsh rectangular bands!)
    ctx.save();
    traceAllWood(false);

    // Broad, silky-smooth directional planet-themed bark gradient (cached per theme key)
    if (!this.cachedBarkGrad || this.cachedBarkThemeKey !== theme.key) {
      const g = ctx.createLinearGradient(-155, 0, 155, 0);
      g.addColorStop(0.0, theme.barkStops[0]);
      g.addColorStop(0.28, theme.barkStops[1]);
      g.addColorStop(0.45, theme.barkStops[2]);
      g.addColorStop(0.56, theme.barkStops[3]);
      g.addColorStop(0.72, theme.barkStops[4]);
      g.addColorStop(1.0, theme.barkStops[5]);
      this.cachedBarkGrad = g;
      this.cachedBarkThemeKey = theme.key;
    }
    ctx.fillStyle = this.cachedBarkGrad;
    ctx.fill('nonzero');

    // 3. CLIP ALL BARK TEXTURE, LIGHTING, MOSS & SAP VEINS TO THE UNIFIED WOOD SILHOUETTE!
    ctx.save();
    ctx.clip('nonzero');

    // 3a. Soft curved 3D sunlight & ambient rim along the actual trunk contour (NO rectangular box seam!)
    ctx.lineCap = 'round';
    // Gentle shaded left wood edge flowing smoothly along the trunk spine
    ctx.strokeStyle = 'rgba(24, 13, 7, 0.34)';
    ctx.lineWidth = halfW * 0.95;
    ctx.beginPath();
    for (let y = topY + 24; y <= bottomY; y += 22) {
      const hw = treeSpineHalfWidth(y, halfW, topY, bottomY);
      const x = treeSpineCenterX(y) - hw * 0.78;
      if (y === topY + 24) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Warm planetary rim light grazing the right torso curve (above ground only!)
    ctx.strokeStyle = theme.barkRimLight;
    ctx.lineWidth = halfW * 0.55;
    ctx.beginPath();
    const litBottom = Math.min(bottomY, GROUND_Y + 4);
    for (let y = topY + 28; y <= litBottom; y += 20) {
      const hw = treeSpineHalfWidth(y, halfW, topY, bottomY);
      const x = treeSpineCenterX(y) + hw * 0.62;
      if (y === topY + 28) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // 3b. Soft canopy-cast shade across the upper trunk right beneath the lush crown
    for (let tier = 1; tier <= game.run.canopyTier; tier += 1) {
      const ty = getCanopyTierY(tier);
      if (ty + 180 < viewTop || ty - 180 > viewBottom) continue;
      const crownShade = ctx.createLinearGradient(0, ty - 120, 0, ty + 115);
      crownShade.addColorStop(0, 'rgba(14, 24, 12, 0.38)');
      crownShade.addColorStop(0.55, 'rgba(14, 24, 12, 0.16)');
      crownShade.addColorStop(1, 'rgba(14, 24, 12, 0)');
      ctx.fillStyle = crownShade;
      ctx.fillRect(-360, ty - 120, 720, 235);
    }

    // 3c. Flowing organic bark grain furrows & warm sunlit ridges running continuously up the torso
    for (let r = -3; r <= 3; r += 1) {
      const offset = r * (halfW * 0.25);
      ctx.strokeStyle = 'rgba(24, 14, 7, 0.30)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let y = topY + 18; y <= bottomY; y += 26) {
        const wave = Math.sin(y * 0.02 + r * 1.7) * 2.2;
        const flare = Math.exp(-((y - GROUND_Y) * (y - GROUND_Y)) / (46 * 46)) * 0.38 + 1;
        const x = treeSpineCenterX(y) + offset * flare + wave;
        if (y === topY + 18) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Companion warm sunlit bark ridge beside furrow (above ground only!)
      if (viewTop < GROUND_Y + 8) {
        ctx.strokeStyle = 'rgba(206, 158, 108, 0.14)';
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        const ridgeBottom = Math.min(bottomY, GROUND_Y + 2);
        for (let y = topY + 18; y <= ridgeBottom; y += 26) {
          const wave = Math.sin(y * 0.02 + r * 1.7) * 2.2;
          const flare = Math.exp(-((y - GROUND_Y) * (y - GROUND_Y)) / (46 * 46)) * 0.38 + 1;
          const x = treeSpineCenterX(y) + offset * flare + wave + 2.0;
          if (y === topY + 18) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    }

    // 3d. Smooth 3D top-lit & shaded curves sweeping along EVERY primary bough & underground root!
    for (let tier = 1; tier <= game.run.canopyTier; tier += 1) {
      const ty = getCanopyTierY(tier);
      if (ty + 260 < viewTop || ty - 260 > viewBottom) continue;
      const geom = getCanopyGeometry(tier as 1 | 2 | 3 | 4 | 5 | 6);
      for (const b of geom.branches) {
        const spineX = treeSpineCenterX(b.p0.y);
        const side = b.p3.x >= 0 ? 1 : -1;
        ctx.strokeStyle =
          side > 0 ? 'rgba(228, 184, 130, 0.24)' : 'rgba(202, 156, 108, 0.16)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(spineX + side * 2, b.p0.y - 2);
        ctx.bezierCurveTo(
          b.cp1.x + 2,
          b.cp1.y - 3,
          b.cp2.x + 1.5,
          b.cp2.y - 2.5,
          b.p3.x,
          b.p3.y - 1.5,
        );
        ctx.stroke();

        ctx.strokeStyle = 'rgba(22, 12, 6, 0.28)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(spineX, b.p0.y + 4);
        ctx.bezierCurveTo(
          b.cp1.x - 1,
          b.cp1.y + 4.5,
          b.cp2.x - 1,
          b.cp2.y + 3.5,
          b.p3.x,
          b.p3.y + 2,
        );
        ctx.stroke();
      }
    }

    // Warm earthy highlight ridge along every unlocked underground root so roots feel round & sculpted
    for (let id = 1; id <= MAX_ROOT_NODE; id += 1) {
      const node = game.run.roots[id];
      if (!node || !node.unlocked) continue;
      const geom = getRootGeometry(id);
      if (geom.y + 135 < viewTop || geom.y - 105 > viewBottom) continue;
      for (const branch of geom.branches) {
        const spineX = treeSpineCenterX(branch.main.p0.y);
        ctx.strokeStyle = 'rgba(182, 136, 92, 0.22)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(spineX, branch.main.p0.y - 1.5);
        ctx.bezierCurveTo(
          branch.main.cp1.x,
          branch.main.cp1.y - 2,
          branch.main.cp2.x,
          branch.main.cp2.y - 1.5,
          branch.main.p3.x,
          branch.main.p3.y - 1,
        );
        ctx.stroke();
      }
    }

    // 3e. Subtle organic bark knot on the trunk torso
    ctx.strokeStyle = 'rgba(26, 15, 8, 0.40)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.ellipse(treeSpineCenterX(-70) - halfW * 0.24, -70, 3.2, 6.8, -0.1, 0, Math.PI * 2);
    ctx.stroke();

    // 3f. Velvety moss / crystal frost / ember lichen clinging naturally to shaded crevices
    ctx.fillStyle = theme.mossColor;
    ctx.beginPath();
    ctx.ellipse(-halfW * 0.78, -16, 7.2, 11.5, 0.22, 0, Math.PI * 2);
    ctx.ellipse(-halfW * 0.62, -40, 4.2, 7.2, 0.12, 0, Math.PI * 2);
    ctx.ellipse(-halfW * 1.48, groundMoundY(-halfW * 1.48) - 1, 8.5, 4.0, -0.22, 0, Math.PI * 2);
    ctx.fill();

    // 3g. FEATHERED ORGANIC GROUND LIGHTING TRANSITION:
    //     Smoothly dissolves sunlit cedar bark above ground into cool damp earth-shaded wood underground
    //     with ZERO sharp horizontal shadow edge across the trunk!
    if (viewBottom > GROUND_Y - 32) {
      if (!this.cachedSubShadeGrad) {
        const g = ctx.createLinearGradient(0, GROUND_Y - 26, 0, GROUND_Y + 68);
        g.addColorStop(0.0, 'rgba(20, 12, 7, 0.0)');
        g.addColorStop(0.24, 'rgba(20, 12, 7, 0.14)');
        g.addColorStop(0.46, 'rgba(18, 11, 6, 0.38)');
        g.addColorStop(0.72, 'rgba(22, 13, 8, 0.34)');
        g.addColorStop(1.0, 'rgba(24, 15, 9, 0.26)');
        this.cachedSubShadeGrad = g;
      }
      ctx.fillStyle = this.cachedSubShadeGrad;
      ctx.fillRect(-460, GROUND_Y - 26, 920, bottomY - (GROUND_Y - 26) + 120);
    }

    // 3h. Living luminous xylem sap vessels woven inside the wood
    const veinCount = Math.min(
      5,
      Math.max(3, 2 + Math.floor(game.run.trunkLevel / 12) + Math.min(2, game.run.canopyTier)),
    );
    ctx.lineCap = 'round';
    const tapBoost = this.trunkPulseGlow * 0.32;
    for (let v = 0; v < veinCount; v += 1) {
      const normalized = veinCount === 1 ? 0 : (v / (veinCount - 1)) * 2 - 1;
      ctx.beginPath();
      const steps = 28;
      for (let s = 0; s <= steps; s += 1) {
        const tVal = s / steps;
        const y = bottomY + (topY - bottomY) * tVal;
        const hw = treeSpineHalfWidth(y, halfW, topY, bottomY);
        const sway = Math.sin(tVal * Math.PI * 3.2 + v * 1.35) * (hw * 0.16);
        const x = treeSpineCenterX(y) + normalized * hw * 0.48 + sway;
        if (s === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle =
        symphonyTier >= 2
          ? `rgba(250, 224, 130, ${(0.5 + tapBoost).toFixed(2)})`
          : isHarmonic
            ? `rgba(242, 202, 88, ${(0.38 + tapBoost).toFixed(2)})`
            : trunkBottleneck
              ? `rgba(232, 142, 48, ${(0.44 + tapBoost).toFixed(2)})`
              : `rgba(${theme.xylemIdleColor}, ${(0.32 + tapBoost).toFixed(2)})`;
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }

    ctx.restore(); // end wood clip
    ctx.restore(); // end unified wood

    // Subtle glowing sap reservoir pulse at rootstock when trunk is bottlenecked or rich in sap
    const subRatio = flow.subBufferCap.gt(0)
      ? Math.min(1, game.run.rawSapBuffer.div(flow.subBufferCap).toNumber())
      : 0;
    if (trunkBottleneck || subRatio > 0.18) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      this.glowCache.drawGlow(
        ctx,
        trunkBottleneck ? 'amber' : 'sap',
        0,
        GROUND_Y + 34,
        24 + (trunkBottleneck ? 12 * pulse : subRatio * 10),
        trunkBottleneck ? 0.42 * pulse : 0.18 + subRatio * 0.18,
      );
      ctx.restore();
    }
  }

  /** Delicate glowing sap filaments, fibrous fine root hairs & shimmering mycorrhizal tips */
  private drawRootLuminescence(
    ctx: CanvasRenderingContext2D,
    game: GameState,
    viewTop: number,
    viewBottom: number,
    animSec: number,
  ): void {
    for (let id = 1; id <= MAX_ROOT_NODE; id += 1) {
      const node = game.run.roots[id];
      if (!node || !node.unlocked) continue;

      const geom = getRootGeometry(id);
      if (geom.y + 135 < viewTop || geom.y - 105 > viewBottom) continue;

      const biome = getBiomeById(geom.biomeId);
      const levelGrowth = Math.min(1, 0.25 + node.level / 40);
      const visibleSubs = Math.min(5, Math.max(2, Math.ceil(node.level / 3) + 1));

      ctx.save();
      ctx.lineCap = 'round';
      for (const branch of geom.branches) {
        const spineX = treeSpineCenterX(branch.main.p0.y);
        const anchored: CubicBezierCurve = {
          ...branch.main,
          p0: { x: spineX, y: branch.main.p0.y },
        };
        // Delicate sap filament inside the root
        ctx.strokeStyle = biome.accentSecondary;
        ctx.globalAlpha = 0.34 + levelGrowth * 0.3;
        ctx.lineWidth = 1.3 + levelGrowth * 0.6;
        strokeBezier(ctx, anchored);

        // Fine fibrous root hairs extending delicately from secondary root tips
        ctx.globalAlpha = 0.42;
        ctx.strokeStyle = 'rgba(148, 114, 82, 0.55)';
        ctx.lineWidth = 0.85;
        for (let s = 0; s < visibleSubs && s < branch.subBranches.length; s += 1) {
          const sub = branch.subBranches[s]!;
          ctx.beginPath();
          ctx.moveTo(sub.p3.x, sub.p3.y);
          ctx.quadraticCurveTo(
            sub.p3.x + branch.side * 9,
            sub.p3.y + 8,
            sub.p3.x + branch.side * 16,
            sub.p3.y + 16,
          );
          ctx.stroke();
        }
      }
      ctx.restore();

      // Delicate bioluminescent mycorrhizal root tips
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const branch of geom.branches) {
        for (let n = 0; n < branch.nodules.length; n += 1) {
          if (n >= visibleSubs && n < 5) continue;
          const nod = branch.nodules[n]!;
          const shimmer = 0.55 + Math.sin(animSec * 2.6 + nod.phase) * 0.35;
          this.glowCache.drawGlow(
            ctx,
            biome.glowKey,
            nod.x,
            nod.y,
            nod.radius * 2.2,
            shimmer * (0.34 + levelGrowth * 0.3),
          );
        }
      }
      ctx.restore();
    }
  }

  private drawCanopyFrontAndSkyBarriers(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    camOffsetY: number,
    game: GameState,
    flow: FlowSnapshot,
    theme: PlanetVisualTheme,
    viewTop: number,
    viewBottom: number,
    animSec: number,
  ): void {
    const isCanopyBottleneck = flow.bottleneck === 'canopy' && !flow.isHarmonicResonance;
    const isHovered = this.hoveredTarget?.kind === 'canopy';
    const bounceScale = 1 + Math.sin(this.canopyPulseBounce * Math.PI) * 0.032;

    for (let tier = 1; tier <= game.run.canopyTier; tier += 1) {
      const ty = getCanopyTierY(tier);
      if (ty + 270 < viewTop || ty - 270 > viewBottom) {
        continue;
      }
      const geom = getCanopyGeometry(tier as 1 | 2 | 3 | 4 | 5 | 6);
      const pal = PAINTERLY_TIER_PALETTES[tier - 1]!;

      ctx.save();
      if (tier === game.run.canopyTier && this.canopyPulseBounce > 0.001) {
        ctx.translate(0, ty);
        ctx.scale(bounceScale, 1 / Math.sqrt(bounceScale));
        ctx.translate(0, -ty);
      }

      // 1. Overlapping Painterly Mid & Front Sunlit Canopy Domes (unified billowing crown!)
      for (let cIdx = 0; cIdx < geom.clusters.length; cIdx += 1) {
        const c = geom.clusters[cIdx]!;
        const variant = (cIdx % 4) as 0 | 1 | 2 | 3;
        const sprite = this.artCache.getFoliageSprite(
          tier as 1 | 2 | 3 | 4 | 5 | 6,
          variant,
          theme.foliageTintColor,
          theme.foliageTintAlpha,
        );
        const swayX =
          Math.sin(animSec * 1.1 + c.phase) * (game.settings.reducedMotion ? 0 : 2.5);
        const swayY =
          Math.cos(animSec * 0.85 + c.phase) * (game.settings.reducedMotion ? 0 : 1.0);

        if (sprite) {
          const drawW = c.rx * 2.55;
          const drawH = c.ry * 2.82;
          ctx.drawImage(
            sprite,
            c.x + swayX - drawW * 0.5,
            c.y + swayY - drawH * 0.5,
            drawW,
            drawH,
          );
        }
      }

      // 2. Delicate Sunlit Blossoms & Dew Fruits nestled organically inside the leaves
      ctx.save();
      for (const bloom of geom.blooms) {
        const bPulse = 0.72 + Math.sin(animSec * 2.4 + bloom.phase) * 0.28;
        const sway =
          Math.sin(animSec * 1.1 + bloom.phase) * (game.settings.reducedMotion ? 0 : 2.3);
        const bx = bloom.x + sway;
        const by = bloom.y;

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        this.glowCache.drawGlow(
          ctx,
          bloom.isDewFruit ? (tier >= 5 ? 'starGold' : 'dew') : 'lumen',
          bx,
          by,
          bloom.radius * 2.9,
          bPulse * 0.52,
        );
        ctx.restore();

        ctx.fillStyle = bloom.isDewFruit ? '#D8F3FF' : pal.blossom;
        ctx.beginPath();
        ctx.arc(bx, by, bloom.radius * 0.82, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(bx - 0.85, by - 0.85, bloom.radius * 0.34, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Soft warm hover / bottleneck breathing halo on active crown
      if ((isHovered || isCanopyBottleneck) && tier === game.run.canopyTier) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        this.glowCache.drawGlow(
          ctx,
          isCanopyBottleneck ? 'dew' : 'lumen',
          0,
          ty - 36,
          135,
          isHovered ? 0.26 : 0.18,
        );
        ctx.restore();
      }

      ctx.restore();
    }

    // Sky Barriers (1..5) — Clean subtle horizon line fading around the crown, NEVER clipped at viewport edges!
    const halfW = width * 0.5;
    for (const barrier of SKY_BARRIERS) {
      const sy = getSkyBarrierY(barrier.id);
      if (sy + 60 < viewTop || sy - 60 > viewBottom) {
        continue;
      }
      const broken =
        game.run.brokenSkyBarriers.includes(barrier.id) ||
        game.run.canopyTier >= barrier.gatesCanopyTier;
      if (broken) continue;

      const screenY = sy + camOffsetY;
      // Never draw partially clipped labels at the very top or bottom edge!
      if (screenY < 46 || screenY > height - 90) {
        continue;
      }

      const targetMeta = getCanopyTierMeta(barrier.gatesCanopyTier);
      ctx.save();
      const isLightSky = sy > -560;
      const leftEdge = -Math.min(halfW - 18, 320);
      const rightEdge = Math.min(halfW - 18, 320);
      const centerGap = 155;

      ctx.strokeStyle = isLightSky ? 'rgba(38, 60, 76, 0.24)' : 'rgba(246, 224, 160, 0.30)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([5, 6]);
      // Left segment (leaves crown completely unobstructed!)
      if (leftEdge < -centerGap) {
        ctx.beginPath();
        ctx.moveTo(leftEdge, sy);
        ctx.lineTo(-centerGap, sy);
        ctx.stroke();
      }
      // Right segment
      if (rightEdge > centerGap) {
        ctx.beginPath();
        ctx.moveTo(centerGap, sy);
        ctx.lineTo(rightEdge, sy);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      const label = `Próxima altura: ${t(targetMeta.nameKey)}`;
      if (this.cssWidth >= 560) {
        ctx.font = `600 10.5px ${FONT_UI}`;
        const tw = ctx.measureText(label).width + 16;
        this.drawSideTag(
          ctx,
          rightEdge - tw,
          sy - 14,
          label,
          '#FDE8B2',
          'rgba(24, 30, 38, 0.72)',
          'rgba(230, 184, 86, 0.45)',
        );
      } else {
        this.drawWorldPlaque(
          ctx,
          0,
          sy - 14,
          label,
          '#FDE8B2',
          'rgba(24, 30, 38, 0.74)',
          'rgba(230, 184, 86, 0.48)',
        );
      }
      ctx.restore();
    }
  }

  /**
   * Subtle, art-first diegetic indicators on the canvas:
   * - No ugly giant black circles covering the root junctions!
   * - No messy banners stamped across the tree branches!
   * - Clean luminous mycorrhizal gems on roots, gentle hover callouts, and guardian crests.
   */
  private drawSubtleWorldIndicators(
    ctx: CanvasRenderingContext2D,
    game: GameState,
    flow: FlowSnapshot,
    symphonyTier: 0 | 2 | 3,
    viewTop: number,
    viewBottom: number,
    animSec: number,
  ): void {
    const pulse = 0.72 + Math.sin(animSec * 2.8) * 0.28;
    const rootsBottleneck = flow.bottleneck === 'roots' && !flow.isHarmonicResonance;

    // 1. Delicate luminous root knot gems (integrated organically into the taproot wood!)
    for (let id = 1; id <= MAX_ROOT_NODE; id += 1) {
      const node = game.run.roots[id];
      const prevUnlocked = id === 1 || Boolean(game.run.roots[id - 1]?.unlocked);
      if (!node || (!node.unlocked && !prevUnlocked)) continue;

      const geom = getRootGeometry(id);
      if (geom.y + 85 < viewTop || geom.y - 85 > viewBottom) continue;

      const biome = getBiomeById(geom.biomeId);
      const meta = getRootNodeMeta(id);
      const isHovered = this.hoveredTarget?.kind === 'root' && this.hoveredTarget.rootId === id;
      const cx = treeSpineCenterX(geom.y);

      if (!node.unlocked) {
        ctx.save();
        ctx.strokeStyle = 'rgba(216, 198, 170, 0.45)';
        ctx.fillStyle = 'rgba(28, 20, 14, 0.62)';
        ctx.lineWidth = 1.4;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.arc(cx, geom.y, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = '#DFD2BC';
        ctx.font = `700 9px ${FONT_UI}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`#${id}`, cx, geom.y + 0.5);

        if (meta && this.cssWidth >= 360) {
          this.drawSideTag(
            ctx,
            cx + 18,
            geom.y,
            `Próxima raiz · ${meta.depthMeters}m`,
            '#D8CCB8',
            'rgba(26, 20, 15, 0.68)',
            'rgba(205, 190, 165, 0.26)',
          );
        }
        ctx.restore();
        continue;
      }

      // Soft bioluminescent bud nestled organically inside the root knot (no solid black disc!)
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      this.glowCache.drawGlow(
        ctx,
        isHovered ? 'lumen' : rootsBottleneck ? 'emerald' : biome.glowKey,
        cx,
        geom.y,
        isHovered ? 30 : rootsBottleneck ? 24 * (0.9 + pulse * 0.14) : 16,
        isHovered ? 0.58 : rootsBottleneck ? 0.44 * pulse : 0.34,
      );
      ctx.restore();

      const progress = getMilestoneProgress(node.level);
      ctx.save();
      // Delicate translucent ring showing milestone progress right on the living wood
      ctx.fillStyle = 'rgba(28, 20, 14, 0.52)';
      ctx.beginPath();
      ctx.arc(cx, geom.y, 9.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = isHovered
        ? '#F7CE68'
        : rootsBottleneck
          ? '#7ED28E'
          : biome.accentSecondary;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(
        cx,
        geom.y,
        9.5,
        -Math.PI / 2,
        -Math.PI / 2 + Math.PI * 2 * Math.max(0.08, progress.ratio),
      );
      ctx.stroke();

      ctx.fillStyle = '#FFF9EC';
      ctx.font = `700 8.5px ${FONT_UI}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${node.level}`, cx, geom.y + 0.5);
      ctx.restore();

      // Show clean minimal label only on hover (or subtle whisper on desktop for R1/deepest)
      if (isHovered && meta) {
        this.drawSideTag(
          ctx,
          cx + 18,
          geom.y,
          `Raiz #${id} · Nv ${node.level} · ${meta.depthMeters}m`,
          '#FFF5D6',
          'rgba(26, 20, 15, 0.86)',
          '#E8BE54',
        );
      }

      if ((id - 1) % 5 === 0) {
        const gId = game.meta.assignedGuardians.roots[geom.biomeId];
        if (gId) {
          const gDef = getGuardianDefinition(gId);
          if (gDef) {
            this.drawGuardianCrest(ctx, cx - 26, geom.y, gDef.accent, t(gDef.nameKey).slice(0, 2));
          }
        }
      }
    }

    // 2. Trunk hover whisper & guardian crest (no permanent dark plaque covering the scene!)
    const halfW = computeTrunkHalfWidth(game.run.trunkLevel);
    const trunkY = -56;
    if (this.hoveredTarget?.kind === 'trunk') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      this.glowCache.drawGlow(ctx, 'lumen', 0, trunkY, 44, 0.28);
      ctx.restore();
      this.drawSideTag(
        ctx,
        halfW + 18,
        trunkY,
        `Tronco · Nv ${game.run.trunkLevel}`,
        '#FFF8DE',
        'rgba(28, 22, 17, 0.84)',
        '#E8BE54',
      );
    }

    const trunkGId = game.meta.assignedGuardians.trunk[0];
    if (trunkGId) {
      const gDef = getGuardianDefinition(trunkGId);
      if (gDef) {
        this.drawGuardianCrest(ctx, -(halfW + 18), trunkY, gDef.accent, t(gDef.nameKey).slice(0, 2));
      }
    }

    // 3. Canopy hover whisper & guardian crest (never covers the boughs!)
    const activeTierMeta = getCanopyTierMeta(game.run.canopyTier);
    const ty = getCanopyTierY(game.run.canopyTier);
    if (this.hoveredTarget?.kind === 'canopy') {
      const rateLabel = `${formatDecimal(flow.effectiveRate.mul(flow.lumenValue), game.settings.notation)} LM/s`;
      this.drawWorldPlaque(
        ctx,
        0,
        ty + 62,
        `Copa · ${t(activeTierMeta.nameKey)} · ${rateLabel}`,
        '#FFF8DE',
        'rgba(24, 34, 26, 0.84)',
        '#D9AA44',
      );
    }

    const canopyGId = game.meta.assignedGuardians.canopy[0];
    if (canopyGId) {
      const gDef = getGuardianDefinition(canopyGId);
      if (gDef) {
        this.drawGuardianCrest(ctx, 28, ty + 48, gDef.accent, t(gDef.nameKey).slice(0, 2));
      }
    }

    // 4. Symphony Celebration Plaque (only during active Symphony burst!)
    if (symphonyTier >= 2) {
      this.drawWorldPlaque(
        ctx,
        0,
        -96,
        symphonyTier === 3 ? 'Sinfonia Completa +150%' : 'Dueto Harmônico +50%',
        '#FFF2B8',
        'rgba(46, 30, 62, 0.88)',
        '#E5B23A',
      );
    }
  }

  /** Planet-specific ambient sky life (butterflies / crystal prism wisps / embers / rising gravity motes / stardust) */
  private drawPlanetWildlife(
    ctx: CanvasRenderingContext2D,
    theme: PlanetVisualTheme,
    animSec: number,
  ): void {
    if (theme.wildlifeStyle === 'butterflies') {
      this.drawButterflies(ctx, animSec);
      return;
    }

    ctx.save();
    if (theme.wildlifeStyle === 'prism_wisps') {
      // Cristália: floating diamond prism motes catching glacial light
      for (let i = 0; i < 7; i += 1) {
        const x = Math.sin(animSec * (0.45 + i * 0.08) + i * 2.1) * (120 + (i % 3) * 45);
        const y = -40 - i * 32 + Math.cos(animSec * 0.9 + i) * 14;
        const shimmer = 0.55 + Math.sin(animSec * 3.2 + i * 1.4) * 0.35;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(animSec * 0.8 + i);
        ctx.globalAlpha = shimmer;
        ctx.fillStyle = i % 2 === 0 ? '#B8F6FF' : '#64D9E8';
        ctx.beginPath();
        ctx.moveTo(0, -5.5);
        ctx.lineTo(3.5, 0);
        ctx.lineTo(0, 5.5);
        ctx.lineTo(-3.5, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    } else if (theme.wildlifeStyle === 'embers') {
      // Ignis-IV: glowing volcanic embers drifting upward across the canopy
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 12; i += 1) {
        const cycle = (animSec * (0.14 + (i % 4) * 0.03) + i * 0.19) % 1;
        const x = Math.sin(animSec * 1.2 + i * 1.7) * (110 + (i % 3) * 48);
        const y = GROUND_Y - cycle * 280;
        const alpha = Math.sin(cycle * Math.PI) * 0.85;
        this.glowCache.drawGlow(ctx, i % 2 === 0 ? 'magma' : 'starGold', x, y, 6.5, alpha);
      }
    } else if (theme.wildlifeStyle === 'gravity_motes') {
      // Vespera: inverted-gravity floating violet rock shards & glowing motes rising gently
      for (let i = 0; i < 9; i += 1) {
        const cycle = (animSec * (0.09 + (i % 3) * 0.025) + i * 0.27) % 1;
        const side = i % 2 === 0 ? -1 : 1;
        const x = side * (78 + (i % 4) * 38) + Math.sin(animSec * 0.8 + i) * 12;
        const y = GROUND_Y - 10 - cycle * 260;
        const alpha = Math.sin(cycle * Math.PI) * 0.78;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(x, y);
        ctx.rotate(animSec * 0.5 + i);
        ctx.fillStyle = i % 3 === 0 ? '#E8CCFF' : '#9B72DF';
        ctx.beginPath();
        ctx.roundRect(-3.5, -2.5, 7, 5, 1.5);
        ctx.fill();
        ctx.restore();
      }
    } else {
      // Nebulosa Éter: orbiting cosmic stardust motes around the tree
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 10; i += 1) {
        const ang = animSec * (0.35 + (i % 3) * 0.12) + i * ((Math.PI * 2) / 10);
        const x = Math.cos(ang) * (95 + (i % 4) * 35);
        const y = -110 + Math.sin(ang) * 75 - (i % 3) * 38;
        const pulse = 0.55 + Math.sin(animSec * 2.5 + i) * 0.35;
        this.glowCache.drawGlow(ctx, theme.accentGlow, x, y, 7.5, pulse * 0.75);
      }
    }
    ctx.restore();
  }

  /** Crisp painted botanical butterflies with fluttering paired forewings & hindwings */
  private drawButterflies(ctx: CanvasRenderingContext2D, animSec: number): void {
    ctx.save();
    for (const b of BUTTERFLIES) {
      const dx = Math.cos(animSec * b.speed + b.phase);
      const x = b.homeX + Math.sin(animSec * b.speed + b.phase) * 38;
      const y = b.homeY + Math.cos(animSec * b.speed * 1.45 + b.phase) * 14;
      const flap = 0.25 + Math.abs(Math.sin(animSec * 10.5 + b.phase)) * 0.85;
      const s = b.scale;

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(dx * 0.14);

      // Left & right upper forewings
      const fw = 6.2 * flap * s;
      const fh = 4.2 * s;
      ctx.fillStyle = b.wingA;
      ctx.beginPath();
      ctx.ellipse(-fw * 0.72, -1.8 * s, fw, fh, -0.42, 0, Math.PI * 2);
      ctx.ellipse(fw * 0.72, -1.8 * s, fw, fh, 0.42, 0, Math.PI * 2);
      ctx.fill();

      // Left & right lower hindwings
      ctx.fillStyle = b.wingB;
      ctx.beginPath();
      ctx.ellipse(-fw * 0.54, 2.2 * s, fw * 0.68, fh * 0.64, 0.35, 0, Math.PI * 2);
      ctx.ellipse(fw * 0.54, 2.2 * s, fw * 0.68, fh * 0.64, -0.35, 0, Math.PI * 2);
      ctx.fill();

      // Delicate dark body silhouette
      ctx.strokeStyle = 'rgba(42, 30, 22, 0.8)';
      ctx.lineWidth = 1.2 * s;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, -3.2 * s);
      ctx.lineTo(0, 3.2 * s);
      ctx.stroke();

      ctx.restore();
    }
    ctx.restore();
  }

  private drawFallingLeaves(ctx: CanvasRenderingContext2D): void {
    if (this.fallingLeaves.length === 0) return;
    ctx.save();
    for (const lf of this.fallingLeaves) {
      const fade = Math.min(1, (lf.life - lf.age) * 1.4);
      ctx.save();
      ctx.translate(lf.x, lf.y);
      ctx.rotate(lf.rot);
      ctx.globalAlpha = Math.max(0, fade * 0.9);
      ctx.fillStyle = lf.color;
      ctx.beginPath();
      ctx.moveTo(-lf.size * 0.5, 0);
      ctx.quadraticCurveTo(0, -lf.size * 0.42, lf.size * 0.55, 0);
      ctx.quadraticCurveTo(0, lf.size * 0.42, -lf.size * 0.5, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  private drawTapRipples(ctx: CanvasRenderingContext2D): void {
    if (this.tapRipples.length === 0) return;
    ctx.save();
    for (const rp of this.tapRipples) {
      ctx.strokeStyle = rp.color;
      ctx.globalAlpha = Math.max(0, rp.alpha);
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawStellarCore(ctx: CanvasRenderingContext2D, game: GameState, animSec: number): void {
    const coreY = -2120;
    const pulse = 0.88 + Math.sin(animSec * 2.2) * 0.12;
    const frags = game.meta.coreFragments;
    const ready = frags >= 5 && game.meta.stellarBridgeCharge >= 100;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    this.glowCache.drawGlow(
      ctx,
      ready ? 'starGold' : 'cosmic',
      0,
      coreY,
      (ready ? 105 : 78) * pulse,
      ready ? 0.85 : 0.56,
    );
    this.glowCache.drawGlow(ctx, 'white', 0, coreY, (ready ? 36 : 24) * pulse, ready ? 0.9 : 0.65);
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = ready ? 'rgba(246, 214, 110, 0.82)' : 'rgba(200, 178, 130, 0.45)';
    ctx.lineWidth = ready ? 2 : 1.4;
    ctx.beginPath();
    ctx.arc(0, coreY, 64, 0, Math.PI * 2);
    ctx.stroke();

    PLANETS.forEach((p, idx) => {
      const lit = game.meta.completedPlanets.includes(p.id);
      const ang = animSec * (ready ? 0.5 : 0.22) + (idx * Math.PI * 2) / 5 - Math.PI / 2;
      const rx = Math.cos(ang) * 64;
      const ry = coreY + Math.sin(ang) * 64;
      if (lit) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        this.glowCache.drawGlow(ctx, p.glowKey, rx, ry, 16, 0.78);
        ctx.restore();
      }
      ctx.fillStyle = lit ? p.accentSecondary : 'rgba(148, 163, 184, 0.3)';
      ctx.strokeStyle = lit ? '#FFF6D1' : 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(rx, ry, lit ? 6.5 : 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });

    this.drawWorldPlaque(
      ctx,
      0,
      coreY + 86,
      ready ? 'Núcleo Estelar Pronto' : `Núcleo Estelar · ${frags}/5 Fragmentos`,
      ready ? '#FFF3BD' : '#F2DEC0',
      'rgba(18, 16, 26, 0.92)',
      ready ? '#E5B23A' : '#B89B6A',
    );
    ctx.restore();
  }

  private drawSymphonyWaves(
    ctx: CanvasRenderingContext2D,
    bottomY: number,
    topY: number,
    halfW: number,
  ): void {
    if (this.symphonyWaves.length === 0) {
      return;
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const wave of this.symphonyWaves) {
      const y = bottomY + (topY - bottomY) * wave.t;
      const alpha = Math.max(0, Math.sin(Math.min(1, wave.t) * Math.PI) * 0.65);
      const rx = halfW * (2.5 + wave.t * 3.4);
      ctx.strokeStyle =
        wave.tier === 3
          ? `rgba(246, 214, 110, ${alpha.toFixed(3)})`
          : `rgba(128, 206, 146, ${alpha.toFixed(3)})`;
      ctx.lineWidth = wave.tier === 3 ? 3.5 : 2.5;
      ctx.beginPath();
      ctx.ellipse(0, y, rx, 13 + wave.t * 9, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawActiveWorldEvent(
    ctx: CanvasRenderingContext2D,
    event: ActiveWorldEvent,
    nowMs: number,
    animSec: number,
  ): void {
    const pulse = 0.78 + Math.sin(animSec * 4.8) * 0.22;
    const remainingRatio = Math.max(
      0,
      Math.min(1, (event.expiresAt - nowMs) / Math.max(1, event.expiresAt - event.spawnedAt)),
    );

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    if (event.kind === 'bioluminescent_spore') {
      this.glowCache.drawGlow(ctx, 'emerald', event.worldX, event.worldY, 42 * pulse, 0.78);
      this.glowCache.drawGlow(ctx, 'lumen', event.worldX, event.worldY, 20, 0.9);
    } else if (event.kind === 'dew_comet') {
      const tailDir = event.vx >= 0 ? -1 : 1;
      for (let i = 1; i <= 5; i += 1) {
        this.glowCache.drawGlow(
          ctx,
          i <= 2 ? 'dew' : 'starGold',
          event.worldX + tailDir * i * 15,
          event.worldY - event.vy * (i * 0.24),
          24 - i * 3,
          0.66 - i * 0.11,
        );
      }
      this.glowCache.drawGlow(ctx, 'white', event.worldX, event.worldY, 24 * pulse, 0.92);
    } else {
      this.glowCache.drawGlow(ctx, 'violet', event.worldX, event.worldY, 46 * pulse, 0.74);
      this.glowCache.drawGlow(ctx, 'dew', event.worldX, event.worldY, 24 * pulse, 0.85);
    }
    ctx.restore();

    const accent =
      event.kind === 'bioluminescent_spore'
        ? '#6CC47E'
        : event.kind === 'dew_comet'
          ? '#F2C95A'
          : '#B596E8';

    ctx.save();
    ctx.fillStyle = 'rgba(28, 22, 18, 0.88)';
    ctx.beginPath();
    ctx.arc(event.worldX, event.worldY, event.radius * 0.78, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(
      event.worldX,
      event.worldY,
      event.radius * (0.94 + pulse * 0.08),
      -Math.PI / 2,
      -Math.PI / 2 + Math.PI * 2 * remainingRatio,
    );
    ctx.stroke();

    ctx.fillStyle = accent;
    ctx.strokeStyle = '#FFFDF5';
    ctx.lineWidth = 1.6;
    if (event.kind === 'bioluminescent_spore') {
      ctx.beginPath();
      ctx.arc(event.worldX, event.worldY + 1, 9, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#EFE6D2';
      ctx.fillRect(event.worldX - 2.5, event.worldY + 1, 5, 7);
    } else if (event.kind === 'dew_comet') {
      ctx.beginPath();
      ctx.moveTo(event.worldX, event.worldY - 10);
      ctx.lineTo(event.worldX + 7, event.worldY + 2);
      ctx.arc(event.worldX, event.worldY + 3, 7, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(event.worldX, event.worldY - 10);
      ctx.lineTo(event.worldX + 4, event.worldY - 4);
      ctx.lineTo(event.worldX + 10, event.worldY);
      ctx.lineTo(event.worldX + 4, event.worldY + 4);
      ctx.lineTo(event.worldX, event.worldY + 10);
      ctx.lineTo(event.worldX - 4, event.worldY + 4);
      ctx.lineTo(event.worldX - 10, event.worldY);
      ctx.lineTo(event.worldX - 4, event.worldY - 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    if (event.tapsRequired > 1) {
      for (let i = 0; i < event.tapsRequired; i += 1) {
        const px = event.worldX + (i - (event.tapsRequired - 1) / 2) * 14;
        const py = event.worldY + event.radius + 14;
        ctx.fillStyle = i < event.tapsDone ? '#F5C451' : 'rgba(255,255,255,0.34)';
        ctx.beginPath();
        ctx.arc(px, py, 4.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private drawGuardianCrest(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    accent: string,
    initials: string,
  ): void {
    ctx.save();
    ctx.fillStyle = '#241D16';
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, 11.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.font = `700 9px ${FONT_UI}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#FCF9F2';
    ctx.fillText(initials.toUpperCase(), x, y + 0.5);
    ctx.restore();
  }

  private drawSideTag(
    ctx: CanvasRenderingContext2D,
    leftX: number,
    y: number,
    text: string,
    textColor: string,
    bg: string,
    border: string,
  ): void {
    ctx.save();
    ctx.font = `600 10.5px ${FONT_UI}`;
    const w = ctx.measureText(text).width + 16;
    const h = 21;
    ctx.fillStyle = bg;
    ctx.strokeStyle = border;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.roundRect(leftX, y - h / 2, w, h, 7);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = textColor;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, leftX + 8, y + 0.5);
    ctx.restore();
  }

  private drawWorldPlaque(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    text: string,
    textColor: string,
    bg: string,
    border: string,
  ): void {
    ctx.save();
    ctx.font = `600 11px ${FONT_UI}`;
    const metrics = ctx.measureText(text);
    const padX = 12;
    const w = metrics.width + padX * 2;
    const h = 23;

    ctx.fillStyle = 'rgba(12, 10, 8, 0.24)';
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - h / 2 + 2, w, h, 8);
    ctx.fill();

    ctx.fillStyle = bg;
    ctx.strokeStyle = border;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - h / 2, w, h, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = textColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y + 0.5);
    ctx.restore();
  }

  private drawParticles(
    ctx: CanvasRenderingContext2D,
    viewTop: number,
    viewBottom: number,
  ): void {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    const list = this.particles.particles;
    for (let i = 0; i < list.length; i += 1) {
      const p = list[i]!;
      if (!p.active) {
        continue;
      }
      if (p.y + p.radius * 2 < viewTop || p.y - p.radius * 2 > viewBottom) {
        continue;
      }
      this.glowCache.drawGlow(ctx, p.glow, p.x, p.y, p.radius, p.alpha);
    }

    ctx.restore();
  }

  private drawFloatingTexts(ctx: CanvasRenderingContext2D): void {
    const list = this.particles.floatingTexts;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (let i = 0; i < list.length; i += 1) {
      const ft = list[i]!;
      if (!ft.active) {
        continue;
      }
      const alpha = Math.max(0, 1 - ft.age / ft.life);
      ctx.globalAlpha = Math.min(1, alpha * 1.15);
      ctx.font = `800 ${Math.round(13.5 * ft.scale)}px ${FONT_UI}`;
      ctx.lineJoin = 'round';
      ctx.lineWidth = 4.2;
      ctx.strokeStyle = 'rgba(20, 14, 10, 0.92)';
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color === '#FACC15' ? '#FFF3B0' : ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }

    ctx.restore();
  }
}

// Keep evalCubicBezier referenced cleanly for potential geometry extensions
void evalCubicBezier;

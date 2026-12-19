import { getAmbientToneForWorldY, soundEngine } from '../audio/SoundEngine';
import {
  formatDecimal,
  getEterPhase,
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
import { getPlanetDefinition, PLANETS } from '../data/planets';
import { t } from '../i18n';
import { CameraController } from './CameraController';
import { GlowCache, type GlowKey } from './GlowCache';
import type { TreeHitTarget } from './HitTesting';
import { ParticlePool } from './ParticlePool';
import {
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

const CULL_MARGIN_PX = 280;
const BATTERY_SAVER_FRAME_MS = 1000 / 30;
const FONT_UI = '"Plus Jakarta Sans", "Segoe UI", system-ui, -apple-system, sans-serif';

interface SymphonyWave {
  t: number;
  speed: number;
  tier: 2 | 3;
}

interface FoliagePalette {
  shadow: string;
  mid: string;
  light: string;
  rim: string;
  blossom: string;
}

const TIER_FOLIAGE_PALETTES: readonly FoliagePalette[] = [
  // Tier 1: Sub-bosque — Lush sunlit forest green
  {
    shadow: '#1D4428',
    mid: '#316C3D',
    light: '#5A9B4A',
    rim: '#8BC260',
    blossom: '#F6D365',
  },
  // Tier 2: Copa das Nuvens — Warm sunlit olive-emerald
  {
    shadow: '#274E2E',
    mid: '#448244',
    light: '#7BB155',
    rim: '#C8D97B',
    blossom: '#FCE28B',
  },
  // Tier 3: Estratosfera — Cool spruce & aurora teal-sage
  {
    shadow: '#1A3E46',
    mid: '#2C696C',
    light: '#4FA098',
    rim: '#8DD4C3',
    blossom: '#BCEFE4',
  },
  // Tier 4: Termosfera — Frosted cerulean-silver leaves
  {
    shadow: '#1B3452',
    mid: '#2F5C87',
    light: '#5894BD',
    rim: '#A3D2EB',
    blossom: '#DCF3FF',
  },
  // Tier 5: Órbita Baixa — Sun-gilded amber-bronze fronds
  {
    shadow: '#422C18',
    mid: '#7C5424',
    light: '#C28B32',
    rim: '#F0CA6C',
    blossom: '#FFF0B8',
  },
  // Tier 6: Coroa Estelar — Starlit ivory & warm celestial gold
  {
    shadow: '#3B2847',
    mid: '#6E4878',
    light: '#B57B96',
    rim: '#F2D399',
    blossom: '#FFF8DB',
  },
];

interface SoilDetail {
  xFrac: number;
  y: number;
  rx: number;
  ry: number;
  rot: number;
  kind: 'pebble' | 'fleck' | 'crystal' | 'ember';
  tone: number;
}

const SOIL_DETAILS: readonly SoilDetail[] = (() => {
  const rng = mulberry32(42197);
  const items: SoilDetail[] = [];
  for (let i = 0; i < 260; i += 1) {
    const y = 26 + rng() * 4200;
    const biomeIdx = Math.min(6, Math.max(1, Math.floor(y / 680) + 1));
    const kind: SoilDetail['kind'] =
      biomeIdx === 3 && rng() < 0.35
        ? 'crystal'
        : biomeIdx === 4 && rng() < 0.38
          ? 'ember'
          : rng() < 0.55
            ? 'pebble'
            : 'fleck';
    items.push({
      xFrac: rng() * 2 - 1,
      y,
      rx: kind === 'pebble' ? 4 + rng() * 10 : kind === 'crystal' ? 3 + rng() * 6 : 2 + rng() * 4,
      ry: kind === 'pebble' ? 2.5 + rng() * 5.5 : kind === 'crystal' ? 7 + rng() * 12 : 1.5 + rng() * 3,
      rot: (rng() - 0.5) * 1.4,
      kind,
      tone: rng(),
    });
  }
  return items;
})();

const GRASS_TUFTS: ReadonlyArray<{ x: number; h: number; lean: number; flower: number }> = (() => {
  const rng = mulberry32(88123);
  const list: Array<{ x: number; h: number; lean: number; flower: number }> = [];
  for (let i = 0; i < 72; i += 1) {
    const x = (rng() - 0.5) * 1100;
    if (Math.abs(x) < 22) continue;
    list.push({
      x,
      h: 7 + rng() * 10,
      lean: (rng() - 0.5) * 6,
      flower: rng() < 0.2 ? (rng() < 0.5 ? 1 : 2) : 0,
    });
  }
  return list;
})();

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

/** Stroke a cubic Bezier with organic tapering thickness from p0 (thick) to p3 (fine tip) */
function strokeTaperedBezier(
  ctx: CanvasRenderingContext2D,
  curve: CubicBezierCurve,
  startW: number,
  endW: number,
  segments = 6,
): void {
  let prevX = curve.p0.x;
  let prevY = curve.p0.y;
  for (let i = 1; i <= segments; i += 1) {
    const t = i / segments;
    const u = 1 - t;
    const x =
      u * u * u * curve.p0.x +
      3 * u * u * t * curve.cp1.x +
      3 * u * t * t * curve.cp2.x +
      t * t * t * curve.p3.x;
    const y =
      u * u * u * curve.p0.y +
      3 * u * u * t * curve.cp1.y +
      3 * u * t * t * curve.cp2.y +
      t * t * t * curve.p3.y;
    ctx.lineWidth = Math.max(0.8, startW + (endW - startW) * ((i - 0.5) / segments));
    ctx.beginPath();
    ctx.moveTo(prevX, prevY);
    ctx.lineTo(x, y);
    ctx.stroke();
    prevX = x;
    prevY = y;
  }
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
  const mound = Math.exp(-(x * x) / (135 * 135)) * -14;
  return GROUND_Y + mound + Math.sin(x * 0.018) * 4 + Math.cos(x * 0.041) * 1.8;
}

export class TreeCanvasRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private camera: CameraController;
  private getSnapshot: () => RenderSnapshot;
  private glowCache = new GlowCache();
  private particles = new ParticlePool();
  private symphonyWaves: SymphonyWave[] = [];
  private soilPattern: CanvasPattern | null = null;
  private hoveredTarget: TreeHitTarget | null = null;

  private rafId: number | null = null;
  private lastFrameMs = 0;
  private lastRenderMs = 0;
  private elapsedSec = 0;
  private sapSpawnTimer = 0;
  private ambientSpawnTimer = 0;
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

    this.soilPattern = this.buildSoilGrainPattern();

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

  private buildSoilGrainPattern(): CanvasPattern | null {
    if (typeof document === 'undefined') {
      return null;
    }
    const tile = document.createElement('canvas');
    tile.width = 96;
    tile.height = 96;
    const tctx = tile.getContext('2d');
    if (!tctx) return null;

    const rng = mulberry32(90210);
    for (let i = 0; i < 160; i += 1) {
      const x = rng() * 96;
      const y = rng() * 96;
      const r = 0.7 + rng() * 1.6;
      const isLight = rng() > 0.5;
      tctx.fillStyle = isLight ? 'rgba(255, 240, 215, 0.045)' : 'rgba(10, 6, 4, 0.09)';
      tctx.beginPath();
      tctx.arc(x, y, r, 0, Math.PI * 2);
      tctx.fill();
    }
    return this.ctx.createPattern(tile, 'repeat');
  }

  private getTargetDpr(batterySaver: boolean): number {
    return Math.min(window.devicePixelRatio || 1, batterySaver ? 1.25 : 2);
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
      this.camera.triggerShake(5, 0.26, reducedMotion);
      return;
    }

    if (ev.type === 'unlockCanopy') {
      const tier = Math.max(1, Math.min(6, ev.canopyTier ?? 2));
      const y = getCanopyTierY(tier);
      const meta = getCanopyTierMeta(tier);
      this.particles.spawnBurst(0, y, meta.glowKey, 26, 185, batterySaver, reducedMotion);
      this.particles.spawnBurst(0, y - 20, 'dew', 14, 140, batterySaver, reducedMotion);
      this.camera.triggerShake(5.5, 0.3, reducedMotion);
      return;
    }

    if (ev.type === 'barrierBreak' && ev.worldY !== undefined) {
      const glow = ev.glow ?? 'lumen';
      this.particles.spawnBurst(0, ev.worldY, glow, 32, 210, batterySaver, reducedMotion);
      this.particles.spawnBurst(-75, ev.worldY, 'white', 14, 175, batterySaver, reducedMotion);
      this.particles.spawnBurst(75, ev.worldY, 'white', 14, 175, batterySaver, reducedMotion);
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

      this.update(dtSec);
      this.render();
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
        (Math.random() - 0.5) * 320,
        isSky ? -60 - Math.random() * 220 : 60 + Math.random() * 240,
        isSky ? 'cloudGold' : 'emerald',
        isSky ? 4 : 3.5,
        4.5 + Math.random() * 3,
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

    // Spawn natural rising sap droplets along xylem vessels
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
          ? 9.5
          : flow.isHarmonicResonance
            ? 8.5
            : 6.5 + Math.min(2.8, trunkRateLog * 0.38);
      this.particles.spawnSapOrb(
        this.veinCursor % veinCount,
        veinCount,
        bottomY,
        topY,
        trunkHalfW,
        orbSpeed * (symphony.tier >= 2 ? 1.35 : 1),
        glow,
        orbRadius,
        batterySaver,
      );
      this.veinCursor += 1;
    }

    // Spawn gentle sunlit pollen motes in sky & subterranean spores in soil
    this.ambientSpawnTimer += dtSec;
    const ambientInterval = batterySaver ? 0.65 : 0.3;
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
          3.6,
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
          3.6,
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

    ctx.setTransform(targetDpr, 0, 0, targetDpr, 0, 0);

    const viewTop = this.camera.screenToWorldY(-CULL_MARGIN_PX, height);
    const viewBottom = this.camera.screenToWorldY(height + CULL_MARGIN_PX, height);
    const centerX = width * 0.5 + this.camera.getShakeOffset().x;
    const camOffsetY =
      height * 0.5 +
      this.camera.viewportOffsetY +
      this.camera.getShakeOffset().y -
      this.camera.y;

    // 1. Continuous Atmospheric Sky + Stratified Realistic Geology
    this.drawBackground(
      ctx,
      width,
      height,
      viewTop,
      viewBottom,
      centerX,
      camOffsetY,
      game,
      animSec,
    );

    ctx.save();
    ctx.translate(centerX, camOffsetY);

    // 2. Soil Barriers (rock strata boundaries)
    this.drawSoilBarriers(ctx, width, game, viewTop, viewBottom, animSec);

    const deepest = getDeepestUnlockedRootId(game);
    const trunkBottomY = getRootNodeY(deepest) + 18;
    const trunkTopY = getCanopyTierY(game.run.canopyTier) + 12;
    const trunkHalfW = computeTrunkHalfWidth(game.run.trunkLevel);

    // 3. Lush Surface Grass Ridge & Meadow Horizon (behind trunk so wood connects seamlessly to taproot)
    if (viewTop <= GROUND_Y + 90 && viewBottom >= GROUND_Y - 90) {
      this.drawGroundLine(ctx, width, flow, animSec);
    }

    // 4. Organic Tapering Root Branches (geometry only — markers drawn in pass 8!)
    this.drawRootBranches(ctx, game, viewTop, viewBottom, animSec);

    // 5. Organic Bark Trunk & Living Xylem Sap Channels
    this.drawTrunkAndVeins(
      ctx,
      game,
      flow,
      symphony.tier,
      trunkBottomY,
      trunkTopY,
      trunkHalfW,
      animSec,
    );

    // 5b. Tiny foreground grass collar & pebbles wrapping naturally in front of the trunk base
    if (viewTop <= GROUND_Y + 60 && viewBottom >= GROUND_Y - 60) {
      this.drawTrunkCollarGrass(ctx, trunkHalfW, animSec);
    }

    // 6. Lush Multi-Layered Painted Canopy & Sky Barriers
    this.drawCanopyAndSkyBarriers(ctx, width, game, flow, viewTop, viewBottom, animSec);

    // 6b. Dormant / Awakening Stellar Core above Canopy Tier 6
    if (viewTop <= -1940 && viewBottom >= -2340) {
      this.drawStellarCore(ctx, game, animSec);
    }

    // 7. Symphony Bioluminescent light waves & Sap/Pollen Particles
    this.drawSymphonyWaves(ctx, trunkBottomY, trunkTopY, trunkHalfW);
    this.drawParticles(ctx, viewTop, viewBottom);

    // 8. Foreground Interactive Markers (drawn ABOVE trunk & roots so R1 is NEVER occluded!)
    this.drawRootNodeMarkers(ctx, game, flow, viewTop, viewBottom, animSec);
    this.drawTrunkMarker(ctx, game, flow, symphony.tier, animSec);
    this.drawCanopyMarkers(ctx, game, flow);

    // 9. Rare Active World Event
    if (game.run.activeEvent) {
      this.drawActiveWorldEvent(ctx, game.run.activeEvent, nowMs, animSec);
    }

    // 10. Floating tap/upgrade feedback texts
    this.drawFloatingTexts(ctx);

    ctx.restore();

    // 11. Subtle planetary tint overlay (for non-Gaia worlds)
    this.drawPlanetAtmosphereTint(ctx, width, height, game);

    // 12. Clean Left-Edge Altitude / Depth Scale Ruler (screen-space overlay)
    this.drawDepthRuler(ctx, height, camOffsetY, width);
  }

  private drawPlanetAtmosphereTint(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    game: GameState,
  ): void {
    const planet = getPlanetDefinition(game.meta.activePlanetId);
    if (planet.id === 'gaia') {
      return;
    }
    let topColor = planet.bgTintTop;
    let bottomColor = planet.bgTintBottom;
    if (planet.id === 'eter') {
      const phase = getEterPhase(game).phase;
      if (phase === 'lunar') {
        topColor = 'rgba(20, 62, 88, 0.26)';
        bottomColor = 'rgba(12, 34, 56, 0.22)';
      } else if (phase === 'solar') {
        topColor = 'rgba(110, 50, 18, 0.28)';
        bottomColor = 'rgba(64, 24, 14, 0.22)';
      } else {
        topColor = 'rgba(58, 28, 92, 0.28)';
        bottomColor = 'rgba(30, 14, 58, 0.22)';
      }
    }
    ctx.save();
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, topColor);
    grad.addColorStop(1, bottomColor);
    ctx.fillStyle = grad;
    ctx.globalAlpha = 0.36;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  private drawDepthRuler(
    ctx: CanvasRenderingContext2D,
    height: number,
    camOffsetY: number,
    width: number,
  ): void {
    if (width < 460) {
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
      if (sy < 72 || sy > height - 48) {
        continue;
      }
      const isDaySky = m.y < 0 && m.y > -620;
      ctx.strokeStyle = isDaySky ? 'rgba(30, 48, 56, 0.38)' : 'rgba(244, 238, 226, 0.34)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(10, sy);
      ctx.lineTo(19, sy);
      ctx.stroke();

      // Subtle pill backing on surface marker & crisp halo for legibility over any terrain
      if (m.y === 0) {
        const tw = ctx.measureText(m.label).width;
        ctx.fillStyle = 'rgba(28, 22, 17, 0.72)';
        ctx.beginPath();
        ctx.roundRect(22, sy - 8, tw + 10, 16, 4);
        ctx.fill();
        ctx.fillStyle = '#F7F1E3';
        ctx.fillText(m.label, 27, sy + 0.5);
      } else {
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = isDaySky ? 'rgba(235, 244, 248, 0.75)' : 'rgba(18, 14, 10, 0.72)';
        ctx.strokeText(m.label, 25, sy);
        ctx.fillStyle = isDaySky ? 'rgba(28, 44, 52, 0.82)' : 'rgba(244, 238, 226, 0.72)';
        ctx.fillText(m.label, 25, sy);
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
    animSec: number,
  ): void {
    ctx.fillStyle = '#080D1A';
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.translate(0, camOffsetY);

    // 1. SINGLE SEAMLESS CONTINUOUS SKY GRADIENT (-2500 .. GROUND_Y)
    // Eliminates the ugly hard horizontal seam between sky tiers!
    if (viewTop < GROUND_Y + 20) {
      const skyTopY = -2500;
      const skyBottomY = GROUND_Y + 12;
      const skyGrad = ctx.createLinearGradient(0, skyTopY, 0, skyBottomY);
      skyGrad.addColorStop(0.0, '#060A16'); // Deep space (Tier 6)
      skyGrad.addColorStop(0.24, '#0B162F'); // Low orbit (Tier 5)
      skyGrad.addColorStop(0.42, '#142B54'); // Thermosphere (Tier 4)
      skyGrad.addColorStop(0.58, '#234C82'); // Stratosphere (Tier 3)
      skyGrad.addColorStop(0.73, '#4B86BD'); // Cloud altitude (Tier 2)
      skyGrad.addColorStop(0.87, '#82B9D6'); // Clear daylight sky (Tier 1)
      skyGrad.addColorStop(0.955, '#C4DDCE'); // Sunlit forest mist
      skyGrad.addColorStop(1.0, '#DDE6CD'); // Warm meadow horizon
      ctx.fillStyle = skyGrad;
      const drawTop = Math.max(skyTopY, viewTop - 40);
      const drawBottom = Math.min(skyBottomY, viewBottom + 40);
      if (drawBottom > drawTop) {
        ctx.fillRect(0, drawTop, width, drawBottom - drawTop);
      }
    }

    // Warm morning sun & gentle diagonal sunbeams in daylight sky
    if (viewTop < GROUND_Y && viewBottom > -620) {
      const sunX = centerX + Math.min(width * 0.28, 220);
      const sunY = -250;
      ctx.save();
      const sunHalo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 175);
      sunHalo.addColorStop(0, 'rgba(255, 250, 226, 0.85)');
      sunHalo.addColorStop(0.22, 'rgba(255, 240, 192, 0.36)');
      sunHalo.addColorStop(0.6, 'rgba(255, 232, 170, 0.08)');
      sunHalo.addColorStop(1, 'rgba(255, 232, 170, 0)');
      ctx.fillStyle = sunHalo;
      ctx.beginPath();
      ctx.arc(sunX, sunY, 175, 0, Math.PI * 2);
      ctx.fill();

      // Crisp warm sun disc
      ctx.fillStyle = 'rgba(255, 252, 236, 0.92)';
      ctx.beginPath();
      ctx.arc(sunX, sunY, 22, 0, Math.PI * 2);
      ctx.fill();

      // Subtle diagonal sunbeams filtering across the valley
      ctx.globalAlpha = 0.065 + Math.sin(animSec * 0.4) * 0.012;
      ctx.fillStyle = '#FFF6D6';
      for (let i = 0; i < 3; i += 1) {
        const bx = sunX - 30 - i * 110;
        ctx.beginPath();
        ctx.moveTo(bx, -480);
        ctx.lineTo(bx + 54, -480);
        ctx.lineTo(bx - 120, GROUND_Y);
        ctx.lineTo(bx - 195, GROUND_Y);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // Layered Painted Mountain Ridges & Distant Forest Silhouettes (Atmospheric Perspective)
    if (viewTop < GROUND_Y + 12 && viewBottom > -320) {
      // Far misty mountain ridge
      ctx.fillStyle = '#8FB2BE';
      ctx.beginPath();
      ctx.moveTo(0, GROUND_Y + 4);
      for (let x = 0; x <= width + 48; x += 48) {
        const ridge =
          Math.sin(x * 0.0065 + 0.5) * 44 +
          Math.cos(x * 0.015 + 1.2) * 20 +
          Math.sin(x * 0.031) * 7;
        ctx.lineTo(x, -92 + ridge);
      }
      ctx.lineTo(width, GROUND_Y + 4);
      ctx.closePath();
      ctx.fill();

      // Mid rolling blue-sage hills
      ctx.fillStyle = '#6A948A';
      ctx.beginPath();
      ctx.moveTo(0, GROUND_Y + 4);
      for (let x = 0; x <= width + 40; x += 40) {
        const hill = Math.sin(x * 0.009 + 2.3) * 28 + Math.cos(x * 0.022 + 0.4) * 12;
        ctx.lineTo(x, -52 + hill);
      }
      ctx.lineTo(width, GROUND_Y + 4);
      ctx.closePath();
      ctx.fill();

      // Near wooded hillside with subtle pine silhouettes
      ctx.fillStyle = '#477259';
      ctx.beginPath();
      ctx.moveTo(0, GROUND_Y + 4);
      for (let x = 0; x <= width + 24; x += 24) {
        const base = -22 + Math.sin(x * 0.013 + 4.1) * 12;
        const treeTip = ((Math.round(x / 24) * 37) % 11) > 4 ? -9 - ((x * 13) % 7) : 0;
        ctx.lineTo(x, base + treeTip);
      }
      ctx.lineTo(width, GROUND_Y + 4);
      ctx.closePath();
      ctx.fill();
    }

    // Painted Billowy Cumulus Clouds (Daylight & Cloud Tier)
    if (viewTop < -160 && viewBottom > -720) {
      const bands = getCloudBands();
      for (let idx = 0; idx < bands.length; idx += 1) {
        const band = bands[idx]!;
        // Spread clouds naturally from -260 up to -650
        const cloudY = idx < 2 ? -245 - idx * 55 : band.y;
        if (cloudY + band.height * 1.4 < viewTop || cloudY - band.height * 1.4 > viewBottom) {
          continue;
        }
        const drift =
          ((animSec * band.speed * 0.7 + (band.offsetX + 1) * width * 0.5) %
            (width + band.width * 1.8)) -
          band.width * 0.9;
        const rw = band.width * 0.44;
        const rh = band.height * 0.55;
        const alpha = idx < 2 ? 0.52 : game.run.canopyTier >= 2 ? 0.62 : 0.34;

        ctx.save();
        ctx.globalAlpha = alpha;
        // Soft cool cloud underside shadow
        ctx.fillStyle = '#A9C2D6';
        ctx.beginPath();
        ctx.ellipse(drift, cloudY + rh * 0.24, rw * 0.92, rh * 0.56, 0, 0, Math.PI * 2);
        ctx.fill();

        // Warm sunlit billowy cloud puffs
        ctx.fillStyle = '#FFFDF5';
        ctx.beginPath();
        ctx.ellipse(drift - rw * 0.44, cloudY + rh * 0.05, rw * 0.44, rh * 0.56, 0, 0, Math.PI * 2);
        ctx.ellipse(drift - rw * 0.06, cloudY - rh * 0.22, rw * 0.52, rh * 0.76, 0, 0, Math.PI * 2);
        ctx.ellipse(drift + rw * 0.38, cloudY - rh * 0.02, rw * 0.44, rh * 0.62, 0, 0, Math.PI * 2);
        ctx.ellipse(drift, cloudY + rh * 0.14, rw * 0.84, rh * 0.48, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // Tier 3 Subtle Aurora Ribbons (Stratosphere)
    if (viewTop < -680 && viewBottom > -1060) {
      ctx.save();
      for (let i = 0; i < 3; i += 1) {
        const yBase = -780 - i * 82;
        ctx.strokeStyle =
          i % 2 === 0 ? 'rgba(92, 196, 168, 0.14)' : 'rgba(130, 164, 224, 0.14)';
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

    // Realistic Crisp Starfield (Tiers 3–6)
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

    // Tier 5 Realistic Curved Planetary Atmospheric Horizon Arc
    if (viewTop < -1320 && viewBottom > -1760) {
      ctx.save();
      ctx.strokeStyle = 'rgba(148, 206, 242, 0.28)';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(centerX, -960, 630, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 238, 196, 0.38)';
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

    // 2. CONTINUOUS STRATIFIED UNDERGROUND GEOLOGY (0 .. 4550)
    if (viewBottom > GROUND_Y - 10) {
      const soilTop = Math.max(GROUND_Y, viewTop - 40);
      const soilBottom = Math.min(4550, viewBottom + 40);
      if (soilBottom > soilTop) {
        const b1 = getBiomeBoundaryY(1);
        const b2 = getBiomeBoundaryY(2);
        const b3 = getBiomeBoundaryY(3);
        const b4 = getBiomeBoundaryY(4);
        const b5 = getBiomeBoundaryY(5);
        const maxD = 4550;

        const earthGrad = ctx.createLinearGradient(0, GROUND_Y, 0, maxD);
        earthGrad.addColorStop(0.0, '#553D29'); // Rich topsoil
        earthGrad.addColorStop(0.04, '#473221');
        earthGrad.addColorStop((b1 - 40) / maxD, '#342317'); // Deep loam
        earthGrad.addColorStop((b1 + 50) / maxD, '#2C313D'); // Gruta Micelial
        earthGrad.addColorStop((b2 - 40) / maxD, '#222735');
        earthGrad.addColorStop((b2 + 50) / maxD, '#1C3947'); // Aquífero Cristalino
        earthGrad.addColorStop((b3 - 40) / maxD, '#142C3A');
        earthGrad.addColorStop((b3 + 50) / maxD, '#2F1F1B'); // Veios de Magma
        earthGrad.addColorStop((b4 - 40) / maxD, '#422219');
        earthGrad.addColorStop((b4 + 50) / maxD, '#252038'); // Manto Etéreo
        earthGrad.addColorStop((b5 - 40) / maxD, '#2C2346');
        earthGrad.addColorStop((b5 + 50) / maxD, '#151424'); // Fissura Cósmica
        earthGrad.addColorStop(1.0, '#1C162E');

        ctx.fillStyle = earthGrad;
        ctx.fillRect(0, soilTop, width, soilBottom - soilTop);

        // Procedural organic soil grain texture overlay
        if (this.soilPattern) {
          ctx.fillStyle = this.soilPattern;
          ctx.fillRect(0, soilTop, width, soilBottom - soilTop);
        }

        // Subtle horizontal geological sedimentary bands
        ctx.save();
        for (let y = Math.floor(soilTop / 85) * 85; y < soilBottom; y += 85) {
          if (y < GROUND_Y + 34) continue;
          ctx.strokeStyle = y < b1 ? 'rgba(130, 96, 66, 0.14)' : 'rgba(220, 232, 245, 0.05)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(0, y);
          for (let x = 0; x <= width; x += 64) {
            const wave = Math.sin(x * 0.012 + y * 0.025) * 7;
            ctx.lineTo(x, y + wave);
          }
          ctx.stroke();
        }
        ctx.restore();

        // Embedded pebbles, quartz crystals & magma embers
        ctx.save();
        for (const d of SOIL_DETAILS) {
          if (d.y < soilTop - 20 || d.y > soilBottom + 20) continue;
          const dx = (d.xFrac * 0.48 + 0.5) * width;
          ctx.save();
          ctx.translate(dx, d.y);
          ctx.rotate(d.rot);
          if (d.kind === 'pebble') {
            ctx.fillStyle =
              d.tone > 0.5 ? 'rgba(148, 126, 102, 0.24)' : 'rgba(26, 18, 12, 0.34)';
            ctx.beginPath();
            ctx.ellipse(0, 0, d.rx, d.ry, 0, 0, Math.PI * 2);
            ctx.fill();
            // Tiny top specular edge on pebble
            ctx.fillStyle = 'rgba(255, 244, 224, 0.09)';
            ctx.beginPath();
            ctx.ellipse(-d.rx * 0.2, -d.ry * 0.25, d.rx * 0.55, d.ry * 0.35, 0, 0, Math.PI * 2);
            ctx.fill();
          } else if (d.kind === 'crystal') {
            ctx.fillStyle = 'rgba(134, 210, 236, 0.28)';
            ctx.beginPath();
            ctx.moveTo(0, -d.ry);
            ctx.lineTo(d.rx, 0);
            ctx.lineTo(0, d.ry);
            ctx.lineTo(-d.rx, 0);
            ctx.closePath();
            ctx.fill();
          } else if (d.kind === 'ember') {
            ctx.fillStyle = 'rgba(232, 124, 52, 0.36)';
            ctx.beginPath();
            ctx.ellipse(0, 0, d.rx * 1.4, d.ry * 0.7, 0, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.fillStyle = 'rgba(24, 16, 10, 0.25)';
            ctx.beginPath();
            ctx.arc(0, 0, d.rx * 0.6, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
        ctx.restore();
      }
    }

    // Subtle soft side framing vignette (very gentle in daylight, richer underground)
    if (viewBottom > GROUND_Y) {
      const vigTop = Math.max(GROUND_Y, viewTop);
      const vignette = ctx.createLinearGradient(0, vigTop, width, vigTop);
      vignette.addColorStop(0, 'rgba(14, 10, 8, 0.36)');
      vignette.addColorStop(0.18, 'rgba(14, 10, 8, 0)');
      vignette.addColorStop(0.82, 'rgba(14, 10, 8, 0)');
      vignette.addColorStop(1, 'rgba(14, 10, 8, 0.36)');
      ctx.fillStyle = vignette;
      ctx.fillRect(0, vigTop, width, viewBottom - vigTop);
    }

    ctx.restore();
  }

  private drawGroundLine(
    ctx: CanvasRenderingContext2D,
    width: number,
    flow: FlowSnapshot,
    animSec: number,
  ): void {
    const halfW = width * 0.5 + 48;

    // Soft tree canopy shadow cast on the meadow around the trunk
    ctx.save();
    ctx.fillStyle = 'rgba(26, 46, 22, 0.22)';
    ctx.beginPath();
    ctx.ellipse(0, GROUND_Y - 2, 118, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Organic wavy topsoil transition directly beneath the grass turf (eliminates straight horizontal seam)
    ctx.fillStyle = '#553D29';
    ctx.beginPath();
    ctx.moveTo(-halfW, GROUND_Y + 26);
    for (let x = -halfW; x <= halfW; x += 24) {
      ctx.lineTo(x, groundMoundY(x) + 3);
    }
    ctx.lineTo(halfW, GROUND_Y + 26);
    ctx.closePath();
    ctx.fill();

    // Lush layered meadow grass turf with gently waving bottom lip
    const turfGrad = ctx.createLinearGradient(0, GROUND_Y - 20, 0, GROUND_Y + 14);
    turfGrad.addColorStop(0, '#6AA64F');
    turfGrad.addColorStop(0.55, '#4A823C');
    turfGrad.addColorStop(1, '#36602C');
    ctx.fillStyle = turfGrad;
    ctx.beginPath();
    for (let x = -halfW; x <= halfW; x += 24) {
      const y = groundMoundY(x);
      if (x === -halfW) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    for (let x = halfW; x >= -halfW; x -= 24) {
      const lip = groundMoundY(x) + 9 + Math.sin(x * 0.055) * 2.5;
      ctx.lineTo(x, lip);
    }
    ctx.closePath();
    ctx.fill();

    // Subtle sunlit top rim of the grass hill
    ctx.strokeStyle = flow.isHarmonicResonance
      ? 'rgba(246, 214, 110, 0.78)'
      : 'rgba(150, 206, 108, 0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = -halfW; x <= halfW; x += 24) {
      const y = groundMoundY(x);
      if (x === -halfW) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Individual painted grass tufts & small meadow wildflowers
    ctx.save();
    ctx.lineCap = 'round';
    for (const tuft of GRASS_TUFTS) {
      if (Math.abs(tuft.x) > halfW - 10) continue;
      const baseY = groundMoundY(tuft.x) + 1;
      const sway = Math.sin(animSec * 1.6 + tuft.x * 0.05) * 1.6;
      ctx.strokeStyle = '#3C6E31';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(tuft.x, baseY);
      ctx.quadraticCurveTo(
        tuft.x + tuft.lean * 0.5,
        baseY - tuft.h * 0.6,
        tuft.x + tuft.lean + sway,
        baseY - tuft.h,
      );
      ctx.stroke();

      ctx.strokeStyle = '#6BA64E';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(tuft.x + 2, baseY);
      ctx.quadraticCurveTo(
        tuft.x + 2 - tuft.lean * 0.3,
        baseY - tuft.h * 0.5,
        tuft.x + 3 - tuft.lean * 0.5 + sway,
        baseY - tuft.h * 0.8,
      );
      ctx.stroke();

      if (tuft.flower > 0) {
        ctx.fillStyle = tuft.flower === 1 ? '#FFF8DB' : '#F6CA5E';
        ctx.beginPath();
        ctx.arc(tuft.x + tuft.lean + sway, baseY - tuft.h - 1, 2.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Two small mossy garden stones resting near the tree roots
    const stones = [
      { x: -64, rx: 11, ry: 6 },
      { x: 78, rx: 9, ry: 5 },
    ];
    for (const st of stones) {
      const sy = groundMoundY(st.x) + 2;
      ctx.fillStyle = '#6B675E';
      ctx.beginPath();
      ctx.ellipse(st.x, sy, st.rx, st.ry, -0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8F8B80';
      ctx.beginPath();
      ctx.ellipse(st.x - 2, sy - 1.5, st.rx * 0.62, st.ry * 0.5, -0.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawTrunkCollarGrass(
    ctx: CanvasRenderingContext2D,
    trunkHalfW: number,
    animSec: number,
  ): void {
    const baseY = groundMoundY(0) + 3;
    const collarW = trunkHalfW * 1.55;
    ctx.save();
    // Soft grass lip hugging the trunk base
    ctx.fillStyle = '#3F7334';
    ctx.beginPath();
    ctx.ellipse(0, baseY + 1, collarW, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Foreground swaying grass blades right in front of the root flare
    ctx.lineCap = 'round';
    const blades = [-1.1, -0.7, -0.25, 0.2, 0.65, 1.05];
    for (let i = 0; i < blades.length; i += 1) {
      const bx = blades[i]! * trunkHalfW;
      const h = 7 + (i % 3) * 3;
      const sway = Math.sin(animSec * 1.7 + i * 1.3) * 1.4;
      ctx.strokeStyle = i % 2 === 0 ? '#5C9846' : '#3E7033';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(bx, baseY + 3);
      ctx.quadraticCurveTo(bx + sway * 0.5, baseY - h * 0.4, bx + (i % 2 === 0 ? 3 : -3) + sway, baseY - h);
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
        // Geological bedrock slab barrier
        ctx.fillStyle = 'rgba(26, 20, 16, 0.72)';
        ctx.fillRect(-halfW, by - 11, halfW * 2, 22);

        // Stratified rocky edge lines
        ctx.strokeStyle = barrier.accentColor;
        ctx.globalAlpha = 0.55 + pulse * 0.3;
        ctx.lineWidth = 2;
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
          'rgba(34, 26, 20, 0.94)',
          barrier.accentColor,
        );
      } else {
        ctx.strokeStyle = `${nextBiome.accentSecondary}55`;
        ctx.lineWidth = 1.4;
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
        ctx.fillStyle = `${nextBiome.particleColor}CC`;
        ctx.fillText(t(nextBiome.nameKey).toUpperCase(), Math.min(halfW - 44, 240), by - 11);
      }
      ctx.restore();
    }
  }

  private drawRootBranches(
    ctx: CanvasRenderingContext2D,
    game: GameState,
    viewTop: number,
    viewBottom: number,
    animSec: number,
  ): void {
    for (let id = 1; id <= MAX_ROOT_NODE; id += 1) {
      const node = game.run.roots[id];
      const prevUnlocked = id === 1 || Boolean(game.run.roots[id - 1]?.unlocked);
      if (!node || (!node.unlocked && !prevUnlocked)) {
        continue;
      }

      const geom = getRootGeometry(id);
      if (geom.y + 125 < viewTop || geom.y - 95 > viewBottom) {
        continue;
      }

      const biome = getBiomeById(geom.biomeId);

      if (!node.unlocked) {
        // Subtle dormant root outline waiting to be unlocked
        ctx.save();
        ctx.globalAlpha = 0.28;
        ctx.strokeStyle = '#7D6652';
        ctx.lineCap = 'round';
        ctx.setLineDash([5, 6]);
        for (const branch of geom.branches) {
          ctx.lineWidth = 3;
          strokeBezier(ctx, branch.main);
        }
        ctx.setLineDash([]);
        ctx.restore();
        continue;
      }

      const levelGrowth = Math.min(1, 0.25 + node.level / 40);
      const visibleSubs = Math.min(4, Math.max(1, Math.ceil(node.level / 4) + 1));

      ctx.save();
      ctx.lineCap = 'round';
      for (const branch of geom.branches) {
        const startW = branch.main.width + 2.2 + levelGrowth * 2.6;
        const endW = 1.6 + levelGrowth * 0.8;

        // Soft soil drop-shadow under root
        ctx.strokeStyle = 'rgba(14, 9, 6, 0.45)';
        ctx.save();
        ctx.translate(0, 2.5);
        strokeTaperedBezier(ctx, branch.main, startW + 1, endW + 0.6, 6);
        ctx.restore();

        // Dark woody root bark body
        ctx.strokeStyle = '#4B3220';
        strokeTaperedBezier(ctx, branch.main, startW, endW, 7);

        // Warm lit bark core
        ctx.strokeStyle = '#6E4C34';
        strokeTaperedBezier(ctx, branch.main, startW * 0.56, endW * 0.55, 6);

        // Living nutrient sap thread inside the root
        ctx.strokeStyle = biome.accentSecondary;
        ctx.globalAlpha = 0.42 + levelGrowth * 0.34;
        strokeTaperedBezier(ctx, branch.main, 1.8 + levelGrowth * 0.9, 0.8, 5);
        ctx.globalAlpha = 1;

        // Secondary tapering rootlets
        for (let s = 0; s < visibleSubs && s < branch.subBranches.length; s += 1) {
          const sub = branch.subBranches[s]!;
          ctx.strokeStyle = '#462F1E';
          strokeTaperedBezier(ctx, sub, sub.width + 1.2, 0.9, 4);

          ctx.strokeStyle = biome.accentSecondary;
          ctx.globalAlpha = 0.5;
          strokeTaperedBezier(ctx, sub, 1.1, 0.6, 4);
          ctx.globalAlpha = 1;
        }
      }
      ctx.restore();

      // Delicate glowing nutrient root tips / mycorrhizal nodules
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const branch of geom.branches) {
        for (let n = 0; n < branch.nodules.length; n += 1) {
          if (n >= visibleSubs && n < 4) {
            continue;
          }
          const nod = branch.nodules[n]!;
          const shimmer = 0.55 + Math.sin(animSec * 2.8 + nod.phase) * 0.35;
          this.glowCache.drawGlow(
            ctx,
            biome.glowKey,
            nod.x,
            nod.y,
            nod.radius * 2.4,
            shimmer * (0.36 + levelGrowth * 0.32),
          );
        }
      }
      ctx.restore();
    }
  }

  private drawRootNodeMarkers(
    ctx: CanvasRenderingContext2D,
    game: GameState,
    flow: FlowSnapshot,
    viewTop: number,
    viewBottom: number,
    animSec: number,
  ): void {
    const pulse = 0.72 + Math.sin(animSec * 2.8) * 0.28;
    const rootsBottleneck = flow.bottleneck === 'roots' && !flow.isHarmonicResonance;
    const notation = game.settings.notation;

    for (let id = 1; id <= MAX_ROOT_NODE; id += 1) {
      const node = game.run.roots[id];
      const prevUnlocked = id === 1 || Boolean(game.run.roots[id - 1]?.unlocked);
      if (!node || (!node.unlocked && !prevUnlocked)) {
        continue;
      }

      const geom = getRootGeometry(id);
      if (geom.y + 85 < viewTop || geom.y - 85 > viewBottom) {
        continue;
      }

      const biome = getBiomeById(geom.biomeId);
      const meta = getRootNodeMeta(id);
      const isHovered = this.hoveredTarget?.kind === 'root' && this.hoveredTarget.rootId === id;

      if (!node.unlocked) {
        ctx.save();
        ctx.fillStyle = 'rgba(30, 24, 18, 0.88)';
        ctx.strokeStyle = 'rgba(205, 190, 165, 0.55)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.arc(0, geom.y, 17, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = '#D7CBB6';
        ctx.font = `700 10px ${FONT_UI}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`#${id}`, 0, geom.y);

        if (meta) {
          this.drawSideTag(
            ctx,
            26,
            geom.y,
            `${t(meta.nameKey)} · ${meta.depthMeters}m`,
            '#C8BBA6',
            'rgba(28, 22, 17, 0.78)',
            'rgba(205, 190, 165, 0.3)',
          );
        }
        ctx.restore();
        continue;
      }

      // Soft highlight glow for bottleneck or hovered node
      if (rootsBottleneck || isHovered) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        this.glowCache.drawGlow(
          ctx,
          isHovered ? 'lumen' : 'emerald',
          0,
          geom.y,
          isHovered ? 38 : 34 * (0.9 + pulse * 0.14),
          isHovered ? 0.55 : 0.42 * pulse,
        );
        ctx.restore();
      }

      const progress = getMilestoneProgress(node.level);
      ctx.save();
      // Outer warm wooden ring
      ctx.fillStyle = '#241C16';
      ctx.beginPath();
      ctx.arc(0, geom.y, 19.5, 0, Math.PI * 2);
      ctx.fill();

      // Track
      ctx.strokeStyle = 'rgba(244, 236, 222, 0.18)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, geom.y, 18, 0, Math.PI * 2);
      ctx.stroke();

      // Milestone progress arc
      ctx.strokeStyle = isHovered ? '#F5C451' : rootsBottleneck ? '#7AC986' : biome.accentSecondary;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(
        0,
        geom.y,
        18,
        -Math.PI / 2,
        -Math.PI / 2 + Math.PI * 2 * Math.max(0.06, progress.ratio),
      );
      ctx.stroke();

      // Label inside circle
      ctx.font = `700 11px ${FONT_UI}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#FCF9F2';
      ctx.fillText(`R${id}`, 0, geom.y - 4.5);

      ctx.font = `600 9px ${FONT_UI}`;
      ctx.fillStyle = '#E6D9C2';
      ctx.fillText(`Nv ${node.level}`, 0, geom.y + 7.5);
      ctx.restore();

      // Clear side tag explaining what this root is (compact on mobile so it never clips)
      if (meta && this.cssWidth >= 320) {
        const isCompact = this.cssWidth < 460;
        const label = isCompact
          ? id === 1 && rootsBottleneck
            ? `Raiz #1 · ${meta.depthMeters}m`
            : `Raiz #${id} · ${meta.depthMeters}m`
          : id === 1 && rootsBottleneck
            ? `Raiz #1 · ${meta.depthMeters}m (Gargalo)`
            : `${t(meta.nameKey)} · ${meta.depthMeters}m`;
        this.drawSideTag(
          ctx,
          26,
          geom.y,
          label,
          id === 1 && rootsBottleneck ? '#FCE29A' : '#EFE7D8',
          'rgba(30, 24, 18, 0.88)',
          id === 1 && rootsBottleneck ? '#D99520' : `${biome.accentSecondary}88`,
        );
      }

      // Assigned Biome Guardian badge on left side of first root of each biome
      if ((id - 1) % 5 === 0) {
        const gId = game.meta.assignedGuardians.roots[geom.biomeId];
        if (gId) {
          const gDef = getGuardianDefinition(gId);
          if (gDef) {
            this.drawGuardianCrest(ctx, -32, geom.y, gDef.accent, t(gDef.nameKey).slice(0, 2));
          }
        }
      }

      void notation;
    }
  }

  private drawTrunkAndVeins(
    ctx: CanvasRenderingContext2D,
    game: GameState,
    flow: FlowSnapshot,
    symphonyTier: 0 | 2 | 3,
    bottomY: number,
    topY: number,
    halfW: number,
    animSec: number,
  ): void {
    const pulse = 0.72 + Math.sin(animSec * 2.4) * 0.28;
    const isHarmonic = flow.isHarmonicResonance;
    const trunkBottleneck = flow.bottleneck === 'trunk' && !isHarmonic;

    // Gentle sunlit/harmonic aura around trunk when Harmonic Resonance or Symphony is active
    if (isHarmonic || symphonyTier >= 2) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const gradAura = ctx.createLinearGradient(0, bottomY, 0, topY);
      if (symphonyTier === 3) {
        gradAura.addColorStop(0, 'rgba(104, 184, 122, 0.14)');
        gradAura.addColorStop(0.5, `rgba(235, 186, 68, ${(0.24 * pulse).toFixed(3)})`);
        gradAura.addColorStop(1, 'rgba(209, 126, 164, 0.18)');
      } else {
        gradAura.addColorStop(0, 'rgba(104, 184, 122, 0.08)');
        gradAura.addColorStop(
          0.5,
          `rgba(235, 186, 68, ${((symphonyTier === 2 ? 0.2 : 0.14) * pulse).toFixed(3)})`,
        );
        gradAura.addColorStop(1, 'rgba(150, 200, 110, 0.1)');
      }
      ctx.fillStyle = gradAura;
      const auraW = symphonyTier >= 2 ? halfW * 3.0 : halfW * 2.3;
      ctx.fillRect(-auraW, topY, auraW * 2, bottomY - topY);
      ctx.restore();
    }

    const topHalfW = halfW * 0.56;
    const midHalfW = halfW * 0.88;
    const collarHalfW = halfW * 1.46;
    const taprootHalfW = halfW * 0.44;

    // 3D cylindrical sunlit wood bark shading (sun is to the right)
    const barkGrad = ctx.createLinearGradient(-collarHalfW, 0, collarHalfW, 0);
    barkGrad.addColorStop(0.0, '#26180F');
    barkGrad.addColorStop(0.24, '#442C1C');
    barkGrad.addColorStop(0.54, '#63422B');
    barkGrad.addColorStop(0.8, '#7A5438');
    barkGrad.addColorStop(0.94, '#503421');
    barkGrad.addColorStop(1.0, '#2D1C12');

    // Smooth, organic trunk & flared buttress root collar tapering into taproot (NO sharp polygon diamond!)
    ctx.save();
    ctx.fillStyle = barkGrad;
    ctx.beginPath();
    ctx.moveTo(-topHalfW, topY);
    // Upper trunk smoothly widening down to the flared ground collar
    ctx.bezierCurveTo(
      -midHalfW * 0.82,
      topY + (GROUND_Y - topY) * 0.48,
      -midHalfW * 0.96,
      GROUND_Y - 26,
      -collarHalfW,
      GROUND_Y + 12,
    );
    // Smooth curve tucking cleanly under the surface into the deep taproot
    ctx.bezierCurveTo(
      -collarHalfW * 0.78,
      GROUND_Y + 46,
      -halfW * 0.64,
      GROUND_Y + 86,
      -taprootHalfW,
      bottomY,
    );
    // Rounded taproot tip
    ctx.quadraticCurveTo(0, bottomY + 14, taprootHalfW, bottomY);
    // Right side mirroring back up to the crown
    ctx.bezierCurveTo(
      halfW * 0.64,
      GROUND_Y + 86,
      collarHalfW * 0.78,
      GROUND_Y + 46,
      collarHalfW,
      GROUND_Y + 12,
    );
    ctx.bezierCurveTo(
      midHalfW * 0.96,
      GROUND_Y - 26,
      midHalfW * 0.82,
      topY + (GROUND_Y - topY) * 0.48,
      topHalfW,
      topY,
    );
    ctx.closePath();
    ctx.fill();

    // Clip inside trunk to paint realistic vertical bark grain fissures & living xylem vessels
    ctx.save();
    ctx.clip();

    // Bark vertical ridges & natural wood texture
    ctx.strokeStyle = 'rgba(26, 15, 9, 0.36)';
    ctx.lineWidth = 1.6;
    for (let r = -3; r <= 3; r += 1) {
      const offset = r * (halfW * 0.26);
      ctx.beginPath();
      for (let y = topY; y <= bottomY; y += 36) {
        const wave = Math.sin(y * 0.022 + r * 1.7) * 2.4;
        const flare = Math.exp(-((y - GROUND_Y) * (y - GROUND_Y)) / (55 * 55)) * 0.35 + 1;
        const x = offset * flare + wave;
        if (y === topY) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // Warm sunlit bark edge highlight on right side
    ctx.strokeStyle = 'rgba(240, 206, 154, 0.16)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(topHalfW - 2, topY);
    ctx.bezierCurveTo(
      midHalfW * 0.8,
      topY + (GROUND_Y - topY) * 0.48,
      midHalfW * 0.92,
      GROUND_Y - 26,
      collarHalfW - 4,
      GROUND_Y + 10,
    );
    ctx.stroke();

    // Subtle living sap channels carved naturally within the trunk
    const veinCount = Math.min(
      5,
      Math.max(3, 2 + Math.floor(game.run.trunkLevel / 12) + Math.min(2, game.run.canopyTier)),
    );
    ctx.lineCap = 'round';
    for (let v = 0; v < veinCount; v += 1) {
      const normalized = veinCount === 1 ? 0 : (v / (veinCount - 1)) * 2 - 1;
      ctx.beginPath();
      const steps = 26;
      for (let s = 0; s <= steps; s += 1) {
        const tVal = s / steps;
        const sway = Math.sin(tVal * Math.PI * 3 + v * 1.35) * (halfW * 0.16);
        const taper = 1 - tVal * 0.28;
        const x = normalized * halfW * 0.5 * taper + sway;
        const y = bottomY + (topY - bottomY) * tVal;
        if (s === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle =
        symphonyTier >= 2
          ? 'rgba(250, 224, 130, 0.48)'
          : isHarmonic
            ? 'rgba(242, 202, 88, 0.36)'
            : trunkBottleneck
              ? 'rgba(232, 138, 46, 0.42)'
              : 'rgba(122, 204, 146, 0.28)';
      ctx.lineWidth = 2.4;
      ctx.stroke();
    }
    ctx.restore();

    // Crisp subtle bark silhouette contour
    ctx.strokeStyle =
      symphonyTier >= 2
        ? 'rgba(246, 214, 110, 0.65)'
        : isHarmonic
          ? 'rgba(232, 186, 72, 0.48)'
          : 'rgba(28, 17, 10, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();

    // Subtle subterranean sap pressure glow at the root collar
    const subRatio = flow.subBufferCap.gt(0)
      ? Math.min(1, game.run.rawSapBuffer.div(flow.subBufferCap).toNumber())
      : 0;
    if (trunkBottleneck || subRatio > 0.15) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      this.glowCache.drawGlow(
        ctx,
        trunkBottleneck ? 'amber' : 'sap',
        0,
        GROUND_Y + 34,
        28 + (trunkBottleneck ? 14 * pulse : subRatio * 12),
        trunkBottleneck ? 0.52 * pulse : 0.22 + subRatio * 0.2,
      );
      ctx.restore();
    }
  }

  private drawTrunkMarker(
    ctx: CanvasRenderingContext2D,
    game: GameState,
    flow: FlowSnapshot,
    symphonyTier: 0 | 2 | 3,
    animSec: number,
  ): void {
    const isHarmonic = flow.isHarmonicResonance;
    const trunkBottleneck = flow.bottleneck === 'trunk' && !isHarmonic;
    const isHovered = this.hoveredTarget?.kind === 'trunk';
    const y = -56;

    ctx.save();
    if (isHovered) {
      ctx.globalCompositeOperation = 'lighter';
      this.glowCache.drawGlow(ctx, 'lumen', 0, y, 42, 0.4);
      ctx.restore();
      ctx.save();
    }

    const accent = isHovered
      ? '#F5C451'
      : trunkBottleneck
        ? '#E89238'
        : isHarmonic
          ? '#E5B23A'
          : '#8CC999';
    this.drawWorldPlaque(
      ctx,
      0,
      y,
      `Tronco · Nv ${game.run.trunkLevel}`,
      '#FCF9F2',
      'rgba(34, 26, 20, 0.90)',
      accent,
    );

    // Trunk Guardian badge cleanly to the right of the plaque
    const trunkGId = game.meta.assignedGuardians.trunk[0];
    if (trunkGId) {
      const gDef = getGuardianDefinition(trunkGId);
      if (gDef) {
        this.drawGuardianCrest(ctx, 74, y, gDef.accent, t(gDef.nameKey).slice(0, 2));
      }
    }

    // Status callout positioned cleanly with ZERO overlap with trunk plaque (-56) or ground (0)
    if (trunkBottleneck) {
      this.drawWorldPlaque(
        ctx,
        0,
        GROUND_Y + 46,
        'Tronco sobrecarregado · Clique para pulsar',
        '#FDE5B8',
        'rgba(66, 36, 12, 0.94)',
        '#E69238',
      );
    } else if (symphonyTier >= 2) {
      this.drawWorldPlaque(
        ctx,
        0,
        -92,
        symphonyTier === 3 ? 'Sinfonia Completa +150%' : 'Dueto Harmônico +50%',
        '#FFF2B8',
        'rgba(46, 30, 62, 0.92)',
        '#E5B23A',
      );
    } else if (isHarmonic) {
      const bonusPct = Math.round(flow.harmonicMultiplier.sub(1).mul(100).toNumber());
      this.drawWorldPlaque(
        ctx,
        0,
        -92,
        `Ressonância Harmônica +${bonusPct}%`,
        '#FFF3C2',
        'rgba(48, 36, 14, 0.92)',
        '#E5B23A',
      );
    }
    void animSec;
    ctx.restore();
  }

  private drawCanopyAndSkyBarriers(
    ctx: CanvasRenderingContext2D,
    width: number,
    game: GameState,
    flow: FlowSnapshot,
    viewTop: number,
    viewBottom: number,
    animSec: number,
  ): void {
    const isCanopyBottleneck = flow.bottleneck === 'canopy' && !flow.isHarmonicResonance;
    const isHovered = this.hoveredTarget?.kind === 'canopy';

    for (let tier = 1; tier <= 6; tier += 1) {
      if (tier > game.run.canopyTier) {
        break;
      }
      const ty = getCanopyTierY(tier);
      if (ty + 240 < viewTop || ty - 240 > viewBottom) {
        continue;
      }
      const geom = getCanopyGeometry(tier as 1 | 2 | 3 | 4 | 5 | 6);
      const pal = TIER_FOLIAGE_PALETTES[tier - 1]!;

      // 1. Sturdy tapering wooden boughs extending into the crown
      ctx.save();
      ctx.lineCap = 'round';
      for (const branch of geom.branches) {
        ctx.strokeStyle = '#3B2516';
        strokeTaperedBezier(ctx, branch, branch.width + 2.4, 2.2, 6);
        ctx.strokeStyle = '#62412A';
        strokeTaperedBezier(ctx, branch, branch.width * 0.52, 1.1, 5);
      }
      ctx.restore();

      // 2. Painterly 3-Tone Multi-Layered Scalloped Foliage (ZERO wireframe ellipses!)
      // Pass A: Deep shaded underside foliage puffs
      for (let cIdx = 0; cIdx < geom.clusters.length; cIdx += 1) {
        const c = geom.clusters[cIdx]!;
        const sway =
          Math.sin(animSec * 1.15 + c.phase) * (game.settings.reducedMotion ? 0 : 2.2);
        this.drawFoliageCluster(
          ctx,
          c.x + sway - 3,
          c.y + 6,
          c.rx * 0.98,
          c.ry * 0.96,
          c.phase,
          pal.shadow,
        );
      }

      // Pass B: Rich lush midtone leaf volume
      for (let cIdx = 0; cIdx < geom.clusters.length; cIdx += 1) {
        const c = geom.clusters[cIdx]!;
        const sway =
          Math.sin(animSec * 1.15 + c.phase) * (game.settings.reducedMotion ? 0 : 2.6);
        this.drawFoliageCluster(
          ctx,
          c.x + sway,
          c.y,
          c.rx * 0.94,
          c.ry * 0.92,
          c.phase + 0.4,
          pal.mid,
        );
      }

      // Pass C: Warm sunlit upper-right crown tufts
      for (let cIdx = 0; cIdx < geom.clusters.length; cIdx += 1) {
        const c = geom.clusters[cIdx]!;
        const sway =
          Math.sin(animSec * 1.15 + c.phase) * (game.settings.reducedMotion ? 0 : 3.0);
        this.drawFoliageCluster(
          ctx,
          c.x + sway + c.rx * 0.14,
          c.y - c.ry * 0.24,
          c.rx * 0.68,
          c.ry * 0.62,
          c.phase + 1.1,
          pal.light,
        );

        // Crisp warm sun-kissed rim highlight on top edge
        ctx.save();
        ctx.fillStyle = pal.rim;
        ctx.globalAlpha = 0.55;
        ctx.beginPath();
        ctx.ellipse(
          c.x + sway + c.rx * 0.18,
          c.y - c.ry * 0.42,
          c.rx * 0.34,
          c.ry * 0.24,
          -0.12,
          0,
          Math.PI * 2,
        );
        ctx.fill();
        ctx.restore();
      }

      // 3. Delicate Luminous Blossoms & Dew Fruits nestled inside the leaves
      ctx.save();
      for (const bloom of geom.blooms) {
        const bPulse = 0.72 + Math.sin(animSec * 2.5 + bloom.phase) * 0.28;
        const sway =
          Math.sin(animSec * 1.15 + bloom.phase) * (game.settings.reducedMotion ? 0 : 2.5);
        const bx = bloom.x + sway;
        const by = bloom.y;

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        this.glowCache.drawGlow(
          ctx,
          bloom.isDewFruit ? (tier >= 5 ? 'starGold' : 'dew') : 'lumen',
          bx,
          by,
          bloom.radius * 3.1,
          bPulse * 0.6,
        );
        ctx.restore();

        // Crisp blossom/dew core
        ctx.fillStyle = bloom.isDewFruit ? '#D8F3FF' : pal.blossom;
        ctx.beginPath();
        ctx.arc(bx, by, bloom.radius * 0.85, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(bx - 1, by - 1, bloom.radius * 0.34, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Subtle hover or bottleneck highlight halo
      if ((isHovered || isCanopyBottleneck) && tier === game.run.canopyTier) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        this.glowCache.drawGlow(
          ctx,
          isCanopyBottleneck ? 'dew' : 'lumen',
          0,
          ty - 32,
          120,
          0.22,
        );
        ctx.restore();
      }
    }

    // Sky Barriers (1..5) — Clean altitude threshold markers
    const halfW = width * 0.5 + 40;
    for (const barrier of SKY_BARRIERS) {
      const sy = getSkyBarrierY(barrier.id);
      if (sy + 60 < viewTop || sy - 60 > viewBottom) {
        continue;
      }
      const broken =
        game.run.brokenSkyBarriers.includes(barrier.id) ||
        game.run.canopyTier >= barrier.gatesCanopyTier;
      const targetMeta = getCanopyTierMeta(barrier.gatesCanopyTier);

      if (!broken) {
        ctx.save();
        const span = Math.min(halfW - 24, 240);
        const isLightSky = sy > -560;
        ctx.strokeStyle = isLightSky ? 'rgba(42, 58, 72, 0.45)' : 'rgba(246, 224, 160, 0.48)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(-span, sy);
        ctx.lineTo(span, sy);
        ctx.stroke();
        ctx.setLineDash([]);

        this.drawWorldPlaque(
          ctx,
          0,
          sy,
          `Barreira · ${t(barrier.nameKey)} → ${t(targetMeta.nameKey)}`,
          '#FDE8B2',
          'rgba(32, 26, 20, 0.90)',
          barrier.accentColor,
        );
        ctx.restore();
      }
    }
  }

  /** Renders a lush, organic scalloped foliage cluster out of deterministic overlapping leaf puffs */
  private drawFoliageCluster(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    seedPhase: number,
    fill: string,
  ): void {
    ctx.save();
    ctx.fillStyle = fill;
    ctx.beginPath();
    // Core oval
    ctx.ellipse(cx, cy, rx * 0.82, ry * 0.78, 0, 0, Math.PI * 2);
    // 6 organic scalloped crown lobes around the perimeter
    const lobeCount = 6;
    for (let i = 0; i < lobeCount; i += 1) {
      const ang = (i / lobeCount) * Math.PI * 2 + seedPhase * 0.35;
      const distX = Math.cos(ang) * rx * 0.56;
      const distY = Math.sin(ang) * ry * 0.52;
      const puffR = (0.38 + ((i * 19 + Math.floor(seedPhase * 10)) % 7) * 0.025) * Math.min(rx, ry * 1.45);
      ctx.moveTo(cx + distX + puffR, cy + distY);
      ctx.arc(cx + distX, cy + distY, puffR, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.restore();
  }

  private drawCanopyMarkers(
    ctx: CanvasRenderingContext2D,
    game: GameState,
    flow: FlowSnapshot,
  ): void {
    const activeTierMeta = getCanopyTierMeta(game.run.canopyTier);
    const ty = getCanopyTierY(game.run.canopyTier);
    // Positioned neatly at the lower edge of the active crown — guaranteed >=109px away from Sky Barriers & Trunk!
    const badgeY = game.run.canopyTier === 1 ? ty + 34 : ty + 46;
    const isCanopyBottleneck = flow.bottleneck === 'canopy' && !flow.isHarmonicResonance;
    const rateLabel = `${formatDecimal(flow.effectiveRate.mul(flow.lumenValue), game.settings.notation)} LM/s`;
    const label = isCanopyBottleneck
      ? `Copa saturada · ${t(activeTierMeta.nameKey)} · ${rateLabel}`
      : `Copa · ${t(activeTierMeta.nameKey)} · ${rateLabel}`;

    this.drawWorldPlaque(
      ctx,
      0,
      badgeY,
      label,
      isCanopyBottleneck ? '#D4F0FF' : '#FFF4CE',
      'rgba(28, 34, 28, 0.90)',
      isCanopyBottleneck ? '#4FAAD6' : '#C89B3C',
    );

    const canopyGId = game.meta.assignedGuardians.canopy[0];
    if (canopyGId) {
      const gDef = getGuardianDefinition(canopyGId);
      if (gDef) {
        this.drawGuardianCrest(ctx, 0, badgeY - 28, gDef.accent, t(gDef.nameKey).slice(0, 2));
      }
    }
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

    // Crisp dark emblem disc + painted vector glyph (zero emojis!) + countdown ring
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

    // Painted vector icon inside the event ring
    ctx.fillStyle = accent;
    ctx.strokeStyle = '#FFFDF5';
    ctx.lineWidth = 1.6;
    if (event.kind === 'bioluminescent_spore') {
      // Glowing mushroom cap
      ctx.beginPath();
      ctx.arc(event.worldX, event.worldY + 1, 9, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#EFE6D2';
      ctx.fillRect(event.worldX - 2.5, event.worldY + 1, 5, 7);
    } else if (event.kind === 'dew_comet') {
      // Faceted dew star
      ctx.beginPath();
      ctx.moveTo(event.worldX, event.worldY - 10);
      ctx.lineTo(event.worldX + 7, event.worldY + 2);
      ctx.arc(event.worldX, event.worldY + 3, 7, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      // Four-point resonance diamond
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
    const h = 24;

    // Subtle ground drop shadow
    ctx.fillStyle = 'rgba(12, 10, 8, 0.28)';
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - h / 2 + 2, w, h, 8);
    ctx.fill();

    ctx.fillStyle = bg;
    ctx.strokeStyle = border;
    ctx.lineWidth = 1.3;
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

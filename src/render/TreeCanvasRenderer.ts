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
import { BotanicalArtCache, PAINTERLY_TIER_PALETTES } from './BotanicalArtCache';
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

const CULL_MARGIN_PX = 290;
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
  colorA: string;
  colorB: string;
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
    const y = 24 + rng() * 4220;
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
            ? 4 + rng() * 8
            : kind === 'crystal'
              ? 3.5 + rng() * 6
              : 2 + rng() * 3.5,
      ry:
        kind === 'boulder'
          ? 7 + rng() * 8
          : kind === 'pebble'
            ? 2.5 + rng() * 5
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
  for (let i = 0; i < 96; i += 1) {
    const x = (rng() - 0.5) * 1240;
    if (Math.abs(x) < 20) continue;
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
  { homeX: -125, homeY: -78, phase: 0.4, speed: 0.72, colorA: '#F7D26A', colorB: '#E59B38' },
  { homeX: 142, homeY: -126, phase: 2.3, speed: 0.62, colorA: '#FFF4D2', colorB: '#A6D6F0' },
  { homeX: 96, homeY: -44, phase: 4.5, speed: 0.85, colorA: '#F2A96B', colorB: '#D46E3A' },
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
    ctx.lineWidth = Math.max(0.75, startW + (endW - startW) * ((i - 0.5) / segments));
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
  const mound = Math.exp(-(x * x) / (142 * 142)) * -14;
  return GROUND_Y + mound + Math.sin(x * 0.017) * 4 + Math.cos(x * 0.04) * 1.8;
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

  private spawnFallingLeaf(x: number, y: number, tier: number, boosted = false): void {
    if (this.fallingLeaves.length >= 22) return;
    const pal = PAINTERLY_TIER_PALETTES[Math.max(0, Math.min(5, tier - 1))]!;
    const colors = [pal.midB, pal.lightA, pal.lightB, pal.rim];
    this.fallingLeaves.push({
      x,
      y,
      vx: (Math.random() - 0.5) * (boosted ? 48 : 16),
      vy: boosted ? 22 + Math.random() * 24 : 16 + Math.random() * 14,
      rot: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 3.2,
      phase: Math.random() * Math.PI * 2,
      size: 5.5 + Math.random() * 3.5,
      color: colors[Math.floor(Math.random() * colors.length)]!,
      age: 0,
      life: 3.4 + Math.random() * 2.2,
    });
  }

  private spawnTapRipple(x: number, y: number, color: string, maxR = 64): void {
    if (this.tapRipples.length >= 10) {
      this.tapRipples.shift();
    }
    this.tapRipples.push({ x, y, r: 10, maxR, color, alpha: 0.85 });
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

    for (let i = 0; i < 7; i += 1) {
      const isSky = i % 2 === 0;
      this.particles.spawnAmbient(
        isSky ? 'firefly' : 'spore',
        (Math.random() - 0.5) * 320,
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

    ctx.setTransform(targetDpr, 0, 0, targetDpr, 0, 0);

    const viewTop = this.camera.screenToWorldY(-CULL_MARGIN_PX, height);
    const viewBottom = this.camera.screenToWorldY(height + CULL_MARGIN_PX, height);
    const centerX = width * 0.5 + this.camera.getShakeOffset().x;
    const camOffsetY =
      height * 0.5 +
      this.camera.viewportOffsetY +
      this.camera.getShakeOffset().y -
      this.camera.y;

    // 1. Continuous Atmospheric Sky + Parallax Mountains + Volumetric Clouds + Stratified Realistic Soil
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

    // 2. Soil Barriers
    this.drawSoilBarriers(ctx, width, game, viewTop, viewBottom, animSec);

    // 3. Lush Meadow Horizon & Wildflowers (behind trunk so wood connects cleanly to taproot)
    if (viewTop <= GROUND_Y + 90 && viewBottom >= GROUND_Y - 90) {
      this.drawGroundLine(ctx, width, flow, animSec);
    }

    const deepest = getDeepestUnlockedRootId(game);
    const trunkBottomY = getRootNodeY(deepest) + 18;
    const trunkTopY = getCanopyTierY(game.run.canopyTier) + 12;
    const trunkHalfW = computeTrunkHalfWidth(game.run.trunkLevel);

    // 4. Organic Tapering Gnarled Roots + Fibrous Rootlets
    this.drawRootBranches(ctx, game, viewTop, viewBottom, animSec);

    // 5. Realistic Textured Bark Trunk, Moss Patches & Living Xylem Sap Vessels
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

    // 5b. Foreground Fern Fronds, Mushrooms & Swaying Grass Collar around the Root Flare
    if (viewTop <= GROUND_Y + 60 && viewBottom >= GROUND_Y - 60) {
      this.drawTrunkCollarFlora(ctx, trunkHalfW, animSec);
    }

    // 6. Painterly Multi-Hundred-Leaf Botanical Canopy & Sky Barriers
    this.drawCanopyAndSkyBarriers(ctx, width, game, flow, viewTop, viewBottom, animSec);

    // 6b. Dormant / Awakening Stellar Core above Canopy Tier 6
    if (viewTop <= -1940 && viewBottom >= -2340) {
      this.drawStellarCore(ctx, game, animSec);
    }

    // 7. Living Wildlife (Butterflies, Tumbling Leaves), Symphony Waves, Sap Particles & Tap Ripples
    this.drawFallingLeaves(ctx);
    if (!game.settings.reducedMotion && viewTop < 10 && viewBottom > -260) {
      this.drawButterflies(ctx, animSec);
    }
    this.drawSymphonyWaves(ctx, trunkBottomY, trunkTopY, trunkHalfW);
    this.drawParticles(ctx, viewTop, viewBottom);
    this.drawTapRipples(ctx);

    // 8. Clean Unobtrusive Diegetic Labels (offset cleanly so the tree shines!)
    this.drawRootNodeMarkers(ctx, game, flow, viewTop, viewBottom, animSec);
    this.drawTrunkMarker(ctx, game, flow, symphony.tier);
    this.drawCanopyMarkers(ctx, game, flow);

    // 8b. Friendly first-time tap cue on the canvas (fades away after 3 clicks)
    if (game.stats.totalManualPulses < 3 && viewTop < 40 && viewBottom > -220) {
      this.drawFirstTapCue(ctx, animSec);
    }

    // 9. Rare Active World Event
    if (game.run.activeEvent) {
      this.drawActiveWorldEvent(ctx, game.run.activeEvent, nowMs, animSec);
    }

    // 10. Floating tap/upgrade feedback texts
    this.drawFloatingTexts(ctx);

    ctx.restore();

    // 11. Subtle planetary atmosphere tint overlay (non-Gaia worlds)
    this.drawPlanetAtmosphereTint(ctx, width, height, game);

    // 12. Clean Left-Edge Altitude / Depth Scale Ruler
    this.drawDepthRuler(ctx, height, camOffsetY, width);
  }

  private drawFirstTapCue(ctx: CanvasRenderingContext2D, animSec: number): void {
    const pulse = 0.5 + 0.5 * Math.sin(animSec * 3.2);
    const y = -102;
    const x = this.cssWidth >= 520 ? -130 : 0;
    ctx.save();
    ctx.strokeStyle = `rgba(255, 244, 198, ${(0.35 + pulse * 0.4).toFixed(2)})`;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, -140, 18 + pulse * 9, 0, Math.PI * 2);
    ctx.stroke();

    this.drawWorldPlaque(
      ctx,
      x,
      y,
      'Toque na árvore para acelerar!',
      '#FFF8DE',
      'rgba(34, 52, 38, 0.88)',
      '#E8BE54',
    );
    ctx.restore();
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
    ctx.globalAlpha = 0.34;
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
      if (sy < 68 || sy > height - 44) {
        continue;
      }
      const isDaySky = m.y < 0 && m.y > -620;
      ctx.strokeStyle = isDaySky ? 'rgba(30, 48, 56, 0.36)' : 'rgba(244, 238, 226, 0.32)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(10, sy);
      ctx.lineTo(19, sy);
      ctx.stroke();

      if (m.y === 0) {
        const tw = ctx.measureText(m.label).width;
        ctx.fillStyle = 'rgba(28, 22, 17, 0.76)';
        ctx.beginPath();
        ctx.roundRect(22, sy - 8, tw + 10, 16, 4);
        ctx.fill();
        ctx.fillStyle = '#F7F1E3';
        ctx.fillText(m.label, 27, sy + 0.5);
      } else {
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = isDaySky ? 'rgba(235, 244, 248, 0.75)' : 'rgba(18, 14, 10, 0.72)';
        ctx.strokeText(m.label, 25, sy);
        ctx.fillStyle = isDaySky ? 'rgba(28, 44, 52, 0.84)' : 'rgba(244, 238, 226, 0.72)';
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

    // 1. CONTINUOUS ATMOSPHERIC SKY GRADIENT (-2500 .. GROUND_Y)
    if (viewTop < GROUND_Y + 20) {
      const skyTopY = -2500;
      const skyBottomY = GROUND_Y + 14;
      const skyGrad = ctx.createLinearGradient(0, skyTopY, 0, skyBottomY);
      skyGrad.addColorStop(0.0, '#050914'); // Deep space (Tier 6)
      skyGrad.addColorStop(0.24, '#0B162E'); // Low orbit (Tier 5)
      skyGrad.addColorStop(0.42, '#142B54'); // Thermosphere (Tier 4)
      skyGrad.addColorStop(0.58, '#234C82'); // Stratosphere (Tier 3)
      skyGrad.addColorStop(0.73, '#4B86BC'); // Cloud altitude (Tier 2)
      skyGrad.addColorStop(0.86, '#7EB4D6'); // Clear daylight sky (Tier 1)
      skyGrad.addColorStop(0.95, '#C8DFCE'); // Warm morning mist
      skyGrad.addColorStop(1.0, '#E4E8CE'); // Sunlit golden-sage valley horizon
      ctx.fillStyle = skyGrad;
      const drawTop = Math.max(skyTopY, viewTop - 40);
      const drawBottom = Math.min(skyBottomY, viewBottom + 40);
      if (drawBottom > drawTop) {
        ctx.fillRect(0, drawTop, width, drawBottom - drawTop);
      }
    }

    // Subtle parallax delta relative to surface focus (-55)
    const camShift = Math.max(-320, Math.min(240, this.camera.y + 55));

    // Warm Golden Morning Sun & Volumetric Sunbeams (gentle 0.14x parallax)
    if (viewTop < GROUND_Y && viewBottom > -620) {
      const sunX = centerX + Math.min(width * 0.29, 235);
      const sunY = -248 + camShift * 0.14;
      ctx.save();
      const sunHalo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 210);
      sunHalo.addColorStop(0, 'rgba(255, 252, 232, 0.92)');
      sunHalo.addColorStop(0.18, 'rgba(255, 241, 194, 0.44)');
      sunHalo.addColorStop(0.55, 'rgba(255, 230, 166, 0.10)');
      sunHalo.addColorStop(1, 'rgba(255, 230, 166, 0)');
      ctx.fillStyle = sunHalo;
      ctx.beginPath();
      ctx.arc(sunX, sunY, 210, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(255, 253, 240, 0.95)';
      ctx.beginPath();
      ctx.arc(sunX, sunY, 22, 0, Math.PI * 2);
      ctx.fill();

      // Volumetric golden sunbeams filtering diagonally across the valley
      ctx.globalAlpha = 0.068 + Math.sin(animSec * 0.42) * 0.012;
      ctx.fillStyle = '#FFF7DA';
      for (let i = 0; i < 4; i += 1) {
        const bx = sunX - 15 - i * 105;
        const beamW = 36 + (i % 2) * 26;
        ctx.beginPath();
        ctx.moveTo(bx, -520);
        ctx.lineTo(bx + beamW, -520);
        ctx.lineTo(bx - 135, GROUND_Y + 4);
        ctx.lineTo(bx - 135 - beamW * 1.4, GROUND_Y + 4);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // Soaring distant birds gliding peacefully across the sky
    if (!game.settings.reducedMotion && viewTop < -120 && viewBottom > -420) {
      ctx.save();
      ctx.strokeStyle = 'rgba(42, 66, 78, 0.52)';
      ctx.lineWidth = 1.4;
      ctx.lineCap = 'round';
      for (const b of SOARING_BIRDS) {
        const bx = ((animSec * b.speed + b.offset * width) % (width + 80)) - 40;
        const by = b.baseY + Math.sin(animSec * 1.4 + b.offset * 10) * 6 + camShift * 0.18;
        const flap = Math.sin(animSec * 5.2 + b.offset * 18) * 3.2 * b.scale;
        const span = 6.5 * b.scale;
        ctx.beginPath();
        ctx.moveTo(bx - span, by - flap);
        ctx.quadraticCurveTo(bx - span * 0.4, by - 2.4 * b.scale, bx, by);
        ctx.quadraticCurveTo(bx + span * 0.4, by - 2.4 * b.scale, bx + span, by - flap);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Painterly Multi-Layer Parallax Mountain Ridges & Conifer Forest Silhouettes
    if (viewTop < GROUND_Y + 24 && viewBottom > -350) {
      // Plane 1: Far misty blue peaks (0.28x parallax)
      const p1 = camShift * 0.24;
      const farGrad = ctx.createLinearGradient(0, -160 + p1, 0, GROUND_Y + 6);
      farGrad.addColorStop(0, '#88ADC0');
      farGrad.addColorStop(1, '#B3CEC9');
      ctx.fillStyle = farGrad;
      ctx.beginPath();
      ctx.moveTo(0, GROUND_Y + 8);
      for (let x = 0; x <= width + 36; x += 36) {
        const peak =
          Math.sin(x * 0.0058 + 0.4) * 52 +
          Math.cos(x * 0.014 + 1.1) * 22 +
          Math.sin(x * 0.032) * 7;
        ctx.lineTo(x, -98 + peak + p1);
      }
      ctx.lineTo(width, GROUND_Y + 8);
      ctx.closePath();
      ctx.fill();

      // Plane 2: Mid-distance misty valley hills (0.16x parallax)
      const p2 = camShift * 0.14;
      const midGrad = ctx.createLinearGradient(0, -90 + p2, 0, GROUND_Y + 6);
      midGrad.addColorStop(0, '#628E85');
      midGrad.addColorStop(1, '#84AE9A');
      ctx.fillStyle = midGrad;
      ctx.beginPath();
      ctx.moveTo(0, GROUND_Y + 8);
      for (let x = 0; x <= width + 32; x += 32) {
        const hill = Math.sin(x * 0.0086 + 2.5) * 30 + Math.cos(x * 0.021 + 0.5) * 12;
        ctx.lineTo(x, -56 + hill + p2);
      }
      ctx.lineTo(width, GROUND_Y + 8);
      ctx.closePath();
      ctx.fill();

      // Soft warm valley fog band separating mid hills from foreground forest
      const fogGrad = ctx.createLinearGradient(0, -54, 0, GROUND_Y);
      fogGrad.addColorStop(0, 'rgba(228, 236, 214, 0)');
      fogGrad.addColorStop(0.6, 'rgba(228, 236, 214, 0.24)');
      fogGrad.addColorStop(1, 'rgba(228, 236, 214, 0.06)');
      ctx.fillStyle = fogGrad;
      ctx.fillRect(0, -54, width, 58);

      // Plane 3: Near wooded ridge with crisp stylized conifer silhouettes (0.06x parallax)
      const p3 = camShift * 0.05;
      ctx.fillStyle = '#406B51';
      ctx.beginPath();
      ctx.moveTo(0, GROUND_Y + 8);
      for (let x = 0; x <= width + 18; x += 18) {
        const base = -22 + Math.sin(x * 0.012 + 4.0) * 11 + p3;
        const hash = ((Math.round(x / 18) * 37) % 13);
        const pine = hash > 4 ? -(7 + (hash % 5) * 2.8) : 0;
        ctx.lineTo(x, base + pine);
      }
      ctx.lineTo(width, GROUND_Y + 8);
      ctx.closePath();
      ctx.fill();
    }

    // Soft Volumetric Painterly Cumulus Clouds (Cached Offscreen Sprites!)
    if (viewTop < -150 && viewBottom > -720) {
      const bands = getCloudBands();
      for (let idx = 0; idx < bands.length; idx += 1) {
        const band = bands[idx]!;
        const cloudY = (idx < 2 ? -258 - idx * 54 : band.y) + camShift * 0.12;
        if (cloudY + 75 < viewTop || cloudY - 75 > viewBottom) {
          continue;
        }
        const sprite = this.artCache.getCloudSprite(idx);
        if (!sprite) continue;
        const drift =
          ((animSec * band.speed * 0.65 + (band.offsetX + 1) * width * 0.5) %
            (width + 320)) -
          160;
        const scale = idx < 2 ? 0.72 + idx * 0.12 : 0.85 + (idx % 3) * 0.14;
        const drawW = sprite.width * scale;
        const drawH = sprite.height * scale;
        ctx.save();
        ctx.globalAlpha = idx < 2 ? 0.72 : game.run.canopyTier >= 2 ? 0.78 : 0.42;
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
        earthGrad.addColorStop(0.0, '#583F2A');
        earthGrad.addColorStop(0.03, '#4B3422');
        earthGrad.addColorStop((b1 - 40) / maxD, '#342317');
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

        // Organic undulating sedimentary rock & clay strata ribbons
        ctx.save();
        for (let y = Math.floor(soilTop / 78) * 78; y < soilBottom; y += 78) {
          if (y < GROUND_Y + 32) continue;
          ctx.fillStyle =
            y < b1
              ? y % 156 === 0
                ? 'rgba(136, 98, 64, 0.09)'
                : 'rgba(24, 15, 9, 0.12)'
              : 'rgba(220, 232, 245, 0.035)';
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
        ctx.restore();

        // Shaded 3D pebbles, buried river stones, quartz crystals & magma embers
        ctx.save();
        for (const d of SOIL_DETAILS) {
          if (d.y < soilTop - 24 || d.y > soilBottom + 24) continue;
          const dx = (d.xFrac * 0.48 + 0.5) * width;
          ctx.save();
          ctx.translate(dx, d.y);
          ctx.rotate(d.rot);
          if (d.kind === 'boulder' || d.kind === 'pebble') {
            // Subtle cast earth shadow beneath stone
            ctx.fillStyle = 'rgba(10, 6, 4, 0.34)';
            ctx.beginPath();
            ctx.ellipse(1.2, 2.2, d.rx * 1.04, d.ry * 1.02, 0, 0, Math.PI * 2);
            ctx.fill();
            // Stone body
            ctx.fillStyle =
              d.tone > 0.55
                ? 'rgba(136, 118, 98, 0.34)'
                : d.tone > 0.25
                  ? 'rgba(98, 86, 74, 0.38)'
                  : 'rgba(66, 56, 48, 0.42)';
            ctx.beginPath();
            ctx.ellipse(0, 0, d.rx, d.ry, 0, 0, Math.PI * 2);
            ctx.fill();
            // Soft upper-right specular highlight
            ctx.fillStyle = 'rgba(255, 245, 228, 0.13)';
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
            ctx.fillStyle = 'rgba(230, 250, 255, 0.25)';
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
            ctx.fillStyle = 'rgba(20, 13, 8, 0.28)';
            ctx.beginPath();
            ctx.arc(0, 0, d.rx * 0.55, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
        ctx.restore();
      }
    }

    // Gentle side vignette underground to frame the root network
    if (viewBottom > GROUND_Y) {
      const vigTop = Math.max(GROUND_Y, viewTop);
      const vignette = ctx.createLinearGradient(0, vigTop, width, vigTop);
      vignette.addColorStop(0, 'rgba(12, 8, 6, 0.38)');
      vignette.addColorStop(0.18, 'rgba(12, 8, 6, 0)');
      vignette.addColorStop(0.82, 'rgba(12, 8, 6, 0)');
      vignette.addColorStop(1, 'rgba(12, 8, 6, 0.38)');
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
    ctx.fillStyle = 'rgba(24, 44, 20, 0.24)';
    ctx.beginPath();
    ctx.ellipse(-6, GROUND_Y - 2, 132, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Organic wavy topsoil transition directly beneath the grass turf
    ctx.fillStyle = '#583F2A';
    ctx.beginPath();
    ctx.moveTo(-halfW, GROUND_Y + 26);
    for (let x = -halfW; x <= halfW; x += 24) {
      ctx.lineTo(x, groundMoundY(x) + 3);
    }
    ctx.lineTo(halfW, GROUND_Y + 26);
    ctx.closePath();
    ctx.fill();

    // Lush layered meadow grass turf with organically waving bottom lip
    const turfGrad = ctx.createLinearGradient(0, GROUND_Y - 20, 0, GROUND_Y + 15);
    turfGrad.addColorStop(0, '#72B052');
    turfGrad.addColorStop(0.5, '#4C863D');
    turfGrad.addColorStop(1, '#335C29');
    ctx.fillStyle = turfGrad;
    ctx.beginPath();
    for (let x = -halfW; x <= halfW; x += 22) {
      const y = groundMoundY(x);
      if (x === -halfW) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    for (let x = halfW; x >= -halfW; x -= 22) {
      const lip = groundMoundY(x) + 10 + Math.sin(x * 0.055) * 2.5;
      ctx.lineTo(x, lip);
    }
    ctx.closePath();
    ctx.fill();

    // Warm sunlit grass crest highlight
    ctx.strokeStyle = flow.isHarmonicResonance
      ? 'rgba(246, 214, 110, 0.8)'
      : 'rgba(164, 218, 114, 0.68)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (let x = -halfW; x <= halfW; x += 22) {
      const y = groundMoundY(x);
      if (x === -halfW) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Layered swaying meadow grass blades & delicate wildflowers
    ctx.save();
    ctx.lineCap = 'round';
    for (const tuft of GRASS_TUFTS) {
      if (Math.abs(tuft.x) > halfW - 10) continue;
      const baseY = groundMoundY(tuft.x) + 1.5;
      const windWave = Math.sin(animSec * 1.55 + tuft.x * 0.024) * 2.1;

      ctx.strokeStyle = '#386A2E';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(tuft.x, baseY);
      ctx.quadraticCurveTo(
        tuft.x + tuft.lean * 0.5,
        baseY - tuft.h * 0.58,
        tuft.x + tuft.lean + windWave,
        baseY - tuft.h,
      );
      ctx.stroke();

      ctx.strokeStyle = '#73B252';
      ctx.lineWidth = 1.2;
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
          tuft.flower === 1 ? '#FFFBF0' : tuft.flower === 2 ? '#FAD165' : '#D9E8FA';
        ctx.beginPath();
        ctx.arc(fx, fy, 2.2, 0, Math.PI * 2);
        ctx.fill();
        if (tuft.flower === 1) {
          ctx.fillStyle = '#E8AE38';
          ctx.beginPath();
          ctx.arc(fx, fy, 0.9, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Two smooth mossy garden boulders resting on the hillside
    const stones = [
      { x: -72, rx: 13, ry: 7 },
      { x: 86, rx: 10, ry: 5.5 },
    ];
    for (const st of stones) {
      const sy = groundMoundY(st.x) + 1.5;
      ctx.fillStyle = 'rgba(24, 40, 18, 0.25)';
      ctx.beginPath();
      ctx.ellipse(st.x - 1, sy + 2.5, st.rx * 1.1, st.ry * 0.75, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#6B675E';
      ctx.beginPath();
      ctx.ellipse(st.x, sy, st.rx, st.ry, -0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#928E82';
      ctx.beginPath();
      ctx.ellipse(st.x + 1.5, sy - 1.5, st.rx * 0.62, st.ry * 0.5, -0.08, 0, Math.PI * 2);
      ctx.fill();
      // Moss cap on top of boulder
      ctx.fillStyle = '#568D41';
      ctx.beginPath();
      ctx.ellipse(st.x + 2, sy - st.ry * 0.55, st.rx * 0.45, st.ry * 0.34, 0, Math.PI, 0);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawTrunkCollarFlora(
    ctx: CanvasRenderingContext2D,
    trunkHalfW: number,
    animSec: number,
  ): void {
    const baseY = groundMoundY(0) + 2;
    const collarW = trunkHalfW * 1.58;
    ctx.save();

    // Soft mossy turf collar hugging the trunk flare
    ctx.fillStyle = '#3C6E31';
    ctx.beginPath();
    ctx.ellipse(0, baseY + 2, collarW, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Small woodland mushrooms nestled on the shaded left side of the trunk
    const mushrooms = [
      { x: -trunkHalfW * 1.15, s: 1.0 },
      { x: -trunkHalfW * 1.48, s: 0.72 },
    ];
    for (const m of mushrooms) {
      const my = baseY + 1;
      ctx.fillStyle = '#EDE3CE';
      ctx.fillRect(m.x - 1.4 * m.s, my - 5.5 * m.s, 2.8 * m.s, 6 * m.s);
      ctx.fillStyle = '#C65B38';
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

    // Small lush fern frond arching from the right root flare
    const sway = Math.sin(animSec * 1.6) * 1.4;
    ctx.strokeStyle = '#3B7233';
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(trunkHalfW * 0.95, baseY + 2);
    ctx.quadraticCurveTo(trunkHalfW * 1.6, baseY - 12, trunkHalfW * 2.2 + sway, baseY - 8);
    ctx.stroke();
    ctx.fillStyle = '#559644';
    for (let f = 1; f <= 4; f += 1) {
      const t = f / 5;
      const fx = trunkHalfW * (0.95 + t * 1.25) + sway * t;
      const fy = baseY + 2 - Math.sin(t * Math.PI) * 11 - t * 6;
      ctx.beginPath();
      ctx.ellipse(fx, fy - 2, 4.5, 1.8, -0.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Foreground swaying grass blades right in front of the root flare
    const blades = [-1.15, -0.72, -0.24, 0.22, 0.68, 1.1];
    for (let i = 0; i < blades.length; i += 1) {
      const bx = blades[i]! * trunkHalfW;
      const h = 7 + (i % 3) * 3.2;
      const bSway = Math.sin(animSec * 1.7 + i * 1.3) * 1.5;
      ctx.strokeStyle = i % 2 === 0 ? '#65A44A' : '#3C7031';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(bx, baseY + 3.5);
      ctx.quadraticCurveTo(
        bx + bSway * 0.5,
        baseY - h * 0.4,
        bx + (i % 2 === 0 ? 3 : -3) + bSway,
        baseY - h,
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
        ctx.fillStyle = 'rgba(24, 18, 14, 0.76)';
        ctx.fillRect(-halfW, by - 11, halfW * 2, 22);

        ctx.strokeStyle = barrier.accentColor;
        ctx.globalAlpha = 0.52 + pulse * 0.28;
        ctx.lineWidth = 1.8;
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
        ctx.save();
        ctx.globalAlpha = 0.28;
        ctx.strokeStyle = '#856B54';
        ctx.lineCap = 'round';
        ctx.setLineDash([5, 6]);
        for (const branch of geom.branches) {
          ctx.lineWidth = 2.8;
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
        const startW = branch.main.width + 2.6 + levelGrowth * 2.6;
        const endW = 1.6 + levelGrowth * 0.8;

        // Soft cast soil shadow under root
        ctx.strokeStyle = 'rgba(12, 8, 5, 0.48)';
        ctx.save();
        ctx.translate(0, 2.8);
        strokeTaperedBezier(ctx, branch.main, startW + 1.2, endW + 0.6, 6);
        ctx.restore();

        // Dark woody bark root body
        ctx.strokeStyle = '#482F1E';
        strokeTaperedBezier(ctx, branch.main, startW, endW, 7);

        // Warm lit upper bark ridge
        ctx.strokeStyle = '#735036';
        strokeTaperedBezier(ctx, branch.main, startW * 0.54, endW * 0.54, 6);

        // Delicate glowing sap filament running through the root
        ctx.strokeStyle = biome.accentSecondary;
        ctx.globalAlpha = 0.4 + levelGrowth * 0.34;
        strokeTaperedBezier(ctx, branch.main, 1.8 + levelGrowth * 0.8, 0.8, 5);
        ctx.globalAlpha = 1;

        // Secondary tapering rootlets + fine root hairs
        for (let s = 0; s < visibleSubs && s < branch.subBranches.length; s += 1) {
          const sub = branch.subBranches[s]!;
          ctx.strokeStyle = '#462E1D';
          strokeTaperedBezier(ctx, sub, sub.width + 1.3, 0.9, 4);

          ctx.strokeStyle = '#6D4B33';
          strokeTaperedBezier(ctx, sub, sub.width * 0.55, 0.6, 4);

          ctx.strokeStyle = biome.accentSecondary;
          ctx.globalAlpha = 0.48;
          strokeTaperedBezier(ctx, sub, 1.0, 0.5, 4);
          ctx.globalAlpha = 1;

          // Fine fibrous root hair extending from tip
          ctx.strokeStyle = 'rgba(130, 98, 70, 0.45)';
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.moveTo(sub.p3.x, sub.p3.y);
          ctx.quadraticCurveTo(
            sub.p3.x + branch.side * 9,
            sub.p3.y + 8,
            sub.p3.x + branch.side * 16,
            sub.p3.y + 15,
          );
          ctx.stroke();
        }
      }
      ctx.restore();

      // Delicate glowing mycorrhizal root tips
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
            nod.radius * 2.3,
            shimmer * (0.35 + levelGrowth * 0.32),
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
        ctx.arc(0, geom.y, 16, 0, Math.PI * 2);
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
            24,
            geom.y,
            `Próxima raiz · ${meta.depthMeters}m`,
            '#D4C7B2',
            'rgba(28, 22, 17, 0.78)',
            'rgba(205, 190, 165, 0.3)',
          );
        }
        ctx.restore();
        continue;
      }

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
      ctx.fillStyle = '#241C16';
      ctx.beginPath();
      ctx.arc(0, geom.y, 18.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(244, 236, 222, 0.18)';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.arc(0, geom.y, 17, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = isHovered
        ? '#F5C451'
        : rootsBottleneck
          ? '#7AC986'
          : biome.accentSecondary;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.arc(
        0,
        geom.y,
        17,
        -Math.PI / 2,
        -Math.PI / 2 + Math.PI * 2 * Math.max(0.06, progress.ratio),
      );
      ctx.stroke();

      ctx.font = `700 10.5px ${FONT_UI}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#FCF9F2';
      ctx.fillText(`R${id}`, 0, geom.y - 4.2);

      ctx.font = `600 8.5px ${FONT_UI}`;
      ctx.fillStyle = '#E6D9C2';
      ctx.fillText(`Nv ${node.level}`, 0, geom.y + 7);
      ctx.restore();

      // Concise side label (never clutters the tree!)
      if (meta && this.cssWidth >= 320) {
        const isCompact = this.cssWidth < 460;
        const label =
          id === 1 && rootsBottleneck
            ? isCompact
              ? `Raiz #1 · Melhore!`
              : `Raiz #1 · ${meta.depthMeters}m · Melhore aqui`
            : `Raiz #${id} · ${meta.depthMeters}m`;
        this.drawSideTag(
          ctx,
          26,
          geom.y,
          label,
          id === 1 && rootsBottleneck ? '#FCE29A' : '#EFE7D8',
          'rgba(30, 24, 18, 0.84)',
          id === 1 && rootsBottleneck ? '#D99520' : `${biome.accentSecondary}77`,
        );
      }

      if ((id - 1) % 5 === 0) {
        const gId = game.meta.assignedGuardians.roots[geom.biomeId];
        if (gId) {
          const gDef = getGuardianDefinition(gId);
          if (gDef) {
            this.drawGuardianCrest(ctx, -32, geom.y, gDef.accent, t(gDef.nameKey).slice(0, 2));
          }
        }
      }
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
    const collarHalfW = halfW * 1.5;
    const taprootHalfW = halfW * 0.44;

    // 3D cylindrical sunlit wood bark shading (sun is upper-right, cool sky ambient left)
    const barkGrad = ctx.createLinearGradient(-collarHalfW, 0, collarHalfW, 0);
    barkGrad.addColorStop(0.0, '#241812');
    barkGrad.addColorStop(0.2, '#3D271A');
    barkGrad.addColorStop(0.52, '#5E3F29');
    barkGrad.addColorStop(0.78, '#7C5639');
    barkGrad.addColorStop(0.92, '#8F6644');
    barkGrad.addColorStop(1.0, '#362216');

    ctx.save();
    ctx.fillStyle = barkGrad;
    ctx.beginPath();
    ctx.moveTo(-topHalfW, topY);
    ctx.bezierCurveTo(
      -midHalfW * 0.82,
      topY + (GROUND_Y - topY) * 0.48,
      -midHalfW * 0.96,
      GROUND_Y - 26,
      -collarHalfW,
      GROUND_Y + 12,
    );
    ctx.bezierCurveTo(
      -collarHalfW * 0.78,
      GROUND_Y + 46,
      -halfW * 0.64,
      GROUND_Y + 86,
      -taprootHalfW,
      bottomY,
    );
    ctx.quadraticCurveTo(0, bottomY + 14, taprootHalfW, bottomY);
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

    ctx.save();
    ctx.clip();

    // Rich vertical bark grain furrows + warm bark ridge highlights
    for (let r = -3; r <= 3; r += 1) {
      const offset = r * (halfW * 0.26);
      ctx.strokeStyle = 'rgba(24, 14, 8, 0.42)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      for (let y = topY; y <= bottomY; y += 34) {
        const wave = Math.sin(y * 0.022 + r * 1.7) * 2.4;
        const flare = Math.exp(-((y - GROUND_Y) * (y - GROUND_Y)) / (55 * 55)) * 0.35 + 1;
        const x = offset * flare + wave;
        if (y === topY) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Companion sunlit ridge beside furrow
      ctx.strokeStyle = 'rgba(180, 134, 92, 0.14)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let y = topY; y <= bottomY; y += 34) {
        const wave = Math.sin(y * 0.022 + r * 1.7) * 2.4;
        const flare = Math.exp(-((y - GROUND_Y) * (y - GROUND_Y)) / (55 * 55)) * 0.35 + 1;
        const x = offset * flare + wave + 2.2;
        if (y === topY) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // Subtle organic tree bark knot
    ctx.strokeStyle = 'rgba(26, 15, 8, 0.45)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(-halfW * 0.24, -74, 3.6, 7.5, -0.1, 0, Math.PI * 2);
    ctx.stroke();

    // Velvety mossy patches clinging to the shaded left side near ground
    ctx.fillStyle = 'rgba(72, 126, 58, 0.55)';
    ctx.beginPath();
    ctx.ellipse(-halfW * 0.72, -14, 7, 13, 0.18, 0, Math.PI * 2);
    ctx.ellipse(-halfW * 0.58, -36, 4.5, 8, 0.1, 0, Math.PI * 2);
    ctx.fill();

    // Sunlit right bark rim highlight
    ctx.strokeStyle = 'rgba(255, 224, 174, 0.24)';
    ctx.lineWidth = 3.2;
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

    // Living luminous sap channels woven inside the wood
    const veinCount = Math.min(
      5,
      Math.max(3, 2 + Math.floor(game.run.trunkLevel / 12) + Math.min(2, game.run.canopyTier)),
    );
    ctx.lineCap = 'round';
    const tapBoost = this.trunkPulseGlow * 0.3;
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
          ? `rgba(250, 224, 130, ${(0.48 + tapBoost).toFixed(2)})`
          : isHarmonic
            ? `rgba(242, 202, 88, ${(0.36 + tapBoost).toFixed(2)})`
            : trunkBottleneck
              ? `rgba(232, 138, 46, ${(0.42 + tapBoost).toFixed(2)})`
              : `rgba(128, 210, 148, ${(0.28 + tapBoost).toFixed(2)})`;
      ctx.lineWidth = 2.4;
      ctx.stroke();
    }
    ctx.restore();

    ctx.strokeStyle =
      symphonyTier >= 2
        ? 'rgba(246, 214, 110, 0.65)'
        : isHarmonic
          ? 'rgba(232, 186, 72, 0.48)'
          : 'rgba(28, 17, 10, 0.52)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();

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
  ): void {
    const isHarmonic = flow.isHarmonicResonance;
    const trunkBottleneck = flow.bottleneck === 'trunk' && !isHarmonic;
    const isHovered = this.hoveredTarget?.kind === 'trunk';
    const y = -52;
    const halfW = computeTrunkHalfWidth(game.run.trunkLevel);

    ctx.save();
    if (isHovered) {
      ctx.globalCompositeOperation = 'lighter';
      this.glowCache.drawGlow(ctx, 'lumen', 0, y, 42, 0.36);
      ctx.restore();
      ctx.save();
    }

    // Offset sleek tag cleanly to the right of the trunk so the wood texture stays unobstructed!
    const tagX = halfW + 18;
    const accent = isHovered
      ? '#F5C451'
      : trunkBottleneck
        ? '#E89238'
        : isHarmonic
          ? '#E5B23A'
          : '#8CC999';

    // Delicate hairline botanical pointer connecting trunk to tag
    ctx.strokeStyle = 'rgba(255, 250, 238, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(halfW * 0.85, y);
    ctx.lineTo(tagX, y);
    ctx.stroke();

    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(halfW * 0.85, y, 2.8, 0, Math.PI * 2);
    ctx.fill();

    this.drawSideTag(
      ctx,
      tagX,
      y,
      trunkBottleneck ? `Tronco Nv ${game.run.trunkLevel} · Melhore!` : `Tronco · Nv ${game.run.trunkLevel}`,
      trunkBottleneck ? '#FDE6B8' : '#FCF9F2',
      'rgba(32, 26, 20, 0.82)',
      accent,
    );

    const trunkGId = game.meta.assignedGuardians.trunk[0];
    if (trunkGId) {
      const gDef = getGuardianDefinition(trunkGId);
      if (gDef) {
        this.drawGuardianCrest(ctx, -(halfW + 18), y, gDef.accent, t(gDef.nameKey).slice(0, 2));
      }
    }

    if (symphonyTier >= 2) {
      this.drawWorldPlaque(
        ctx,
        0,
        -94,
        symphonyTier === 3 ? 'Sinfonia Completa +150%' : 'Dueto Harmônico +50%',
        '#FFF2B8',
        'rgba(46, 30, 62, 0.90)',
        '#E5B23A',
      );
    } else if (isHarmonic) {
      const bonusPct = Math.round(flow.harmonicMultiplier.sub(1).mul(100).toNumber());
      this.drawWorldPlaque(
        ctx,
        0,
        -94,
        `Harmonia +${bonusPct}% Luz`,
        '#FFF3C2',
        'rgba(48, 36, 14, 0.88)',
        '#E5B23A',
      );
    }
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
    const bounceScale = 1 + Math.sin(this.canopyPulseBounce * Math.PI) * 0.035;

    for (let tier = 1; tier <= 6; tier += 1) {
      if (tier > game.run.canopyTier) {
        break;
      }
      const ty = getCanopyTierY(tier);
      if (ty + 260 < viewTop || ty - 260 > viewBottom) {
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

      // 1. Sturdy tapering wooden boughs anchored seamlessly inside the trunk + forked secondary twigs
      ctx.save();
      ctx.lineCap = 'round';
      const trunkCrownTop = getCanopyTierY(tier) + 20;
      // Soft rounded branch-union crown cap at the top of the trunk so forks blend naturally
      ctx.fillStyle = '#4B301E';
      ctx.beginPath();
      ctx.ellipse(0, trunkCrownTop + 2, 11, 14, 0, 0, Math.PI * 2);
      ctx.fill();

      for (let bIdx = 0; bIdx < geom.branches.length; bIdx += 1) {
        const raw = geom.branches[bIdx]!;
        // Anchor p0 squarely inside the trunk shaft so ZERO gap ever appears at the fork
        const anchored: CubicBezierCurve = {
          p0: { x: raw.p0.x * 0.22, y: Math.max(raw.p0.y, trunkCrownTop) },
          cp1: { x: raw.cp1.x * 0.92, y: raw.cp1.y + 8 },
          cp2: raw.cp2,
          p3: raw.p3,
          width: raw.width,
        };
        ctx.strokeStyle = '#362114';
        strokeTaperedBezier(ctx, anchored, anchored.width + 2.8, 2.2, 7);
        ctx.strokeStyle = '#68462E';
        strokeTaperedBezier(ctx, anchored, anchored.width * 0.52, 1.1, 6);

        // Forked secondary twig branching off midpoint
        const midX = (anchored.cp1.x + anchored.cp2.x) * 0.5;
        const midY = (anchored.cp1.y + anchored.cp2.y) * 0.5;
        const side = anchored.p3.x >= 0 ? 1 : -1;
        ctx.strokeStyle = '#472D1C';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(midX, midY);
        ctx.quadraticCurveTo(
          midX + side * 14,
          midY - 18,
          midX + side * 30,
          midY - 34,
        );
        ctx.stroke();
      }
      ctx.restore();

      // 2. Painterly Offscreen-Cached Botanical Foliage Clusters (hundreds of layered brushstrokes!)
      for (let cIdx = 0; cIdx < geom.clusters.length; cIdx += 1) {
        const c = geom.clusters[cIdx]!;
        const variant = (cIdx % 3) as 0 | 1 | 2;
        const sprite = this.artCache.getFoliageSprite(tier as 1 | 2 | 3 | 4 | 5 | 6, variant);
        const swayX =
          Math.sin(animSec * 1.1 + c.phase) * (game.settings.reducedMotion ? 0 : 2.6);
        const swayY =
          Math.cos(animSec * 0.85 + c.phase) * (game.settings.reducedMotion ? 0 : 1.1);

        if (sprite) {
          const drawW = c.rx * 2.55;
          const drawH = c.ry * 2.85;
          ctx.drawImage(
            sprite,
            c.x + swayX - drawW * 0.5,
            c.y + swayY - drawH * 0.5,
            drawW,
            drawH,
          );
        }
      }

      // 3. Delicate Sunlit Blossoms & Dew Fruits nestled organically inside the leaves
      ctx.save();
      for (const bloom of geom.blooms) {
        const bPulse = 0.72 + Math.sin(animSec * 2.4 + bloom.phase) * 0.28;
        const sway =
          Math.sin(animSec * 1.1 + bloom.phase) * (game.settings.reducedMotion ? 0 : 2.4);
        const bx = bloom.x + sway;
        const by = bloom.y;

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        this.glowCache.drawGlow(
          ctx,
          bloom.isDewFruit ? (tier >= 5 ? 'starGold' : 'dew') : 'lumen',
          bx,
          by,
          bloom.radius * 3.0,
          bPulse * 0.55,
        );
        ctx.restore();

        // Painted petal blossom / translucent dewdrop
        ctx.fillStyle = bloom.isDewFruit ? '#D8F3FF' : pal.blossom;
        ctx.beginPath();
        ctx.arc(bx, by, bloom.radius * 0.85, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(bx - 0.9, by - 0.9, bloom.radius * 0.34, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      if ((isHovered || isCanopyBottleneck) && tier === game.run.canopyTier) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        this.glowCache.drawGlow(
          ctx,
          isCanopyBottleneck ? 'dew' : 'lumen',
          0,
          ty - 32,
          125,
          0.22,
        );
        ctx.restore();
      }

      ctx.restore();
    }

    // Sky Barriers (1..5) — Clean subtle horizon line with side tag (NEVER blocks the painted canopy!)
    const halfW = width * 0.5;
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
        const isLightSky = sy > -560;
        const leftEdge = -Math.min(halfW - 18, 290);
        const rightEdge = Math.min(halfW - 18, 290);
        ctx.strokeStyle = isLightSky ? 'rgba(38, 60, 76, 0.30)' : 'rgba(246, 224, 160, 0.36)';
        ctx.lineWidth = 1.3;
        ctx.setLineDash([5, 6]);
        ctx.beginPath();
        ctx.moveTo(leftEdge, sy);
        ctx.lineTo(rightEdge, sy);
        ctx.stroke();
        ctx.setLineDash([]);

        // Position cleanly off to the right side of the sky instead of stamping across the leaves!
        const label = `Próxima altura: ${t(targetMeta.nameKey)}`;
        if (this.cssWidth >= 560) {
          ctx.font = `600 10.5px ${FONT_UI}`;
          const tw = ctx.measureText(label).width + 18;
          this.drawSideTag(
            ctx,
            rightEdge - tw,
            sy - 14,
            label,
            '#FDE8B2',
            'rgba(28, 34, 42, 0.78)',
            'rgba(230, 184, 86, 0.55)',
          );
        } else {
          this.drawWorldPlaque(
            ctx,
            0,
            sy - 14,
            label,
            '#FDE8B2',
            'rgba(28, 34, 42, 0.78)',
            'rgba(230, 184, 86, 0.55)',
          );
        }
        ctx.restore();
      }
    }
  }

  private drawCanopyMarkers(
    ctx: CanvasRenderingContext2D,
    game: GameState,
    flow: FlowSnapshot,
  ): void {
    const activeTierMeta = getCanopyTierMeta(game.run.canopyTier);
    const ty = getCanopyTierY(game.run.canopyTier);
    const isCanopyBottleneck = flow.bottleneck === 'canopy' && !flow.isHarmonicResonance;
    const rateLabel = `${formatDecimal(flow.effectiveRate.mul(flow.lumenValue), game.settings.notation)} LM/s`;
    const label = isCanopyBottleneck
      ? `Copa cheia · Melhore! · ${rateLabel}`
      : `Copa · ${t(activeTierMeta.nameKey)} · ${rateLabel}`;

    const badgeY = ty + 48;

    // On desktop/tablet, offset cleanly to the left with a delicate pointer so the boughs shine unobstructed!
    if (this.cssWidth >= 560) {
      ctx.save();
      ctx.font = `600 10.5px ${FONT_UI}`;
      const tw = ctx.measureText(label).width + 16;
      const rightEdge = -44;
      const border = isCanopyBottleneck ? '#4FAAD6' : '#C89B3C';
      ctx.strokeStyle = 'rgba(255, 250, 238, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(rightEdge, badgeY);
      ctx.lineTo(-14, badgeY);
      ctx.stroke();
      ctx.fillStyle = border;
      ctx.beginPath();
      ctx.arc(-14, badgeY, 2.8, 0, Math.PI * 2);
      ctx.fill();

      this.drawSideTag(
        ctx,
        rightEdge - tw,
        badgeY,
        label,
        isCanopyBottleneck ? '#D4F0FF' : '#FFF6D4',
        'rgba(26, 36, 28, 0.84)',
        border,
      );
      ctx.restore();
    } else {
      this.drawWorldPlaque(
        ctx,
        0,
        badgeY + 14,
        label,
        isCanopyBottleneck ? '#D4F0FF' : '#FFF6D4',
        'rgba(26, 36, 28, 0.84)',
        isCanopyBottleneck ? '#4FAAD6' : '#C89B3C',
      );
    }

    const canopyGId = game.meta.assignedGuardians.canopy[0];
    if (canopyGId) {
      const gDef = getGuardianDefinition(canopyGId);
      if (gDef) {
        this.drawGuardianCrest(ctx, 28, badgeY, gDef.accent, t(gDef.nameKey).slice(0, 2));
      }
    }
  }

  private drawButterflies(ctx: CanvasRenderingContext2D, animSec: number): void {
    ctx.save();
    for (const b of BUTTERFLIES) {
      const x = b.homeX + Math.sin(animSec * b.speed + b.phase) * 34;
      const y = b.homeY + Math.cos(animSec * b.speed * 1.45 + b.phase) * 14;
      const flap = Math.abs(Math.sin(animSec * 11 + b.phase));
      const wingW = 2 + flap * 4.5;

      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = b.colorA;
      ctx.beginPath();
      ctx.ellipse(-wingW * 0.65, -1.5, wingW, 3.2, -0.35, 0, Math.PI * 2);
      ctx.ellipse(wingW * 0.65, -1.5, wingW, 3.2, 0.35, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = b.colorB;
      ctx.beginPath();
      ctx.ellipse(-wingW * 0.45, 2, wingW * 0.65, 2.2, 0.25, 0, Math.PI * 2);
      ctx.ellipse(wingW * 0.45, 2, wingW * 0.65, 2.2, -0.25, 0, Math.PI * 2);
      ctx.fill();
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
      ctx.lineWidth = 2.2;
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

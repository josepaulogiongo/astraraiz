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
import { getBiomeById, MAX_ROOT_NODE } from '../data/biomes';
import { getCanopyTierMeta } from '../data/canopy';
import { getGuardianDefinition } from '../data/guardians';
import { getPlanetDefinition, PLANETS } from '../data/planets';
import { t } from '../i18n';
import { CameraController } from './CameraController';
import { GlowCache, type GlowKey } from './GlowCache';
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

const CULL_MARGIN_PX = 240;
const BATTERY_SAVER_FRAME_MS = 1000 / 30;
const TEMP_COLOR_TABULAR = '600 13px system-ui, -apple-system, sans-serif';

interface SymphonyWave {
  t: number; // 0 bottom -> 1 top
  speed: number;
  tier: 2 | 3;
}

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
  return Math.min(34, 17 + Math.log10(Math.max(1, trunkLevel) + 1) * 7.5);
}

function computeSapSpawnInterval(trunkRateLog: number): number {
  const rateFactor = Math.max(0, Math.min(1, (trunkRateLog - 0.3) / 6.5));
  return 0.52 - rateFactor * 0.39;
}

function computeSapOrbSpeed(trunkRateLog: number): number {
  const rateFactor = Math.max(0, Math.min(1, (trunkRateLog - 0.3) / 6.5));
  return 0.22 + rateFactor * 0.32;
}

export class TreeCanvasRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private camera: CameraController;
  private getSnapshot: () => RenderSnapshot;
  private glowCache = new GlowCache();
  private particles = new ParticlePool();
  private symphonyWaves: SymphonyWave[] = [];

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
        ev.color ?? '#FACC15',
        ev.scale ?? 1,
      );
      return;
    }

    if (ev.type === 'shake') {
      this.camera.triggerShake(
        ev.intensity ?? 4,
        ev.duration ?? 0.22,
        reducedMotion,
      );
      return;
    }

    if (ev.type === 'unlockRoot' && ev.rootId !== undefined) {
      const y = getRootNodeY(ev.rootId);
      const biome = getBiomeById(Math.floor((ev.rootId - 1) / 5) + 1);
      this.particles.spawnBurst(0, y, biome.glowKey, 24, 175, batterySaver, reducedMotion);
      this.camera.triggerShake(5.5, 0.28, reducedMotion);
      return;
    }

    if (ev.type === 'unlockCanopy') {
      const tier = Math.max(1, Math.min(6, ev.canopyTier ?? 2));
      const y = getCanopyTierY(tier);
      const meta = getCanopyTierMeta(tier);
      this.particles.spawnBurst(0, y, meta.glowKey, 28, 195, batterySaver, reducedMotion);
      this.particles.spawnBurst(0, y - 20, 'dew', 16, 150, batterySaver, reducedMotion);
      this.camera.triggerShake(6.5, 0.32, reducedMotion);
      return;
    }

    if (ev.type === 'barrierBreak' && ev.worldY !== undefined) {
      const glow = ev.glow ?? 'lumen';
      this.particles.spawnBurst(0, ev.worldY, glow, 36, 230, batterySaver, reducedMotion);
      this.particles.spawnBurst(-80, ev.worldY, 'white', 16, 185, batterySaver, reducedMotion);
      this.particles.spawnBurst(80, ev.worldY, 'white', 16, 185, batterySaver, reducedMotion);
      this.camera.triggerShake(7.5, 0.38, reducedMotion);
      return;
    }

    if (ev.type === 'symphony') {
      this.symphonyWaves.push({
        t: 0,
        speed: ev.symphonyTier === 3 ? 0.62 : 0.48,
        tier: ev.symphonyTier ?? 2,
      });
      this.camera.triggerShake(ev.symphonyTier === 3 ? 6 : 3.5, 0.3, reducedMotion);
      return;
    }

    if (ev.type === 'guardianActivate' && ev.worldY !== undefined) {
      this.particles.spawnBurst(
        ev.worldX ?? 0,
        ev.worldY,
        ev.glow ?? 'violet',
        20,
        155,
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
          26,
          190,
          batterySaver,
          reducedMotion,
        );
      }
      this.camera.triggerShake(6.5, 0.45, reducedMotion);
      return;
    }

    if ((ev.type === 'eventSpawn' || ev.type === 'eventCatch') && ev.worldY !== undefined) {
      this.particles.spawnBurst(
        ev.worldX ?? 0,
        ev.worldY,
        ev.glow ?? 'starGold',
        ev.type === 'eventCatch' ? 28 : 14,
        ev.type === 'eventCatch' ? 190 : 110,
        batterySaver,
        reducedMotion,
      );
      if (ev.type === 'eventCatch') {
        this.camera.triggerShake(4.2, 0.22, reducedMotion);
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
      this.particles.spawnSapOrb(
        i % 3,
        3,
        bottomY,
        topY,
        halfW,
        0.25,
        'sap',
        9,
        battery,
      );
      const p = this.particles.particles[this.particles.getActiveCount() - 1];
      if (p) {
        p.t = i * 0.22;
      }
    }

    for (let i = 0; i < 10; i += 1) {
      const isSky = i % 2 === 0;
      this.particles.spawnAmbient(
        isSky ? 'firefly' : 'spore',
        (Math.random() - 0.5) * 320,
        isSky ? -60 - Math.random() * 240 : 60 + Math.random() * 280,
        isSky ? 'leaf' : 'emerald',
        isSky ? 5 : 4.5,
        4 + Math.random() * 3,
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

    // Periodically sync adaptive ambient drone tone with camera position
    this.ambientSyncTimer += dtSec;
    if (this.ambientSyncTimer >= 0.25) {
      this.ambientSyncTimer = 0;
      soundEngine.syncAmbient(
        game.settings.ambientVolume,
        game.settings.muted,
        getAmbientToneForWorldY(this.camera.y),
      );
    }

    // Symphony light waves advancing from roots to canopy
    const nowMs = Date.now();
    const symphony = getSymphonyStatus(game, nowMs);
    if (symphony.tier >= 2 && !reducedMotion) {
      const activeTier: 2 | 3 = symphony.tier === 3 ? 3 : 2;
      this.symphonyWaveTimer += dtSec;
      const interval = activeTier === 3 ? 1.15 : 1.8;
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

    // Spawn xylem sap orbs proportional to real trunk throughput.
    const trunkLogRaw = flow.trunkRate.gt(0) ? flow.trunkRate.log10().toNumber() : 0;
    const trunkRateLog = Number.isFinite(trunkLogRaw) ? Math.max(0, trunkLogRaw) : 0;
    const orbInterval = computeSapSpawnInterval(trunkRateLog) * (batterySaver ? 1.55 : 1);
    const orbSpeed = computeSapOrbSpeed(trunkRateLog);
    const veinCount = Math.min(5, Math.max(3, 2 + Math.floor(game.run.trunkLevel / 12) + Math.min(2, game.run.canopyTier)));
    const trunkHalfW = computeTrunkHalfWidth(game.run.trunkLevel);
    const bottomY = getRootNodeY(deepest);
    const topY = getCanopyTierY(game.run.canopyTier) + 32;

    this.sapSpawnTimer += dtSec;
    if (this.sapSpawnTimer >= orbInterval) {
      this.sapSpawnTimer = 0;
      const glow: GlowKey = symphony.tier >= 2
        ? 'starGold'
        : flow.isHarmonicResonance
          ? 'lumen'
          : flow.bottleneck === 'trunk'
            ? 'amber'
            : flow.bottleneck === 'canopy'
              ? 'cyan'
              : 'sap';
      const orbRadius = symphony.tier >= 2 ? 12.5 : flow.isHarmonicResonance ? 11.5 : 9 + Math.min(3.5, trunkRateLog * 0.45);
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

    // Spawn atmospheric spores & fireflies near visible viewport.
    this.ambientSpawnTimer += dtSec;
    const ambientInterval = batterySaver ? 0.55 : 0.24;
    if (this.ambientSpawnTimer >= ambientInterval) {
      this.ambientSpawnTimer = 0;
      const viewTop = this.camera.screenToWorldY(0, this.cssHeight);
      const viewBottom = this.camera.screenToWorldY(this.cssHeight, this.cssHeight);
      const spawnY = viewTop + Math.random() * (viewBottom - viewTop);
      const spawnX = (Math.random() - 0.5) * Math.max(340, this.cssWidth * 0.92);

      if (spawnY < GROUND_Y - 12) {
        const tierGlow: GlowKey =
          spawnY < -1600
            ? 'cosmic'
            : spawnY < -1200
              ? 'starGold'
              : spawnY < -900
                ? 'dew'
                : spawnY < -620
                  ? 'aurora'
                  : spawnY < -330
                    ? 'cloudGold'
                    : 'leaf';
        this.particles.spawnAmbient('firefly', spawnX, spawnY, tierGlow, 4.8, 4.4 + Math.random() * 2.5, batterySaver);
      } else if (spawnY > GROUND_Y + 25) {
        const biomeIdx = Math.min(
          6,
          Math.max(1, Math.floor((spawnY - GROUND_Y) / (135 * 5)) + 1),
        );
        const biome = getBiomeById(biomeIdx);
        this.particles.spawnAmbient('spore', spawnX, spawnY, biome.glowKey, 4.5, 4.5 + Math.random() * 3.0, batterySaver);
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

    // 1. Background sky (6 layers) & underground biome bands (6 biomes)
    this.drawBackground(ctx, width, height, viewTop, viewBottom, centerX, camOffsetY, game, animSec);

    ctx.save();
    ctx.translate(centerX, camOffsetY);

    // 2. Ground horizon line & moss collar
    if (viewTop <= GROUND_Y + 80 && viewBottom >= GROUND_Y - 80) {
      this.drawGroundLine(ctx, width, flow, animSec);
    }

    // 3. Soil Barriers (5 underground geological barriers)
    this.drawSoilBarriers(ctx, width, game, viewTop, viewBottom, animSec);

    const deepest = getDeepestUnlockedRootId(game);
    const trunkBottomY = getRootNodeY(deepest) + 18;
    const trunkTopY = getCanopyTierY(game.run.canopyTier) + 12;
    const trunkHalfW = computeTrunkHalfWidth(game.run.trunkLevel);

    // 4. Root nodes (1..30, culled vertically)
    this.drawRoots(ctx, game, flow, viewTop, viewBottom, animSec);

    // 5. Trunk, xylem veins, harmonic & symphony auras
    this.drawTrunkAndVeins(ctx, game, flow, symphony.tier, trunkBottomY, trunkTopY, trunkHalfW, animSec);

    // 6. Canopy tiers (1..6) & Sky Barriers (1..5)
    this.drawCanopyAndSkyBarriers(ctx, width, game, flow, viewTop, viewBottom, animSec);

    // 6b. Dormant / Awakening Stellar Core above Canopy Tier 6
    if (viewTop <= -1960 && viewBottom >= -2320) {
      this.drawStellarCore(ctx, game, animSec);
    }

    // 7. Symphony Bioluminescent light waves
    this.drawSymphonyWaves(ctx, trunkBottomY, trunkTopY, trunkHalfW);

    // 8. Additive bioluminescent particles
    this.drawParticles(ctx, viewTop, viewBottom);

    // 9. Rare Active World Event (Esporo, Cometa de Orvalho, Nó de Ressonância)
    if (game.run.activeEvent) {
      this.drawActiveWorldEvent(ctx, game.run.activeEvent, nowMs, animSec);
    }

    // 10. Floating tap/upgrade feedback texts
    this.drawFloatingTexts(ctx);

    ctx.restore();

    // 11. Subtle planetary atmosphere tint overlay (including Nebulosa Éter 5-min phase shift)
    this.drawPlanetAtmosphereTint(ctx, width, height, game);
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
        topColor = 'rgba(18, 60, 86, 0.30)';
        bottomColor = 'rgba(10, 32, 56, 0.24)';
      } else if (phase === 'solar') {
        topColor = 'rgba(90, 36, 12, 0.32)';
        bottomColor = 'rgba(60, 18, 12, 0.24)';
      } else {
        topColor = 'rgba(64, 22, 92, 0.34)';
        bottomColor = 'rgba(28, 10, 56, 0.26)';
      }
    }
    ctx.save();
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, topColor);
    grad.addColorStop(1, bottomColor);
    ctx.fillStyle = grad;
    ctx.globalAlpha = 0.42;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  private drawStellarCore(ctx: CanvasRenderingContext2D, game: GameState, animSec: number): void {
    const coreY = -2120;
    const pulse = 0.88 + Math.sin(animSec * 2.4) * 0.12;
    const frags = game.meta.coreFragments;
    const ready = frags >= 5 && game.meta.stellarBridgeCharge >= 100;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    this.glowCache.drawGlow(ctx, ready ? 'starGold' : 'cosmic', 0, coreY, (ready ? 115 : 82) * pulse, ready ? 0.92 : 0.62);
    this.glowCache.drawGlow(ctx, 'white', 0, coreY, (ready ? 40 : 28) * pulse, ready ? 0.95 : 0.7);
    ctx.restore();

    ctx.save();
    // Orbital ring showing the 5 planet fragments
    ctx.strokeStyle = ready ? 'rgba(254, 240, 138, 0.75)' : 'rgba(192, 132, 252, 0.38)';
    ctx.lineWidth = ready ? 2.2 : 1.4;
    ctx.beginPath();
    ctx.arc(0, coreY, 64, 0, Math.PI * 2);
    ctx.stroke();

    PLANETS.forEach((p, idx) => {
      const lit = game.meta.completedPlanets.includes(p.id);
      const ang = animSec * (ready ? 0.55 : 0.25) + (idx * Math.PI * 2) / 5 - Math.PI / 2;
      const rx = Math.cos(ang) * 64;
      const ry = coreY + Math.sin(ang) * 64;
      if (lit) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        this.glowCache.drawGlow(ctx, p.glowKey, rx, ry, 18, 0.85);
        ctx.restore();
      }
      ctx.fillStyle = lit ? p.accent : 'rgba(148, 163, 184, 0.28)';
      ctx.strokeStyle = lit ? '#FEF9C3' : 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(rx, ry, lit ? 6.5 : 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });

    this.drawWorldBadge(
      ctx,
      0,
      coreY + 86,
      ready ? '✨ NÚCLEO PRONTO' : `Núcleo Estelar · ${frags}/5`,
      ready ? '#FEF08A' : '#E879F9',
      'rgba(10, 7, 24, 0.84)',
    );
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
    ctx.fillStyle = '#090714';
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.translate(0, camOffsetY);

    const skyBands: Array<{ tier: 1 | 2 | 3 | 4 | 5 | 6; top: number; bottom: number }> = [
      { tier: 6, top: -2400, bottom: -1730 },
      { tier: 5, top: -1730, bottom: -1360 },
      { tier: 4, top: -1360, bottom: -1010 },
      { tier: 3, top: -1010, bottom: -675 },
      { tier: 2, top: -675, bottom: -355 },
      { tier: 1, top: -355, bottom: GROUND_Y },
    ];

    for (const band of skyBands) {
      if (viewBottom < band.top - 10 || viewTop > band.bottom + 10) {
        continue;
      }
      const meta = getCanopyTierMeta(band.tier);
      const grad = ctx.createLinearGradient(0, band.top, 0, band.bottom);
      grad.addColorStop(0, meta.skyTop);
      grad.addColorStop(1, meta.skyBottom);
      ctx.fillStyle = grad;
      ctx.fillRect(0, band.top, width, band.bottom - band.top + 2);
    }

    // Tier 1 silhouette forest hills
    if (viewTop < GROUND_Y + 10 && viewBottom > -350) {
      ctx.fillStyle = 'rgba(11, 22, 24, 0.55)';
      ctx.beginPath();
      ctx.moveTo(0, GROUND_Y);
      for (let x = 0; x <= width + 80; x += 80) {
        const wave = Math.sin(x * 0.011 + 0.8) * 26 + Math.cos(x * 0.023) * 14;
        ctx.lineTo(x, -42 + wave);
      }
      ctx.lineTo(width, GROUND_Y);
      ctx.closePath();
      ctx.fill();
    }

    // Tier 2 clouds & sunbeams
    if (viewTop < -330 && viewBottom > -700) {
      if (game.run.canopyTier >= 2) {
        ctx.save();
        ctx.globalAlpha = 0.08 + Math.sin(animSec * 0.45) * 0.02;
        ctx.fillStyle = '#FDE68A';
        for (let i = -1; i <= 1; i += 1) {
          ctx.beginPath();
          const baseX = centerX + i * 160;
          ctx.moveTo(baseX - 30, -680);
          ctx.lineTo(baseX + 55, -680);
          ctx.lineTo(baseX + 145, -340);
          ctx.lineTo(baseX + 15, -340);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }
      const bands = getCloudBands();
      for (const band of bands) {
        if (band.y + band.height < viewTop || band.y - band.height > viewBottom) {
          continue;
        }
        const drift =
          ((animSec * band.speed + (band.offsetX + 1) * width * 0.5) %
            (width + band.width * 2)) -
          band.width;
        ctx.fillStyle =
          game.run.canopyTier >= 2
            ? `rgba(253, 230, 138, ${band.alpha.toFixed(3)})`
            : `rgba(148, 163, 184, ${(band.alpha * 0.48).toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(drift, band.y, band.width * 0.5, band.height * 0.5, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Tier 3 aurora ribbons
    if (viewTop < -660 && viewBottom > -1040) {
      ctx.save();
      for (let i = 0; i < 3; i += 1) {
        const yBase = -760 - i * 80;
        ctx.strokeStyle = i % 2 === 0 ? 'rgba(52, 211, 153, 0.16)' : 'rgba(129, 140, 248, 0.18)';
        ctx.lineWidth = 24;
        ctx.beginPath();
        for (let x = 0; x <= width; x += 48) {
          const wave = Math.sin(x * 0.008 + animSec * 0.55 + i * 2) * 26;
          if (x === 0) ctx.moveTo(x, yBase + wave);
          else ctx.lineTo(x, yBase + wave);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    // Stars for Tiers 3–6 (Estratosfera -> Coroa Estelar)
    if (viewTop < -675) {
      const stars = getSkyStars();
      for (const star of stars) {
        if (star.y < viewTop - 10 || star.y > viewBottom + 10) {
          continue;
        }
        const sx = (star.x * 0.5 + 0.5) * width;
        const twinkle = 0.65 + Math.sin(animSec * 2.2 + star.phase) * 0.35;
        ctx.fillStyle = `rgba(248, 250, 252, ${(star.alpha * twinkle).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(sx, star.y, star.radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Tier 5 glowing planetary curvature arc
    if (viewTop < -1320 && viewBottom > -1760) {
      ctx.save();
      const gradArc = ctx.createRadialGradient(centerX, -980, 420, centerX, -980, 620);
      gradArc.addColorStop(0, 'rgba(56, 189, 248, 0)');
      gradArc.addColorStop(0.75, 'rgba(251, 191, 36, 0.16)');
      gradArc.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = gradArc;
      ctx.beginPath();
      ctx.arc(centerX, -980, 620, Math.PI * 1.15, Math.PI * 1.85);
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.25)';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
    }

    // Tier 6 Cosmic Nebula & dormant Núcleo Estelar
    if (viewTop < -1720) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const corePulse = 0.8 + Math.sin(animSec * 1.8) * 0.2;
      this.glowCache.drawGlow(ctx, 'cosmic', centerX, -2060, 175 * corePulse, 0.42);
      this.glowCache.drawGlow(ctx, 'starGold', centerX, -2060, 82 * corePulse, 0.65);
      ctx.restore();
    }

    // 6 Underground Biomes (0 .. 4500)
    const biomeRanges: Array<{ id: 1 | 2 | 3 | 4 | 5 | 6; top: number; bottom: number }> = [
      { id: 1, top: GROUND_Y, bottom: getBiomeBoundaryY(1) },
      { id: 2, top: getBiomeBoundaryY(1), bottom: getBiomeBoundaryY(2) },
      { id: 3, top: getBiomeBoundaryY(2), bottom: getBiomeBoundaryY(3) },
      { id: 4, top: getBiomeBoundaryY(3), bottom: getBiomeBoundaryY(4) },
      { id: 5, top: getBiomeBoundaryY(4), bottom: getBiomeBoundaryY(5) },
      { id: 6, top: getBiomeBoundaryY(5), bottom: 4550 },
    ];

    for (const br of biomeRanges) {
      if (viewBottom < br.top - 10 || viewTop > br.bottom + 10) {
        continue;
      }
      const biome = getBiomeById(br.id);
      const grad = ctx.createLinearGradient(0, br.top, 0, br.bottom);
      grad.addColorStop(0, biome.bgTop);
      grad.addColorStop(1, biome.bgBottom);
      ctx.fillStyle = grad;
      ctx.fillRect(0, br.top, width, br.bottom - br.top + 4);

      // Subtle geological strata contour lines
      ctx.strokeStyle = `${biome.accent}14`;
      ctx.lineWidth = 1;
      for (let y = br.top + 70; y < br.bottom - 30; y += 98) {
        if (y < viewTop || y > viewBottom) {
          continue;
        }
        ctx.beginPath();
        ctx.moveTo(0, y);
        for (let x = 0; x <= width; x += 64) {
          const wave =
            br.id % 2 === 0
              ? Math.cos(x * 0.017 + y * 0.03) * 10
              : Math.sin(x * 0.014 + y * 0.04) * 8;
          ctx.lineTo(x, y + wave);
        }
        ctx.stroke();
      }
    }

    // Subtle vertical vignette focusing eyes on the World Tree
    const vignette = ctx.createLinearGradient(0, viewTop, width, viewTop);
    vignette.addColorStop(0, 'rgba(4, 5, 12, 0.48)');
    vignette.addColorStop(0.22, 'rgba(4, 5, 12, 0)');
    vignette.addColorStop(0.78, 'rgba(4, 5, 12, 0)');
    vignette.addColorStop(1, 'rgba(4, 5, 12, 0.48)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, viewTop, width, viewBottom - viewTop);

    ctx.restore();
  }

  private drawGroundLine(
    ctx: CanvasRenderingContext2D,
    width: number,
    flow: FlowSnapshot,
    animSec: number,
  ): void {
    const halfW = width * 0.5 + 40;
    const pulse = 0.55 + Math.sin(animSec * 2.1) * 0.2;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    this.glowCache.drawGlow(
      ctx,
      flow.isHarmonicResonance ? 'lumen' : 'emerald',
      0,
      GROUND_Y,
      92,
      0.22 * pulse,
    );
    ctx.restore();

    ctx.fillStyle = '#192a1e';
    ctx.beginPath();
    ctx.moveTo(-halfW, GROUND_Y + 18);
    for (let x = -halfW; x <= halfW; x += 48) {
      const mound = Math.exp(-(x * x) / (110 * 110)) * -12;
      ctx.lineTo(x, GROUND_Y + mound + Math.sin(x * 0.04) * 3);
    }
    ctx.lineTo(halfW, GROUND_Y + 18);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = flow.isHarmonicResonance
      ? 'rgba(250, 204, 21, 0.55)'
      : 'rgba(74, 222, 128, 0.42)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = -halfW; x <= halfW; x += 48) {
      const mound = Math.exp(-(x * x) / (110 * 110)) * -12;
      const y = GROUND_Y + mound + Math.sin(x * 0.04) * 3;
      if (x === -halfW) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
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
      const pulse = 0.65 + Math.sin(animSec * 2.8 + barrier.id) * 0.35;

      ctx.save();
      if (!broken) {
        // Sealed glowing strategic barrier slab
        ctx.fillStyle = `${barrier.accentColor}1E`;
        ctx.fillRect(-halfW, by - 9, halfW * 2, 18);
        ctx.strokeStyle = barrier.accentColor;
        ctx.globalAlpha = 0.6 + pulse * 0.35;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        for (let x = -halfW; x <= halfW; x += 36) {
          const y = by + Math.sin(x * 0.025 + barrier.id) * 5;
          if (x === -halfW) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.globalAlpha = 1;
        this.drawWorldBadge(
          ctx,
          0,
          by,
          `🔒 ${t(barrier.nameKey)}`,
          barrier.accentColor,
          'rgba(10, 14, 24, 0.92)',
        );
      } else {
        // Broken luminous threshold
        ctx.strokeStyle = `${nextBiome.accent}55`;
        ctx.lineWidth = 1.6;
        ctx.setLineDash([7, 7]);
        ctx.beginPath();
        for (let x = -halfW; x <= halfW; x += 36) {
          const y = by + Math.sin(x * 0.025) * 5;
          if (x === -halfW) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.font = '600 10px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'right';
        ctx.fillStyle = `${nextBiome.accent}CC`;
        ctx.fillText(t(nextBiome.nameKey).toUpperCase(), Math.min(halfW - 44, 240), by - 10);
      }
      ctx.restore();
    }
  }

  private drawRoots(
    ctx: CanvasRenderingContext2D,
    game: GameState,
    flow: FlowSnapshot,
    viewTop: number,
    viewBottom: number,
    animSec: number,
  ): void {
    const pulse = 0.75 + Math.sin(animSec * 2.8) * 0.25;
    const rootsBottleneck = flow.bottleneck === 'roots' && !flow.isHarmonicResonance;

    for (let id = 1; id <= MAX_ROOT_NODE; id += 1) {
      const node = game.run.roots[id];
      const prevUnlocked = id === 1 || Boolean(game.run.roots[id - 1]?.unlocked);
      if (!node || (!node.unlocked && !prevUnlocked)) {
        continue;
      }

      const geom = getRootGeometry(id);
      if (geom.y + 115 < viewTop || geom.y - 85 > viewBottom) {
        continue;
      }

      const biome = getBiomeById(geom.biomeId);
      const isUnlocked = node.unlocked;
      const glowKey: GlowKey = biome.glowKey;

      if (!isUnlocked) {
        ctx.save();
        ctx.globalAlpha = 0.34;
        ctx.strokeStyle = biome.soilStroke;
        ctx.lineCap = 'round';
        for (const branch of geom.branches) {
          ctx.lineWidth = branch.main.width * 0.75;
          strokeBezier(ctx, branch.main);
        }
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = biome.accent;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(0, geom.y, 17, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = biome.accent;
        ctx.font = '600 10px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`#${id}`, 0, geom.y);
        ctx.restore();
        continue;
      }

      const levelGrowth = Math.min(1, 0.25 + node.level / 40);
      const visibleSubs = Math.min(4, Math.max(1, Math.ceil(node.level / 4) + 1));

      ctx.save();
      ctx.lineCap = 'round';
      for (const branch of geom.branches) {
        ctx.strokeStyle = biome.soilStroke;
        ctx.lineWidth = branch.main.width + levelGrowth * 2.5;
        strokeBezier(ctx, branch.main);

        ctx.strokeStyle = biome.accent;
        ctx.globalAlpha = 0.48 + levelGrowth * 0.38;
        ctx.lineWidth = 1.8 + levelGrowth * 1.6;
        strokeBezier(ctx, branch.main);

        ctx.globalAlpha = 0.72;
        for (let s = 0; s < visibleSubs && s < branch.subBranches.length; s += 1) {
          const sub = branch.subBranches[s]!;
          ctx.strokeStyle = biome.soilStroke;
          ctx.lineWidth = sub.width + 1.4;
          strokeBezier(ctx, sub);

          ctx.strokeStyle = biome.accentSecondary;
          ctx.lineWidth = 1.1 + levelGrowth * 0.6;
          strokeBezier(ctx, sub);
        }
      }
      ctx.restore();

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const branch of geom.branches) {
        for (let n = 0; n < branch.nodules.length; n += 1) {
          if (n >= visibleSubs && n < 4) {
            continue;
          }
          const nod = branch.nodules[n]!;
          const shimmer = 0.55 + Math.sin(animSec * 3.1 + nod.phase) * 0.35;
          this.glowCache.drawGlow(
            ctx,
            glowKey,
            nod.x,
            nod.y,
            nod.radius * 3.2,
            shimmer * (0.48 + levelGrowth * 0.4),
          );
        }
      }

      if (rootsBottleneck) {
        this.glowCache.drawGlow(ctx, 'emerald', 0, geom.y, 44 * (0.9 + pulse * 0.2), 0.55 * pulse);
      } else {
        this.glowCache.drawGlow(ctx, glowKey, 0, geom.y, 32, 0.38);
      }
      ctx.restore();

      const progress = getMilestoneProgress(node.level);
      ctx.save();
      ctx.fillStyle = '#0c1420';
      ctx.beginPath();
      ctx.arc(0, geom.y, 19, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, geom.y, 19, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = rootsBottleneck ? '#4ADE80' : biome.accent;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(
        0,
        geom.y,
        19,
        -Math.PI / 2,
        -Math.PI / 2 + Math.PI * 2 * Math.max(0.06, progress.ratio),
      );
      ctx.stroke();

      ctx.font = TEMP_COLOR_TABULAR;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(`R${id}`, 0, geom.y - 4);
      ctx.font = '600 9px system-ui, -apple-system, sans-serif';
      ctx.fillStyle = biome.accent;
      ctx.fillText(`Nv ${node.level}`, 0, geom.y + 8);
      ctx.restore();

      // Assigned Biome Guardian icon badge on the first root of each biome
      if ((id - 1) % 5 === 0) {
        const gId = game.meta.assignedGuardians.roots[geom.biomeId];
        if (gId) {
          const gDef = getGuardianDefinition(gId);
          if (gDef) {
            ctx.save();
            ctx.fillStyle = 'rgba(10, 14, 24, 0.9)';
            ctx.strokeStyle = gDef.accent;
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.arc(32, geom.y - 12, 11, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.font = '12px system-ui, -apple-system, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(gDef.icon, 32, geom.y - 11.5);
            ctx.restore();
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
    const pulse = 0.72 + Math.sin(animSec * 2.6) * 0.28;
    const isHarmonic = flow.isHarmonicResonance;
    const trunkBottleneck = flow.bottleneck === 'trunk' && !isHarmonic;
    const canopyBottleneck = flow.bottleneck === 'canopy' && !isHarmonic;

    // Harmonic Resonance or Symphony aura enveloping the trunk
    if (isHarmonic || symphonyTier >= 2) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const gradAura = ctx.createLinearGradient(0, bottomY, 0, topY);
      if (symphonyTier === 3) {
        gradAura.addColorStop(0, 'rgba(74, 222, 128, 0.16)');
        gradAura.addColorStop(0.45, `rgba(250, 204, 21, ${(0.28 * pulse).toFixed(3)})`);
        gradAura.addColorStop(0.8, 'rgba(192, 132, 252, 0.22)');
        gradAura.addColorStop(1, 'rgba(244, 114, 182, 0.2)');
      } else {
        gradAura.addColorStop(0, 'rgba(52, 211, 153, 0.08)');
        gradAura.addColorStop(0.5, `rgba(250, 204, 21, ${((symphonyTier === 2 ? 0.24 : 0.18) * pulse).toFixed(3)})`);
        gradAura.addColorStop(1, 'rgba(134, 239, 172, 0.12)');
      }
      ctx.fillStyle = gradAura;
      const auraW = symphonyTier >= 2 ? halfW * 3.4 : halfW * 2.6;
      ctx.fillRect(-auraW, topY, auraW * 2, bottomY - topY);
      ctx.restore();
    }

    const topHalfW = halfW * 0.62;
    const baseHalfW = halfW * 1.48;

    const barkGrad = ctx.createLinearGradient(-baseHalfW, 0, baseHalfW, 0);
    barkGrad.addColorStop(0, '#0f1614');
    barkGrad.addColorStop(0.28, '#233128');
    barkGrad.addColorStop(0.52, '#2e3f32');
    barkGrad.addColorStop(0.76, '#1f2b23');
    barkGrad.addColorStop(1, '#0d1311');

    ctx.save();
    ctx.fillStyle = barkGrad;
    ctx.beginPath();
    ctx.moveTo(-topHalfW, topY);
    ctx.bezierCurveTo(-halfW * 0.72, -80, -halfW * 0.95, -15, -baseHalfW, GROUND_Y + 26);
    ctx.lineTo(-halfW * 0.68, bottomY);
    ctx.lineTo(halfW * 0.68, bottomY);
    ctx.lineTo(baseHalfW, GROUND_Y + 26);
    ctx.bezierCurveTo(halfW * 0.95, -15, halfW * 0.72, -80, topHalfW, topY);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle =
      symphonyTier >= 2
        ? 'rgba(254, 240, 138, 0.68)'
        : isHarmonic
          ? 'rgba(250, 204, 21, 0.45)'
          : 'rgba(134, 239, 172, 0.22)';
    ctx.lineWidth = symphonyTier >= 2 ? 2.2 : 1.5;
    ctx.stroke();

    const veinCount = Math.min(5, Math.max(3, 2 + Math.floor(game.run.trunkLevel / 12) + Math.min(2, game.run.canopyTier)));
    ctx.lineCap = 'round';
    for (let v = 0; v < veinCount; v += 1) {
      const normalized = veinCount === 1 ? 0 : (v / (veinCount - 1)) * 2 - 1;
      ctx.beginPath();
      const steps = 24;
      for (let s = 0; s <= steps; s += 1) {
        const tVal = s / steps;
        const sway = Math.sin(tVal * Math.PI * 3 + v * 1.35) * (halfW * 0.2);
        const taper = 1 - tVal * 0.28;
        const x = normalized * halfW * 0.62 * taper + sway;
        const y = bottomY + (topY - bottomY) * tVal;
        if (s === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle =
        symphonyTier >= 2
          ? 'rgba(254, 240, 138, 0.5)'
          : isHarmonic
            ? 'rgba(250, 204, 21, 0.34)'
            : trunkBottleneck
              ? 'rgba(245, 158, 11, 0.36)'
              : 'rgba(52, 211, 153, 0.28)';
      ctx.lineWidth = 3.2;
      ctx.stroke();
    }
    ctx.restore();

    const subRatio = flow.subBufferCap.gt(0)
      ? Math.min(1, game.run.rawSapBuffer.div(flow.subBufferCap).toNumber())
      : 0;
    const subGlowRadius = 30 + (trunkBottleneck ? 18 * pulse : subRatio * 14);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    this.glowCache.drawGlow(
      ctx,
      trunkBottleneck ? 'amber' : isHarmonic ? 'lumen' : 'sap',
      0,
      GROUND_Y + 32,
      subGlowRadius,
      trunkBottleneck ? 0.62 * pulse : 0.34 + subRatio * 0.25,
    );

    if (canopyBottleneck) {
      this.glowCache.drawGlow(ctx, 'cyan', 0, -128, 46 * (0.9 + pulse * 0.2), 0.58 * pulse);
    }
    ctx.restore();

    // Trunk heart emblem
    ctx.save();
    ctx.fillStyle = '#0d1814';
    ctx.strokeStyle = trunkBottleneck ? '#F59E0B' : isHarmonic ? '#FACC15' : '#34D399';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, -48, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.font = '700 10px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = trunkBottleneck ? '#FDE68A' : isHarmonic ? '#FEF08A' : '#A7F3D0';
    ctx.fillText(`Nv ${game.run.trunkLevel}`, 0, -48);
    ctx.restore();

    // Trunk Guardian badge
    const trunkGId = game.meta.assignedGuardians.trunk[0];
    if (trunkGId) {
      const gDef = getGuardianDefinition(trunkGId);
      if (gDef) {
        ctx.save();
        ctx.fillStyle = 'rgba(10, 14, 24, 0.9)';
        ctx.strokeStyle = gDef.accent;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(32, -48, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.font = '12px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(gDef.icon, 32, -47.5);
        ctx.restore();
      }
    }

    if (trunkBottleneck) {
      this.drawWorldBadge(ctx, 0, GROUND_Y + 62, '⚡ Tronco saturado', '#F59E0B', 'rgba(30, 18, 6, 0.86)');
    } else if (canopyBottleneck) {
      this.drawWorldBadge(ctx, 0, -158, '⚡ Copa saturada', '#22D3EE', 'rgba(8, 28, 38, 0.86)');
    } else if (symphonyTier >= 2) {
      this.drawWorldBadge(
        ctx,
        0,
        -92,
        symphonyTier === 3 ? '🎵 Sinfonia +150%' : '🎵 Dueto +50%',
        '#FEF08A',
        'rgba(36, 20, 48, 0.9)',
      );
    } else if (isHarmonic) {
      const bonusPct = Math.round(flow.harmonicMultiplier.sub(1).mul(100).toNumber());
      this.drawWorldBadge(ctx, 0, -90, `✨ Ressonância +${bonusPct}%`, '#FACC15', 'rgba(28, 24, 6, 0.86)');
    }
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
    const pulse = 0.72 + Math.sin(animSec * 2.2) * 0.28;
    const isCanopyBottleneck = flow.bottleneck === 'canopy' && !flow.isHarmonicResonance;

    for (let tier = 1; tier <= 6; tier += 1) {
      if (tier > game.run.canopyTier) {
        break;
      }
      const ty = getCanopyTierY(tier);
      if (ty + 220 < viewTop || ty - 220 > viewBottom) {
        continue;
      }
      const meta = getCanopyTierMeta(tier);
      const geom = getCanopyGeometry(tier as 1 | 2 | 3 | 4 | 5 | 6);

      ctx.save();
      ctx.lineCap = 'round';
      for (const branch of geom.branches) {
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.75)';
        ctx.lineWidth = branch.width;
        strokeBezier(ctx, branch);
        ctx.strokeStyle = `${meta.glowColor}78`;
        ctx.lineWidth = 2;
        strokeBezier(ctx, branch);
      }

      for (const c of geom.clusters) {
        const sway =
          Math.sin(animSec * 1.1 + c.phase) *
          (game.settings.reducedMotion ? 0 : 2.6);
        ctx.save();
        ctx.translate(c.x + sway, c.y);
        ctx.rotate(c.angle);
        ctx.fillStyle = `${meta.skyBottom}BB`;
        ctx.beginPath();
        ctx.ellipse(0, 0, c.rx, c.ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `${meta.glowColor}55`;
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      this.glowCache.drawGlow(
        ctx,
        isCanopyBottleneck && tier === game.run.canopyTier ? 'cyan' : meta.glowKey,
        0,
        ty - 32,
        135 + tier * 10,
        isCanopyBottleneck && tier === game.run.canopyTier ? 0.38 * pulse : 0.28,
      );
      for (const bloom of geom.blooms) {
        const bPulse = 0.65 + Math.sin(animSec * 2.8 + bloom.phase) * 0.35;
        this.glowCache.drawGlow(
          ctx,
          bloom.isDewFruit ? (tier >= 5 ? 'starGold' : 'dew') : 'lumen',
          bloom.x,
          bloom.y,
          bloom.radius * 4.5,
          bPulse * 0.88,
        );
      }
      ctx.restore();
    }

    // Sky Barriers (1..5)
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
        ctx.strokeStyle = `${barrier.accentColor}88`;
        ctx.lineWidth = 1.8;
        ctx.setLineDash([7, 6]);
        ctx.beginPath();
        ctx.moveTo(-Math.min(halfW - 20, 220), sy);
        ctx.lineTo(Math.min(halfW - 20, 220), sy);
        ctx.stroke();
        ctx.setLineDash([]);
        this.drawWorldBadge(
          ctx,
          0,
          sy,
          `▲ ${t(barrier.nameKey)} → ${t(targetMeta.nameKey)}`,
          barrier.accentColor,
          'rgba(10, 14, 28, 0.9)',
        );
        ctx.restore();
      }
    }

    // Active canopy summary pill
    const activeTierMeta = getCanopyTierMeta(game.run.canopyTier);
    const badgeY = getCanopyTierY(game.run.canopyTier) - 122;
    const rateLabel = `${formatDecimal(flow.effectiveRate.mul(flow.lumenValue), game.settings.notation)} LM/s`;
    this.drawWorldBadge(
      ctx,
      0,
      badgeY,
      `${t(activeTierMeta.nameKey)} · ${rateLabel}`,
      activeTierMeta.glowColor,
      'rgba(9, 14, 24, 0.85)',
    );

    // Canopy Guardian badge
    const canopyGId = game.meta.assignedGuardians.canopy[0];
    if (canopyGId) {
      const gDef = getGuardianDefinition(canopyGId);
      if (gDef) {
        ctx.save();
        ctx.fillStyle = 'rgba(10, 14, 24, 0.9)';
        ctx.strokeStyle = gDef.accent;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(38, badgeY + 34, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.font = '12px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(gDef.icon, 38, badgeY + 34.5);
        ctx.restore();
      }
    }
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
      const alpha = Math.max(0, Math.sin(Math.min(1, wave.t) * Math.PI) * 0.72);
      const rx = halfW * (2.6 + wave.t * 3.8);
      ctx.strokeStyle =
        wave.tier === 3
          ? `rgba(254, 240, 138, ${alpha.toFixed(3)})`
          : `rgba(134, 239, 172, ${alpha.toFixed(3)})`;
      ctx.lineWidth = wave.tier === 3 ? 4 : 2.8;
      ctx.beginPath();
      ctx.ellipse(0, y, rx, 14 + wave.t * 10, 0, 0, Math.PI * 2);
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
    const pulse = 0.78 + Math.sin(animSec * 5.2) * 0.22;
    const remainingRatio = Math.max(
      0,
      Math.min(1, (event.expiresAt - nowMs) / Math.max(1, event.expiresAt - event.spawnedAt)),
    );

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    if (event.kind === 'bioluminescent_spore') {
      this.glowCache.drawGlow(ctx, 'emerald', event.worldX, event.worldY, 44 * pulse, 0.85);
      this.glowCache.drawGlow(ctx, 'lumen', event.worldX, event.worldY, 22, 0.95);
    } else if (event.kind === 'dew_comet') {
      // Luminous tail behind comet direction
      const tailDir = event.vx >= 0 ? -1 : 1;
      for (let i = 1; i <= 5; i += 1) {
        this.glowCache.drawGlow(
          ctx,
          i <= 2 ? 'dew' : 'starGold',
          event.worldX + tailDir * i * 16,
          event.worldY - event.vy * (i * 0.25),
          28 - i * 3.5,
          0.72 - i * 0.12,
        );
      }
      this.glowCache.drawGlow(ctx, 'white', event.worldX, event.worldY, 26 * pulse, 0.98);
    } else {
      this.glowCache.drawGlow(ctx, 'violet', event.worldX, event.worldY, 50 * pulse, 0.8);
      this.glowCache.drawGlow(ctx, 'cyan', event.worldX, event.worldY, 26 * pulse, 0.92);
    }
    ctx.restore();

    // Crisp tappable ring + countdown arc
    ctx.save();
    ctx.strokeStyle =
      event.kind === 'bioluminescent_spore'
        ? '#4ADE80'
        : event.kind === 'dew_comet'
          ? '#FDE68A'
          : '#C084FC';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(
      event.worldX,
      event.worldY,
      event.radius * (0.94 + pulse * 0.1),
      -Math.PI / 2,
      -Math.PI / 2 + Math.PI * 2 * remainingRatio,
    );
    ctx.stroke();

    ctx.font = '20px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      event.kind === 'bioluminescent_spore'
        ? '🍄'
        : event.kind === 'dew_comet'
          ? '☄️'
          : '🔮',
      event.worldX,
      event.worldY + 1,
    );

    if (event.tapsRequired > 1) {
      for (let i = 0; i < event.tapsRequired; i += 1) {
        const px = event.worldX + (i - (event.tapsRequired - 1) / 2) * 14;
        const py = event.worldY + event.radius + 14;
        ctx.fillStyle = i < event.tapsDone ? '#FACC15' : 'rgba(255,255,255,0.32)';
        ctx.beginPath();
        ctx.arc(px, py, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private drawWorldBadge(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    text: string,
    accent: string,
    bg: string,
  ): void {
    ctx.save();
    ctx.font = '600 11px system-ui, -apple-system, sans-serif';
    const metrics = ctx.measureText(text);
    const padX = 11;
    const w = metrics.width + padX * 2;
    const h = 22;

    ctx.fillStyle = bg;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - h / 2, w, h, 999);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = accent;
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
      ctx.globalAlpha = alpha;
      ctx.font = `700 ${Math.round(13 * ft.scale)}px system-ui, -apple-system, sans-serif`;
      ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
      ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }

    ctx.restore();
  }
}

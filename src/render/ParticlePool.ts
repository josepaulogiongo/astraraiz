import type { GlowKey } from './GlowCache';
import { sampleXylemVein } from './RootGeometry';

export const MAX_PARTICLES = 240;
export const BATTERY_SAVER_MAX_PARTICLES = 80;
export const MAX_FLOATING_TEXTS = 24;

export type ParticleKind = 'sapOrb' | 'spore' | 'firefly' | 'burst';

export interface Particle {
  active: boolean;
  kind: ParticleKind;
  glow: GlowKey;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  age: number;
  life: number;
  alpha: number;
  phase: number;
  // Sap orb path parameters along xylem veins.
  veinIndex: number;
  veinCount: number;
  t: number;
  tSpeed: number;
  bottomY: number;
  topY: number;
  trunkHalfWidth: number;
}

export interface FloatingText {
  active: boolean;
  text: string;
  color: string;
  x: number;
  y: number;
  vy: number;
  age: number;
  life: number;
  scale: number;
}

export interface ParticleUpdateOptions {
  reducedMotion: boolean;
  batterySaver: boolean;
}

const TEMP_POINT = { x: 0, y: 0 };

export class ParticlePool {
  readonly particles: Particle[];
  readonly floatingTexts: FloatingText[];
  private activeParticleCount = 0;

  constructor() {
    this.particles = new Array<Particle>(MAX_PARTICLES);
    for (let i = 0; i < MAX_PARTICLES; i += 1) {
      this.particles[i] = {
        active: false,
        kind: 'spore',
        glow: 'sap',
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        radius: 4,
        age: 0,
        life: 1,
        alpha: 1,
        phase: 0,
        veinIndex: 0,
        veinCount: 3,
        t: 0,
        tSpeed: 0.25,
        bottomY: 120,
        topY: -220,
        trunkHalfWidth: 18,
      };
    }

    this.floatingTexts = new Array<FloatingText>(MAX_FLOATING_TEXTS);
    for (let i = 0; i < MAX_FLOATING_TEXTS; i += 1) {
      this.floatingTexts[i] = {
        active: false,
        text: '',
        color: '#FACC15',
        x: 0,
        y: 0,
        vy: -38,
        age: 0,
        life: 1.0,
        scale: 1,
      };
    }
  }

  getActiveCount(): number {
    return this.activeParticleCount;
  }

  private getCapacity(batterySaver: boolean): number {
    return batterySaver ? BATTERY_SAVER_MAX_PARTICLES : MAX_PARTICLES;
  }

  private acquire(batterySaver: boolean): Particle | null {
    const cap = this.getCapacity(batterySaver);
    if (this.activeParticleCount >= cap) {
      return null;
    }
    for (let i = 0; i < cap; i += 1) {
      const p = this.particles[i]!;
      if (!p.active) {
        p.active = true;
        this.activeParticleCount += 1;
        return p;
      }
    }
    return null;
  }

  spawnSapOrb(
    veinIndex: number,
    veinCount: number,
    bottomY: number,
    topY: number,
    trunkHalfWidth: number,
    speed: number,
    glow: GlowKey,
    radius: number,
    batterySaver: boolean,
  ): boolean {
    const p = this.acquire(batterySaver);
    if (!p) {
      return false;
    }

    p.kind = 'sapOrb';
    p.glow = glow;
    p.veinIndex = veinIndex;
    p.veinCount = veinCount;
    p.bottomY = bottomY;
    p.topY = topY;
    p.trunkHalfWidth = trunkHalfWidth;
    p.t = 0;
    p.tSpeed = Math.max(0.08, speed);
    p.age = 0;
    p.life = 1 / p.tSpeed + 0.5;
    p.radius = radius;
    p.alpha = 0.92;
    p.vx = 0;
    p.vy = 0;
    p.phase = Math.random() * Math.PI * 2;

    sampleXylemVein(veinIndex, veinCount, 0, bottomY, topY, trunkHalfWidth, TEMP_POINT);
    p.x = TEMP_POINT.x;
    p.y = TEMP_POINT.y;
    return true;
  }

  spawnAmbient(
    kind: 'spore' | 'firefly',
    x: number,
    y: number,
    glow: GlowKey,
    radius: number,
    life: number,
    batterySaver: boolean,
  ): boolean {
    const p = this.acquire(batterySaver);
    if (!p) {
      return false;
    }

    p.kind = kind;
    p.glow = glow;
    p.x = x;
    p.y = y;
    p.vx = (Math.random() - 0.5) * (kind === 'firefly' ? 18 : 10);
    p.vy = kind === 'spore' ? -(10 + Math.random() * 14) : -(4 + Math.random() * 10);
    p.radius = radius;
    p.age = 0;
    p.life = life;
    p.alpha = 0.72;
    p.phase = Math.random() * Math.PI * 2;
    return true;
  }

  spawnBurst(
    x: number,
    y: number,
    glow: GlowKey,
    count: number,
    speed: number,
    batterySaver: boolean,
    reducedMotion = false,
  ): void {
    const actualCount = reducedMotion ? Math.max(2, Math.floor(count * 0.35)) : count;
    for (let i = 0; i < actualCount; i += 1) {
      const p = this.acquire(batterySaver);
      if (!p) {
        break;
      }
      const angle = (Math.PI * 2 * i) / actualCount + (Math.random() - 0.5) * 0.55;
      const mag = speed * (0.45 + Math.random() * 0.75) * (reducedMotion ? 0.5 : 1);
      p.kind = 'burst';
      p.glow = glow;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(angle) * mag;
      p.vy = Math.sin(angle) * mag;
      p.radius = 6 + Math.random() * 8;
      p.age = 0;
      p.life = 0.42 + Math.random() * 0.34;
      p.alpha = 0.95;
      p.phase = Math.random() * Math.PI * 2;
    }
  }

  spawnFloatingText(
    x: number,
    y: number,
    text: string,
    color: string,
    scale = 1,
  ): void {
    let target: FloatingText | null = null;
    let oldestAge = -1;

    for (let i = 0; i < MAX_FLOATING_TEXTS; i += 1) {
      const ft = this.floatingTexts[i]!;
      if (!ft.active) {
        target = ft;
        break;
      }
      if (ft.age > oldestAge) {
        oldestAge = ft.age;
        target = ft;
      }
    }

    if (!target) {
      return;
    }

    target.active = true;
    target.text = text;
    target.color = color;
    target.x = x;
    target.y = y;
    target.vy = -44;
    target.age = 0;
    target.life = 1.05;
    target.scale = scale;
  }

  update(dtSec: number, options: ParticleUpdateOptions): void {
    if (!Number.isFinite(dtSec) || dtSec <= 0) {
      return;
    }

    const motionScale = options.reducedMotion ? 0.45 : 1;
    const cap = this.getCapacity(options.batterySaver);
    let activeCount = 0;

    for (let i = 0; i < MAX_PARTICLES; i += 1) {
      const p = this.particles[i]!;
      if (!p.active) {
        continue;
      }
      if (i >= cap) {
        p.active = false;
        continue;
      }

      p.age += dtSec;

      if (p.kind === 'sapOrb') {
        p.t += p.tSpeed * dtSec * motionScale;
        if (p.t >= 1) {
          p.active = false;
          continue;
        }
        sampleXylemVein(
          p.veinIndex,
          p.veinCount,
          p.t,
          p.bottomY,
          p.topY,
          p.trunkHalfWidth,
          TEMP_POINT,
        );
        p.x = TEMP_POINT.x;
        p.y = TEMP_POINT.y;
        p.alpha = Math.min(1, Math.sin(p.t * Math.PI) * 1.35 + 0.15);
      } else if (p.kind === 'burst') {
        if (p.age >= p.life) {
          p.active = false;
          continue;
        }
        p.x += p.vx * dtSec;
        p.y += p.vy * dtSec;
        p.vx *= Math.exp(-3.4 * dtSec);
        p.vy *= Math.exp(-3.4 * dtSec);
        p.alpha = Math.max(0, 1 - p.age / p.life);
      } else {
        // spore or firefly
        if (p.age >= p.life) {
          p.active = false;
          continue;
        }
        const swirl = Math.sin(p.age * 1.9 + p.phase) * (p.kind === 'spore' ? 14 : 18);
        p.x += (p.vx + swirl) * dtSec * motionScale;
        p.y += p.vy * dtSec * motionScale;
        const progress = p.age / p.life;
        p.alpha = Math.sin(progress * Math.PI) * (p.kind === 'firefly' ? 0.82 : 0.65);
      }

      activeCount += 1;
    }

    this.activeParticleCount = activeCount;

    for (let i = 0; i < MAX_FLOATING_TEXTS; i += 1) {
      const ft = this.floatingTexts[i]!;
      if (!ft.active) {
        continue;
      }
      ft.age += dtSec;
      if (ft.age >= ft.life) {
        ft.active = false;
        continue;
      }
      ft.y += ft.vy * dtSec * motionScale;
      ft.vy *= Math.exp(-1.5 * dtSec);
    }
  }

  clear(): void {
    for (let i = 0; i < MAX_PARTICLES; i += 1) {
      this.particles[i]!.active = false;
    }
    for (let i = 0; i < MAX_FLOATING_TEXTS; i += 1) {
      this.floatingTexts[i]!.active = false;
    }
    this.activeParticleCount = 0;
  }
}

export type GlowKey =
  | 'sap'
  | 'emerald'
  | 'cyan'
  | 'turquoise'
  | 'magma'
  | 'violet'
  | 'cosmic'
  | 'aurora'
  | 'starGold'
  | 'dew'
  | 'lumen'
  | 'amber'
  | 'alert'
  | 'leaf'
  | 'cloudGold'
  | 'white';

interface GlowStops {
  core: string;
  mid: string;
  edge: string;
}

const GLOW_SIZE = 64;
const HALF = GLOW_SIZE / 2;

const GLOW_PALETTE: Record<GlowKey, GlowStops> = {
  sap: {
    core: 'rgba(209, 250, 229, 0.95)',
    mid: 'rgba(52, 211, 153, 0.48)',
    edge: 'rgba(52, 211, 153, 0)',
  },
  emerald: {
    core: 'rgba(187, 247, 208, 0.92)',
    mid: 'rgba(74, 222, 128, 0.45)',
    edge: 'rgba(74, 222, 128, 0)',
  },
  cyan: {
    core: 'rgba(207, 250, 254, 0.94)',
    mid: 'rgba(34, 211, 238, 0.46)',
    edge: 'rgba(34, 211, 238, 0)',
  },
  turquoise: {
    core: 'rgba(207, 250, 254, 0.95)',
    mid: 'rgba(56, 189, 248, 0.50)',
    edge: 'rgba(56, 189, 248, 0)',
  },
  magma: {
    core: 'rgba(254, 240, 138, 0.96)',
    mid: 'rgba(251, 146, 60, 0.54)',
    edge: 'rgba(251, 146, 60, 0)',
  },
  violet: {
    core: 'rgba(245, 208, 254, 0.95)',
    mid: 'rgba(192, 132, 252, 0.50)',
    edge: 'rgba(192, 132, 252, 0)',
  },
  cosmic: {
    core: 'rgba(254, 240, 138, 0.96)',
    mid: 'rgba(244, 114, 182, 0.50)',
    edge: 'rgba(244, 114, 182, 0)',
  },
  aurora: {
    core: 'rgba(209, 250, 229, 0.92)',
    mid: 'rgba(129, 140, 248, 0.48)',
    edge: 'rgba(129, 140, 248, 0)',
  },
  starGold: {
    core: 'rgba(254, 249, 195, 0.98)',
    mid: 'rgba(251, 191, 36, 0.52)',
    edge: 'rgba(251, 191, 36, 0)',
  },
  dew: {
    core: 'rgba(224, 242, 254, 0.95)',
    mid: 'rgba(56, 189, 248, 0.48)',
    edge: 'rgba(56, 189, 248, 0)',
  },
  lumen: {
    core: 'rgba(254, 249, 195, 0.98)',
    mid: 'rgba(250, 204, 21, 0.50)',
    edge: 'rgba(250, 204, 21, 0)',
  },
  amber: {
    core: 'rgba(254, 243, 199, 0.95)',
    mid: 'rgba(245, 158, 11, 0.52)',
    edge: 'rgba(245, 158, 11, 0)',
  },
  alert: {
    core: 'rgba(254, 226, 226, 0.95)',
    mid: 'rgba(239, 68, 68, 0.50)',
    edge: 'rgba(239, 68, 68, 0)',
  },
  leaf: {
    core: 'rgba(220, 252, 231, 0.92)',
    mid: 'rgba(134, 239, 172, 0.44)',
    edge: 'rgba(134, 239, 172, 0)',
  },
  cloudGold: {
    core: 'rgba(255, 251, 235, 0.94)',
    mid: 'rgba(253, 230, 138, 0.42)',
    edge: 'rgba(253, 230, 138, 0)',
  },
  white: {
    core: 'rgba(255, 255, 255, 0.96)',
    mid: 'rgba(226, 232, 240, 0.38)',
    edge: 'rgba(255, 255, 255, 0)',
  },
};

export class GlowCache {
  private sprites = new Map<GlowKey, HTMLCanvasElement>();

  constructor() {
    this.buildSprites();
  }

  private buildSprites(): void {
    if (typeof document === 'undefined') {
      return;
    }

    (Object.keys(GLOW_PALETTE) as GlowKey[]).forEach((key) => {
      const canvas = document.createElement('canvas');
      canvas.width = GLOW_SIZE;
      canvas.height = GLOW_SIZE;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        return;
      }

      const stops = GLOW_PALETTE[key];
      const grad = ctx.createRadialGradient(HALF, HALF, 1, HALF, HALF, HALF);
      grad.addColorStop(0, stops.core);
      grad.addColorStop(0.28, stops.mid);
      grad.addColorStop(0.68, stops.edge);
      grad.addColorStop(1, stops.edge);

      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, GLOW_SIZE, GLOW_SIZE);
      this.sprites.set(key, canvas);
    });
  }

  getSprite(key: GlowKey): HTMLCanvasElement | null {
    return this.sprites.get(key) ?? null;
  }

  drawGlow(
    ctx: CanvasRenderingContext2D,
    key: GlowKey,
    x: number,
    y: number,
    radius: number,
    alpha = 1,
  ): void {
    if (alpha <= 0.005 || radius <= 0.5) {
      return;
    }
    const sprite = this.sprites.get(key);
    if (!sprite) {
      return;
    }

    const prevAlpha = ctx.globalAlpha;
    ctx.globalAlpha = Math.max(0, Math.min(1, prevAlpha * alpha));
    const size = radius * 2;
    ctx.drawImage(sprite, x - radius, y - radius, size, size);
    ctx.globalAlpha = prevAlpha;
  }
}

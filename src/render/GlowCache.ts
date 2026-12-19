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

// Warm, natural optical glows (sunlight, amber sap, spring dew, soft embers)
const GLOW_PALETTE: Record<GlowKey, GlowStops> = {
  sap: {
    core: 'rgba(232, 250, 228, 0.92)',
    mid: 'rgba(96, 179, 122, 0.42)',
    edge: 'rgba(96, 179, 122, 0)',
  },
  emerald: {
    core: 'rgba(225, 248, 224, 0.90)',
    mid: 'rgba(104, 184, 122, 0.40)',
    edge: 'rgba(104, 184, 122, 0)',
  },
  cyan: {
    core: 'rgba(225, 248, 250, 0.92)',
    mid: 'rgba(78, 176, 186, 0.44)',
    edge: 'rgba(78, 176, 186, 0)',
  },
  turquoise: {
    core: 'rgba(224, 245, 252, 0.92)',
    mid: 'rgba(78, 165, 209, 0.44)',
    edge: 'rgba(78, 165, 209, 0)',
  },
  magma: {
    core: 'rgba(255, 238, 186, 0.96)',
    mid: 'rgba(224, 118, 48, 0.50)',
    edge: 'rgba(224, 118, 48, 0)',
  },
  violet: {
    core: 'rgba(240, 228, 255, 0.92)',
    mid: 'rgba(148, 116, 204, 0.44)',
    edge: 'rgba(148, 116, 204, 0)',
  },
  cosmic: {
    core: 'rgba(255, 243, 204, 0.94)',
    mid: 'rgba(209, 126, 164, 0.44)',
    edge: 'rgba(209, 126, 164, 0)',
  },
  aurora: {
    core: 'rgba(226, 250, 238, 0.88)',
    mid: 'rgba(108, 168, 186, 0.42)',
    edge: 'rgba(108, 168, 186, 0)',
  },
  starGold: {
    core: 'rgba(255, 249, 222, 0.96)',
    mid: 'rgba(235, 182, 68, 0.48)',
    edge: 'rgba(235, 182, 68, 0)',
  },
  dew: {
    core: 'rgba(234, 247, 255, 0.94)',
    mid: 'rgba(92, 174, 219, 0.44)',
    edge: 'rgba(92, 174, 219, 0)',
  },
  lumen: {
    core: 'rgba(255, 248, 214, 0.96)',
    mid: 'rgba(232, 178, 56, 0.48)',
    edge: 'rgba(232, 178, 56, 0)',
  },
  amber: {
    core: 'rgba(255, 241, 204, 0.94)',
    mid: 'rgba(224, 138, 46, 0.48)',
    edge: 'rgba(224, 138, 46, 0)',
  },
  alert: {
    core: 'rgba(255, 232, 224, 0.94)',
    mid: 'rgba(214, 86, 62, 0.46)',
    edge: 'rgba(214, 86, 62, 0)',
  },
  leaf: {
    core: 'rgba(242, 252, 224, 0.90)',
    mid: 'rgba(150, 199, 102, 0.40)',
    edge: 'rgba(150, 199, 102, 0)',
  },
  cloudGold: {
    core: 'rgba(255, 250, 234, 0.92)',
    mid: 'rgba(242, 209, 136, 0.38)',
    edge: 'rgba(242, 209, 136, 0)',
  },
  white: {
    core: 'rgba(255, 254, 248, 0.95)',
    mid: 'rgba(235, 232, 222, 0.34)',
    edge: 'rgba(255, 254, 248, 0)',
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

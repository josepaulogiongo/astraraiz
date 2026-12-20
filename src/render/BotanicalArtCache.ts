import { mulberry32 } from './RootGeometry';

export interface TierLeafPalette {
  deepShadow: string;
  shadow: string;
  midA: string;
  midB: string;
  lightA: string;
  lightB: string;
  rim: string;
  blossom: string;
}

export const PAINTERLY_TIER_PALETTES: readonly TierLeafPalette[] = [
  // Tier 1: Sub-bosque — Lush sunlit forest oak/banyan greens
  {
    deepShadow: '#122E1C',
    shadow: '#1D492A',
    midA: '#2C6939',
    midB: '#3D8247',
    lightA: '#5EA24D',
    lightB: '#7FBC5B',
    rim: '#B4DF78',
    blossom: '#FBE082',
  },
  // Tier 2: Copa das Nuvens — Golden sunlit canopy
  {
    deepShadow: '#1A3A21',
    shadow: '#2B5B32',
    midA: '#458341',
    midB: '#609E4D',
    lightA: '#8EC35D',
    lightB: '#B8DA72',
    rim: '#E9ED9A',
    blossom: '#FFF0A8',
  },
  // Tier 3: Estratosfera — Misty spruce & aurora teal
  {
    deepShadow: '#0F2A34',
    shadow: '#194750',
    midA: '#286C6E',
    midB: '#3B8A86',
    lightA: '#59AEA2',
    lightB: '#7ECBB9',
    rim: '#B8ECDD',
    blossom: '#D6FBF0',
  },
  // Tier 4: Termosfera — Frosted cerulean & silver
  {
    deepShadow: '#10233A',
    shadow: '#1C3B5E',
    midA: '#2D5C89',
    midB: '#4278AA',
    lightA: '#66A0CC',
    lightB: '#8EC1E4',
    rim: '#CCEAF9',
    blossom: '#EBF8FF',
  },
  // Tier 5: Órbita Baixa — Sun-gilded autumn bronze & gold
  {
    deepShadow: '#2E1A0E',
    shadow: '#503017',
    midA: '#805020',
    midB: '#A46C28',
    lightA: '#CE9136',
    lightB: '#E8B54F',
    rim: '#FBE088',
    blossom: '#FFF5CA',
  },
  // Tier 6: Coroa Estelar — Starlit rosewood & celestial ivory-gold
  {
    deepShadow: '#261834',
    shadow: '#462A56',
    midA: '#6F4378',
    midB: '#955E8E',
    lightA: '#C388A0',
    lightB: '#E4B7A2',
    rim: '#FCECAE',
    blossom: '#FFFCE6',
  },
];

function drawLeafBrushstroke(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  len: number,
  wid: number,
  angle: number,
  color: string,
  alpha = 1,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-len * 0.5, 0);
  ctx.quadraticCurveTo(0, -wid, len * 0.54, 0);
  ctx.quadraticCurveTo(0, wid, -len * 0.5, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export class BotanicalArtCache {
  private foliageSprites = new Map<string, HTMLCanvasElement>();
  private backFoliageSprites = new Map<string, HTMLCanvasElement>();
  private cloudSprites: HTMLCanvasElement[] = [];
  private soilPatternCanvas: HTMLCanvasElement | null = null;
  private initialized = false;

  ensureInitialized(): void {
    if (this.initialized || typeof document === 'undefined') {
      return;
    }
    this.initialized = true;
    this.buildCloudSprites();
    this.buildSoilTile();
  }

  getFoliageSprite(
    tier: 1 | 2 | 3 | 4 | 5 | 6,
    variant: 0 | 1 | 2 | 3,
    tintColor: string | null = null,
    tintAlpha = 0,
  ): HTMLCanvasElement | null {
    if (typeof document === 'undefined') {
      return null;
    }
    const key = tintColor && tintAlpha > 0 ? `${tier}_${variant}_${tintColor}` : `${tier}_${variant}`;
    const existing = this.foliageSprites.get(key);
    if (existing) {
      return existing;
    }
    const built = this.renderFoliageClusterSprite(tier, variant, false, tintColor, tintAlpha);
    if (built) {
      this.foliageSprites.set(key, built);
    }
    return built;
  }

  getBackFoliageSprite(
    tier: 1 | 2 | 3 | 4 | 5 | 6,
    variant: 0 | 1 | 2,
    tintColor: string | null = null,
    tintAlpha = 0,
  ): HTMLCanvasElement | null {
    if (typeof document === 'undefined') {
      return null;
    }
    const key =
      tintColor && tintAlpha > 0
        ? `back_${tier}_${variant}_${tintColor}`
        : `back_${tier}_${variant}`;
    const existing = this.backFoliageSprites.get(key);
    if (existing) {
      return existing;
    }
    const built = this.renderFoliageClusterSprite(tier, variant, true, tintColor, tintAlpha);
    if (built) {
      this.backFoliageSprites.set(key, built);
    }
    return built;
  }

  getCloudSprite(variant: number): HTMLCanvasElement | null {
    this.ensureInitialized();
    if (this.cloudSprites.length === 0) return null;
    return this.cloudSprites[Math.abs(variant) % this.cloudSprites.length] ?? null;
  }

  getSoilTile(): HTMLCanvasElement | null {
    this.ensureInitialized();
    return this.soilPatternCanvas;
  }

  private renderFoliageClusterSprite(
    tier: 1 | 2 | 3 | 4 | 5 | 6,
    variant: number,
    isBackShadowLayer: boolean,
    tintColor: string | null = null,
    tintAlpha = 0,
  ): HTMLCanvasElement | null {
    const w = 256;
    const h = 180;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const pal = PAINTERLY_TIER_PALETTES[tier - 1]!;
    const rng = mulberry32(
      tier * 10007 + variant * 4993 + (isBackShadowLayer ? 811 : 551),
    );
    const cx = w * 0.5;
    const cy = h * 0.54;

    // 7 organic billowing sub-lobes for a sculptural, natural crown silhouette
    const subLobes: Array<{ x: number; y: number; rx: number; ry: number }> = [
      { x: cx, y: cy + 5, rx: 66, ry: 40 },
      { x: cx - 50, y: cy + 12, rx: 46, ry: 31 },
      { x: cx + 52, y: cy + 10, rx: 48, ry: 31 },
      { x: cx - 28, y: cy - 18, rx: 48, ry: 33 },
      { x: cx + 28, y: cy - 20, rx: 50, ry: 35 },
      { x: cx + (variant - 1.5) * 14, y: cy - 34, rx: 38, ry: 26 },
      { x: cx - (variant - 1.5) * 12, y: cy + 20, rx: 42, ry: 24 },
    ];

    // 1. Soft painterly interior volume (dense canopy core with subtle feathered edges)
    ctx.save();
    for (const lobe of subLobes) {
      const grad = ctx.createRadialGradient(
        lobe.x + lobe.rx * 0.16,
        lobe.y - lobe.ry * 0.24,
        4,
        lobe.x,
        lobe.y + 4,
        Math.max(lobe.rx, lobe.ry) * 1.14,
      );
      if (isBackShadowLayer) {
        grad.addColorStop(0, pal.shadow);
        grad.addColorStop(0.7, pal.deepShadow);
        grad.addColorStop(1, 'rgba(14, 34, 20, 0)');
      } else {
        grad.addColorStop(0, pal.midA);
        grad.addColorStop(0.68, pal.shadow);
        grad.addColorStop(1, pal.deepShadow);
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(lobe.x, lobe.y + 2, lobe.rx * 0.92, lobe.ry * 0.88, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    if (isBackShadowLayer) {
      // Soft atmospheric shadow leaf brushstrokes for deep interior canopy volume behind boughs
      for (let i = 0; i < 155; i += 1) {
        const lobe = subLobes[Math.floor(rng() * subLobes.length)]!;
        const ang = rng() * Math.PI * 2;
        const dist = Math.sqrt(rng());
        const lx = lobe.x + Math.cos(ang) * lobe.rx * dist * 1.04;
        const ly = lobe.y + Math.sin(ang) * lobe.ry * dist * 0.98;
        const leafAng = Math.atan2(ly - cy, lx - cx) + (rng() - 0.5) * 0.8;
        drawLeafBrushstroke(
          ctx,
          lx,
          ly,
          15 + rng() * 11,
          5.8 + rng() * 3.4,
          leafAng,
          rng() > 0.38 ? pal.deepShadow : pal.shadow,
          0.86,
        );
      }
      // Subtle ambient midtone dabs on upper interior crown
      for (let i = 0; i < 42; i += 1) {
        const lobe = subLobes[Math.floor(rng() * subLobes.length)]!;
        const ang = -Math.PI * 0.9 + rng() * Math.PI * 1.0;
        const dist = Math.sqrt(rng());
        const lx = lobe.x + Math.cos(ang) * lobe.rx * dist * 0.85;
        const ly = lobe.y + Math.sin(ang) * lobe.ry * dist * 0.8 - 6;
        drawLeafBrushstroke(
          ctx,
          lx,
          ly,
          12 + rng() * 8,
          4.8 + rng() * 2.6,
          ang + (rng() - 0.5) * 0.6,
          pal.midA,
          0.55,
        );
      }
      if (tintColor && tintAlpha > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'source-atop';
        ctx.globalAlpha = tintAlpha * 0.85;
        ctx.fillStyle = tintColor;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
      }
      return canvas;
    }

    // 2. Deep shadow leaf brushstrokes along bottom & left underside
    for (let i = 0; i < 82; i += 1) {
      const lobe = subLobes[Math.floor(rng() * subLobes.length)]!;
      const ang = rng() * Math.PI * 2;
      const dist = Math.sqrt(rng());
      const lx = lobe.x + Math.cos(ang) * lobe.rx * dist * 0.98 - 5;
      const ly = lobe.y + Math.sin(ang) * lobe.ry * dist * 0.94 + 8;
      const leafAng = Math.atan2(ly - cy, lx - cx) + (rng() - 0.5) * 0.72;
      drawLeafBrushstroke(
        ctx,
        lx,
        ly,
        15 + rng() * 11,
        5.8 + rng() * 3.4,
        leafAng,
        rng() > 0.34 ? pal.deepShadow : pal.shadow,
        0.92,
      );
    }

    // 3. Dense painterly mid-canopy individual leaves
    for (let i = 0; i < 165; i += 1) {
      const lobe = subLobes[Math.floor(rng() * subLobes.length)]!;
      const ang = rng() * Math.PI * 2;
      const dist = Math.sqrt(rng());
      const lx = lobe.x + Math.cos(ang) * lobe.rx * dist * 1.04;
      const ly = lobe.y + Math.sin(ang) * lobe.ry * dist * 0.98;
      const leafAng = Math.atan2(ly - cy, lx - cx) + (rng() - 0.5) * 0.85;
      const color = rng() > 0.46 ? pal.midB : rng() > 0.22 ? pal.midA : pal.shadow;
      drawLeafBrushstroke(
        ctx,
        lx,
        ly,
        13.5 + rng() * 11,
        5.2 + rng() * 3.4,
        leafAng,
        color,
        0.94,
      );
    }

    // 4. Sun-kissed upper-right sculptural foliage tufts (warm sunlight from upper-right)
    for (let i = 0; i < 115; i += 1) {
      const lobe = subLobes[Math.floor(rng() * subLobes.length)]!;
      const ang = -Math.PI * 0.95 + rng() * Math.PI * 1.25;
      const dist = Math.sqrt(rng());
      const lx = lobe.x + Math.cos(ang) * lobe.rx * dist * 0.94 + 7;
      const ly = lobe.y + Math.sin(ang) * lobe.ry * dist * 0.86 - 7;
      const leafAng = Math.atan2(ly - (cy - 12), lx - cx) + (rng() - 0.5) * 0.8;
      const color = rng() > 0.44 ? pal.lightA : pal.lightB;
      drawLeafBrushstroke(
        ctx,
        lx,
        ly,
        11.5 + rng() * 9.5,
        4.6 + rng() * 2.9,
        leafAng,
        color,
        0.91,
      );
    }

    // 5. Crisp translucent sunlit rim leaves catching golden daylight on the crown crest
    for (let i = 0; i < 56; i += 1) {
      const lobe = subLobes[Math.floor(rng() * (subLobes.length - 1)) + 1] ?? subLobes[0]!;
      const ang = -Math.PI * 0.84 + rng() * Math.PI * 0.96;
      const dist = 0.44 + rng() * 0.58;
      const lx = lobe.x + Math.cos(ang) * lobe.rx * dist + 8;
      const ly = lobe.y + Math.sin(ang) * lobe.ry * dist - 10;
      const leafAng = ang + (rng() - 0.5) * 0.65;
      drawLeafBrushstroke(
        ctx,
        lx,
        ly,
        9.5 + rng() * 7.5,
        3.6 + rng() * 2.2,
        leafAng,
        pal.rim,
        0.74 + rng() * 0.22,
      );
    }

    if (tintColor && tintAlpha > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'source-atop';
      ctx.globalAlpha = tintAlpha;
      ctx.fillStyle = tintColor;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    return canvas;
  }

  private buildCloudSprites(): void {
    this.cloudSprites = [];
    for (let v = 0; v < 3; v += 1) {
      const w = 280;
      const h = 118;
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) continue;

      const rng = mulberry32(6011 + v * 997);
      const puffs: Array<{ x: number; y: number; r: number }> = [
        { x: 64, y: 70, r: 30 + rng() * 6 },
        { x: 106, y: 52, r: 39 + rng() * 7 },
        { x: 150, y: 48, r: 41 + rng() * 8 },
        { x: 196, y: 60, r: 33 + rng() * 6 },
        { x: 228, y: 72, r: 24 + rng() * 5 },
        { x: 132, y: 72, r: 34 },
        { x: 172, y: 72, r: 32 },
      ];

      // Soft misty lavender-blue cloud underside
      for (const p of puffs) {
        const sg = ctx.createRadialGradient(p.x, p.y + 9, 2, p.x, p.y + 9, p.r * 1.16);
        sg.addColorStop(0, 'rgba(156, 184, 212, 0.48)');
        sg.addColorStop(0.65, 'rgba(156, 184, 212, 0.18)');
        sg.addColorStop(1, 'rgba(156, 184, 212, 0)');
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(p.x, p.y + 9, p.r * 1.16, 0, Math.PI * 2);
        ctx.fill();
      }

      // Warm sunlit volumetric cloud domes
      for (const p of puffs) {
        const lg = ctx.createRadialGradient(
          p.x + p.r * 0.24,
          p.y - p.r * 0.3,
          2,
          p.x,
          p.y,
          p.r * 1.06,
        );
        lg.addColorStop(0, 'rgba(255, 253, 242, 0.96)');
        lg.addColorStop(0.55, 'rgba(248, 250, 252, 0.72)');
        lg.addColorStop(1, 'rgba(240, 246, 252, 0)');
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * 1.06, 0, Math.PI * 2);
        ctx.fill();
      }

      this.cloudSprites.push(canvas);
    }
  }

  private buildSoilTile(): void {
    const size = 160;
    const tile = document.createElement('canvas');
    tile.width = size;
    tile.height = size;
    const ctx = tile.getContext('2d');
    if (!ctx) return;

    const rng = mulberry32(90211);
    // Fine earthy speckles & organic loam grains
    for (let i = 0; i < 420; i += 1) {
      const x = rng() * size;
      const y = rng() * size;
      const r = 0.6 + rng() * 1.8;
      const roll = rng();
      ctx.fillStyle =
        roll > 0.66
          ? 'rgba(255, 236, 206, 0.05)'
          : roll > 0.3
            ? 'rgba(12, 7, 4, 0.105)'
            : 'rgba(182, 140, 94, 0.042)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Delicate horizontal sedimentary streaks
    ctx.strokeStyle = 'rgba(255, 238, 210, 0.028)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 24; i += 1) {
      const x = rng() * size;
      const y = rng() * size;
      const len = 12 + rng() * 28;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + len, y + (rng() - 0.5) * 2.2);
      ctx.stroke();
    }

    this.soilPatternCanvas = tile;
  }
}

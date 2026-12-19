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
    deepShadow: '#14331E',
    shadow: '#1E4C2C',
    midA: '#2D6B3B',
    midB: '#3B7E45',
    lightA: '#5A9E4B',
    lightB: '#77B557',
    rim: '#A9D672',
    blossom: '#FBE082',
  },
  // Tier 2: Copa das Nuvens — Golden sunlit canopy
  {
    deepShadow: '#1D3E24',
    shadow: '#2D5E33',
    midA: '#468542',
    midB: '#5E9B4C',
    lightA: '#8BC05C',
    lightB: '#B2D46E',
    rim: '#E4E892',
    blossom: '#FFF0A8',
  },
  // Tier 3: Estratosfera — Misty spruce & aurora teal
  {
    deepShadow: '#112E38',
    shadow: '#1B4B54',
    midA: '#296E70',
    midB: '#3A8985',
    lightA: '#58ABA0',
    lightB: '#7BC7B8',
    rim: '#B5E8D8',
    blossom: '#D6FBF0',
  },
  // Tier 4: Termosfera — Frosted cerulean & silver
  {
    deepShadow: '#12263E',
    shadow: '#1D3D61',
    midA: '#2E5D8B',
    midB: '#4177A8',
    lightA: '#649DC9',
    lightB: '#8BBEE0',
    rim: '#C8E6F7',
    blossom: '#EBF8FF',
  },
  // Tier 5: Órbita Baixa — Sun-gilded autumn bronze & gold
  {
    deepShadow: '#331E10',
    shadow: '#543319',
    midA: '#825222',
    midB: '#A36B28',
    lightA: '#CC8E35',
    lightB: '#E4B14C',
    rim: '#F9DC82',
    blossom: '#FFF5CA',
  },
  // Tier 6: Coroa Estelar — Starlit rosewood & celestial ivory-gold
  {
    deepShadow: '#2B1B38',
    shadow: '#4A2D59',
    midA: '#72467A',
    midB: '#955E8E',
    lightA: '#C1869E',
    lightB: '#E2B49F',
    rim: '#FAEAAC',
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
  ctx.quadraticCurveTo(0, -wid, len * 0.52, 0);
  ctx.quadraticCurveTo(0, wid, -len * 0.5, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export class BotanicalArtCache {
  private foliageSprites = new Map<string, HTMLCanvasElement>();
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

  getFoliageSprite(tier: 1 | 2 | 3 | 4 | 5 | 6, variant: 0 | 1 | 2): HTMLCanvasElement | null {
    if (typeof document === 'undefined') {
      return null;
    }
    const key = `${tier}_${variant}`;
    const existing = this.foliageSprites.get(key);
    if (existing) {
      return existing;
    }
    const built = this.renderFoliageClusterSprite(tier, variant);
    if (built) {
      this.foliageSprites.set(key, built);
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
    variant: 0 | 1 | 2,
  ): HTMLCanvasElement | null {
    const w = 220;
    const h = 156;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const pal = PAINTERLY_TIER_PALETTES[tier - 1]!;
    const rng = mulberry32(tier * 10007 + variant * 3989 + 551);
    const cx = w * 0.5;
    const cy = h * 0.54;

    // Define 5-6 organic sub-lobe centers for a lush natural silhouette
    const subLobes: Array<{ x: number; y: number; rx: number; ry: number }> = [
      { x: cx, y: cy + 4, rx: 56, ry: 34 },
      { x: cx - 44, y: cy + 12, rx: 38, ry: 26 },
      { x: cx + 44, y: cy + 10, rx: 40, ry: 26 },
      { x: cx - 22, y: cy - 16, rx: 40, ry: 28 },
      { x: cx + 24, y: cy - 18, rx: 42, ry: 30 },
      { x: cx + (variant - 1) * 14, y: cy - 28, rx: 32, ry: 22 },
    ];

    // 1. Soft dark interior foliage body (gives dense depth without gaps)
    ctx.save();
    for (const lobe of subLobes) {
      const grad = ctx.createRadialGradient(
        lobe.x + lobe.rx * 0.18,
        lobe.y - lobe.ry * 0.25,
        4,
        lobe.x,
        lobe.y + 4,
        Math.max(lobe.rx, lobe.ry) * 1.15,
      );
      grad.addColorStop(0, pal.midA);
      grad.addColorStop(0.65, pal.shadow);
      grad.addColorStop(1, pal.deepShadow);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(lobe.x, lobe.y + 3, lobe.rx * 0.9, lobe.ry * 0.88, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 2. Deep shadow leaf brushstrokes along bottom & left underside
    for (let i = 0; i < 65; i += 1) {
      const lobe = subLobes[Math.floor(rng() * subLobes.length)]!;
      const ang = rng() * Math.PI * 2;
      const dist = Math.sqrt(rng());
      const lx = lobe.x + Math.cos(ang) * lobe.rx * dist * 0.96 - 4;
      const ly = lobe.y + Math.sin(ang) * lobe.ry * dist * 0.92 + 7;
      const leafAng = Math.atan2(ly - cy, lx - cx) + (rng() - 0.5) * 0.7;
      drawLeafBrushstroke(
        ctx,
        lx,
        ly,
        14 + rng() * 10,
        5.5 + rng() * 3.5,
        leafAng,
        rng() > 0.35 ? pal.deepShadow : pal.shadow,
        0.92,
      );
    }

    // 3. Dense painterly mid-canopy individual leaves
    for (let i = 0; i < 130; i += 1) {
      const lobe = subLobes[Math.floor(rng() * subLobes.length)]!;
      const ang = rng() * Math.PI * 2;
      const dist = Math.sqrt(rng());
      const lx = lobe.x + Math.cos(ang) * lobe.rx * dist * 1.02;
      const ly = lobe.y + Math.sin(ang) * lobe.ry * dist * 0.96;
      const leafAng = Math.atan2(ly - cy, lx - cx) + (rng() - 0.5) * 0.9;
      const color = rng() > 0.48 ? pal.midB : rng() > 0.25 ? pal.midA : pal.shadow;
      drawLeafBrushstroke(
        ctx,
        lx,
        ly,
        13 + rng() * 11,
        5 + rng() * 3.5,
        leafAng,
        color,
        0.94,
      );
    }

    // 4. Sun-kissed upper-right foliage tufts (sun is upper-right!)
    for (let i = 0; i < 90; i += 1) {
      const lobe = subLobes[Math.floor(rng() * subLobes.length)]!;
      const ang = -Math.PI * 0.95 + rng() * Math.PI * 1.25;
      const dist = Math.sqrt(rng());
      const lx = lobe.x + Math.cos(ang) * lobe.rx * dist * 0.92 + 6;
      const ly = lobe.y + Math.sin(ang) * lobe.ry * dist * 0.84 - 6;
      const leafAng = Math.atan2(ly - (cy - 10), lx - cx) + (rng() - 0.5) * 0.85;
      const color = rng() > 0.45 ? pal.lightA : pal.lightB;
      drawLeafBrushstroke(
        ctx,
        lx,
        ly,
        11 + rng() * 9,
        4.4 + rng() * 3,
        leafAng,
        color,
        0.9,
      );
    }

    // 5. Crisp translucent sunlit rim leaves catching golden daylight on the crown crest
    for (let i = 0; i < 42; i += 1) {
      const lobe = subLobes[Math.floor(rng() * (subLobes.length - 1)) + 1] ?? subLobes[0]!;
      const ang = -Math.PI * 0.82 + rng() * Math.PI * 0.92;
      const dist = 0.42 + rng() * 0.58;
      const lx = lobe.x + Math.cos(ang) * lobe.rx * dist + 7;
      const ly = lobe.y + Math.sin(ang) * lobe.ry * dist - 9;
      const leafAng = ang + (rng() - 0.5) * 0.65;
      drawLeafBrushstroke(
        ctx,
        lx,
        ly,
        9 + rng() * 7.5,
        3.4 + rng() * 2.2,
        leafAng,
        pal.rim,
        0.72 + rng() * 0.22,
      );
    }

    return canvas;
  }

  private buildCloudSprites(): void {
    this.cloudSprites = [];
    for (let v = 0; v < 3; v += 1) {
      const w = 260;
      const h = 110;
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) continue;

      const rng = mulberry32(6011 + v * 997);
      const puffs: Array<{ x: number; y: number; r: number }> = [
        { x: 64, y: 66, r: 28 + rng() * 6 },
        { x: 102, y: 50, r: 36 + rng() * 7 },
        { x: 142, y: 46, r: 38 + rng() * 8 },
        { x: 184, y: 58, r: 30 + rng() * 6 },
        { x: 212, y: 69, r: 22 + rng() * 5 },
        { x: 126, y: 68, r: 32 },
        { x: 162, y: 68, r: 30 },
      ];

      // Soft misty lavender-blue cloud base shadow
      for (const p of puffs) {
        const sg = ctx.createRadialGradient(p.x, p.y + 8, 2, p.x, p.y + 8, p.r * 1.15);
        sg.addColorStop(0, 'rgba(156, 184, 210, 0.55)');
        sg.addColorStop(0.65, 'rgba(156, 184, 210, 0.22)');
        sg.addColorStop(1, 'rgba(156, 184, 210, 0)');
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(p.x, p.y + 8, p.r * 1.15, 0, Math.PI * 2);
        ctx.fill();
      }

      // Warm sunlit volumetric cloud domes
      for (const p of puffs) {
        const lg = ctx.createRadialGradient(
          p.x + p.r * 0.22,
          p.y - p.r * 0.28,
          2,
          p.x,
          p.y,
          p.r * 1.05,
        );
        lg.addColorStop(0, 'rgba(255, 253, 244, 0.95)');
        lg.addColorStop(0.55, 'rgba(248, 249, 250, 0.72)');
        lg.addColorStop(1, 'rgba(240, 245, 252, 0)');
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * 1.05, 0, Math.PI * 2);
        ctx.fill();
      }

      this.cloudSprites.push(canvas);
    }
  }

  private buildSoilTile(): void {
    const size = 128;
    const tile = document.createElement('canvas');
    tile.width = size;
    tile.height = size;
    const ctx = tile.getContext('2d');
    if (!ctx) return;

    const rng = mulberry32(90211);
    // Fine earthy speckles & organic loam fibers
    for (let i = 0; i < 320; i += 1) {
      const x = rng() * size;
      const y = rng() * size;
      const r = 0.6 + rng() * 1.8;
      const roll = rng();
      ctx.fillStyle =
        roll > 0.66
          ? 'rgba(255, 236, 206, 0.055)'
          : roll > 0.3
            ? 'rgba(12, 7, 4, 0.11)'
            : 'rgba(180, 140, 96, 0.045)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Delicate horizontal sedimentary streaks
    ctx.strokeStyle = 'rgba(255, 238, 210, 0.03)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 18; i += 1) {
      const x = rng() * size;
      const y = rng() * size;
      const len = 10 + rng() * 24;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + len, y + (rng() - 0.5) * 2);
      ctx.stroke();
    }

    this.soilPatternCanvas = tile;
  }
}

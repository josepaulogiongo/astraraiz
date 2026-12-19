import { describe, expect, it } from 'vitest';
import {
  BIOME_BOUNDARY_Y,
  getBiomeBoundaryY,
  getCanopyGeometry,
  getCanopyTierY,
  getRootGeometry,
  getRootNodeY,
  getSkyBarrierY,
  getWorldBounds,
  sampleXylemVein,
} from '../RootGeometry';

describe('RootGeometry', () => {
  it('generates deterministic geometry for all 30 root nodes across 6 biomes', () => {
    const g1a = getRootGeometry(1);
    const g1b = getRootGeometry(1);
    const g2 = getRootGeometry(2);

    expect(g1a).toBe(g1b);
    expect(g1a.branches).toHaveLength(2);
    expect(g1a.branches[0]!.main.p3.x).not.toBe(g2.branches[0]!.main.p3.x);

    for (let id = 1; id <= 30; id += 1) {
      const expectedBiome = Math.floor((id - 1) / 5) + 1;
      expect(getRootGeometry(id).biomeId).toBe(expectedBiome);
    }
  });

  it('places all 5 biome boundaries strictly between adjacent biome root nodes', () => {
    expect(getBiomeBoundaryY(1)).toBe(BIOME_BOUNDARY_Y);
    for (let b = 1; b <= 5; b += 1) {
      const by = getBiomeBoundaryY(b);
      expect(getRootNodeY(b * 5)).toBeLessThan(by);
      expect(getRootNodeY(b * 5 + 1)).toBeGreaterThan(by);
    }
  });

  it('samples xylem veins smoothly from bottomY to topY without allocation issues', () => {
    const out = { x: 0, y: 0 };
    sampleXylemVein(1, 3, 0, 200, -300, 20, out);
    expect(out.y).toBe(200);
    sampleXylemVein(1, 3, 1, 200, -300, 20, out);
    expect(out.y).toBe(-300);
    expect(Number.isFinite(out.x)).toBe(true);
  });

  it('expands world bounds and canopy geometry across all 6 tiers and 5 sky barriers', () => {
    const b1 = getWorldBounds(1, 1);
    const b6 = getWorldBounds(30, 6);
    expect(b6.minY).toBeLessThan(b1.minY);
    expect(b6.maxY).toBeGreaterThan(b1.maxY);

    for (let tier = 1; tier <= 6; tier += 1) {
      const c = getCanopyGeometry(tier as 1 | 2 | 3 | 4 | 5 | 6);
      expect(c.branches.length).toBeGreaterThan(0);
      if (tier >= 2) {
        expect(c.blooms.some((b) => b.isDewFruit)).toBe(true);
        expect(getCanopyTierY(tier)).toBeLessThan(getSkyBarrierY(tier - 1));
        expect(getSkyBarrierY(tier - 1)).toBeLessThan(getCanopyTierY(tier - 1));
      }
    }
  });
});

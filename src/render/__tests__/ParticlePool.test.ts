import { describe, expect, it } from 'vitest';
import {
  BATTERY_SAVER_MAX_PARTICLES,
  MAX_PARTICLES,
  ParticlePool,
} from '../ParticlePool';

describe('ParticlePool', () => {
  it('never exceeds MAX_PARTICLES fixed pool limit', () => {
    const pool = new ParticlePool();
    for (let i = 0; i < MAX_PARTICLES + 100; i += 1) {
      pool.spawnAmbient('spore', 0, 100, 'emerald', 4, 5, false);
    }
    expect(pool.getActiveCount()).toBe(MAX_PARTICLES);
  });

  it('caps active particles to BATTERY_SAVER_MAX_PARTICLES when batterySaver is on', () => {
    const pool = new ParticlePool();
    for (let i = 0; i < MAX_PARTICLES; i += 1) {
      pool.spawnAmbient('firefly', 0, -100, 'leaf', 4, 5, true);
    }
    expect(pool.getActiveCount()).toBe(BATTERY_SAVER_MAX_PARTICLES);
  });

  it('advances sap orbs cleanly without NaN and deactivates finished particles', () => {
    const pool = new ParticlePool();
    pool.spawnSapOrb(0, 3, 200, -200, 18, 1.0, 'sap', 8, false);
    expect(pool.getActiveCount()).toBe(1);

    pool.update(0.5, { reducedMotion: false, batterySaver: false });
    const p = pool.particles[0]!;
    expect(p.active).toBe(true);
    expect(Number.isFinite(p.x)).toBe(true);
    expect(Number.isFinite(p.y)).toBe(true);
    expect(p.y).toBeCloseTo(0, 1);

    pool.update(1.0, { reducedMotion: false, batterySaver: false });
    expect(pool.getActiveCount()).toBe(0);
  });
});

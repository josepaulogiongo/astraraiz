import { beforeEach, describe, expect, it } from 'vitest';
import { d, spawnWorldEvent } from '../../core';
import { useGameStore } from '../useGameStore';

describe('useGameStore', () => {
  beforeEach(() => {
    useGameStore.getState().resetGame();
  });

  it('tapTree awards Lumen directly from minute 0', () => {
    const store = useGameStore.getState();
    expect(store.game.run.lumen.eq(0)).toBe(true);
    store.tapTree(0, -40);
    expect(useGameStore.getState().game.run.lumen.gt(0)).toBe(true);
    expect(useGameStore.getState().game.stats.totalLumenAllTime.gt(0)).toBe(true);
  });

  it('supports manual root -> trunk -> canopy pulse chain from minute 0', () => {
    const store = useGameStore.getState();
    expect(store.game.run.lumen.eq(0)).toBe(true);

    store.pulseRoot(1);
    expect(useGameStore.getState().game.run.rawSapBuffer.gt(0)).toBe(true);

    store.pulseTrunk();
    expect(useGameStore.getState().game.run.canopySapBuffer.gt(0)).toBe(true);

    store.pulseCanopy();
    expect(useGameStore.getState().game.run.lumen.gt(0)).toBe(true);
  });

  it('respects buy modes and shiftHeld max override', () => {
    useGameStore.setState((s) => ({
      game: {
        ...s.game,
        run: {
          ...s.game.run,
          lumen: d(1_000_000),
        },
      },
    }));

    useGameStore.getState().setBuyMode('x10');
    expect(useGameStore.getState().upgradeRoot(1)).toBe(true);
    expect(useGameStore.getState().game.run.roots[1]!.level).toBe(11);

    useGameStore.getState().setShiftHeld(true);
    expect(useGameStore.getState().upgradeTrunk()).toBe(true);
    expect(useGameStore.getState().game.run.trunkLevel).toBeGreaterThan(20);
  });

  it('supports full Layer 1 unlocking with barriers, guardians, symphony, and events', () => {
    useGameStore.setState((s) => ({
      game: {
        ...s.game,
        run: {
          ...s.game.run,
          lumen: d(1e25),
          starDew: d(50),
          roots: {
            ...s.game.run.roots,
            1: { id: 1, unlocked: true, level: 25 },
            2: { id: 2, unlocked: true, level: 1 },
            3: { id: 3, unlocked: true, level: 1 },
            4: { id: 4, unlocked: true, level: 1 },
            5: { id: 5, unlocked: true, level: 15 },
          },
          trunkLevel: 25,
          canopyLevel: 25,
        },
      },
    }));

    // Root 6 blocked until Soil Barrier 1 is broken
    expect(useGameStore.getState().unlockRoot(6)).toBe(false);
    expect(useGameStore.getState().breakSoilBarrier(1)).toBe(true);
    expect(useGameStore.getState().unlockRoot(6)).toBe(true);

    // Sky Barrier 1 advances canopy to Tier 2
    expect(useGameStore.getState().breakSkyBarrier(1)).toBe(true);
    expect(useGameStore.getState().game.run.canopyTier).toBe(2);

    // Unlock 3 Guardians across 3 sectors and trigger Symphony
    expect(useGameStore.getState().unlockGuardian('micelio_batedor')).toBe(true);
    expect(useGameStore.getState().unlockGuardian('nautilus_osmotico')).toBe(true);
    expect(useGameStore.getState().unlockGuardian('mariposa_lumen')).toBe(true);
    expect(useGameStore.getState().triggerSymphony()).toBe(true);
    expect(useGameStore.getState().game.stats.symphoniesTriggered).toBe(1);

    // Spawn and catch a rare spore event through store
    useGameStore.setState((s) => ({
      game: spawnWorldEvent(s.game, Date.now(), 'bioluminescent_spore'),
    }));
    expect(useGameStore.getState().tapWorldEvent()).toBe(true);
    expect(useGameStore.getState().game.stats.eventsCaught).toBe(1);
  });

  it('updates settings including ambient volume and toggles mute cleanly', () => {
    useGameStore.getState().updateSettings({
      notation: 'scientific',
      batterySaver: true,
      ambientVolume: 0.6,
    });
    expect(useGameStore.getState().game.settings.notation).toBe('scientific');
    expect(useGameStore.getState().game.settings.batterySaver).toBe(true);
    expect(useGameStore.getState().game.settings.ambientVolume).toBe(0.6);

    const before = useGameStore.getState().game.settings.muted;
    useGameStore.getState().toggleMute();
    expect(useGameStore.getState().game.settings.muted).toBe(!before);
  });

  it('toggles slide-over menu drawer and opens specific tabs cleanly', () => {
    expect(useGameStore.getState().menuOpen).toBe(false);
    useGameStore.getState().toggleMenu();
    expect(useGameStore.getState().menuOpen).toBe(true);
    useGameStore.getState().setMenuOpen(false);
    expect(useGameStore.getState().menuOpen).toBe(false);

    useGameStore.getState().openMenuTab('mutations');
    expect(useGameStore.getState().menuOpen).toBe(true);
    expect(useGameStore.getState().activeTab).toBe('mutations');
  });

  it('triggers and dismisses planet arrival banner when switching worlds', () => {
    expect(useGameStore.getState().planetArrivalBanner).toBeNull();
    useGameStore.getState().debugSwitchPlanet('cristalia');
    expect(useGameStore.getState().game.meta.activePlanetId).toBe('cristalia');
    expect(useGameStore.getState().planetArrivalBanner?.planetId).toBe('cristalia');

    useGameStore.getState().dismissPlanetArrivalBanner();
    expect(useGameStore.getState().planetArrivalBanner).toBeNull();
  });
});

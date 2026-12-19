import { describe, expect, it } from 'vitest';
import { hitTestTree } from '../../render/HitTesting';
import { d } from '../decimal';
import { spawnWorldEvent, stepWorldEvent, tapWorldEvent } from '../events';
import { activateGuardian, unlockGuardian } from '../guardians';
import { createInitialGameState } from '../types';

describe('rare world events and canvas hit-testing', () => {
  it('spawns, moves, expires, and catches Bioluminescent Spore', () => {
    const start = createInitialGameState(1000);
    const spawned = spawnWorldEvent(start, 1000, 'bioluminescent_spore', () => 0.5);
    expect(spawned.run.activeEvent?.kind).toBe('bioluminescent_spore');

    // Hit-testing prioritizes active event over tree underneath
    const evt = spawned.run.activeEvent!;
    const hit = hitTestTree(evt.worldX + 5, evt.worldY - 5, spawned);
    expect(hit).toEqual({
      kind: 'event',
      eventId: evt.id,
      eventKind: 'bioluminescent_spore',
    });

    // Moving advances position
    const moved = stepWorldEvent(spawned, 1, 2000);
    expect(moved.run.activeEvent?.worldY).not.toBe(evt.worldY);

    // Catch grants Lumen
    const caught = tapWorldEvent(moved, 2500);
    expect(caught.ok).toBe(true);
    expect(caught.eventCaught).toBe(true);
    expect(caught.state.run.activeEvent).toBeNull();
    expect(caught.state.run.lumen.gt(0)).toBe(true);
    expect(caught.state.stats.eventsCaught).toBe(1);

    // Expiration clears event cleanly
    const expired = stepWorldEvent(spawned, 1, evt.expiresAt + 10);
    expect(expired.run.activeEvent).toBeNull();
  });

  it('grants 3x global buff for 60s on Dew Comet catch', () => {
    const now = 5000;
    const spawned = spawnWorldEvent(
      { ...createInitialGameState(now), run: { ...createInitialGameState(now).run, canopyTier: 2 } },
      now,
      'dew_comet',
    );
    const caught = tapWorldEvent(spawned, now + 1000);
    expect(caught.ok).toBe(true);
    expect(caught.eventCaught).toBe(true);
    expect(caught.state.run.starDew.eq(1)).toBe(true);
    const buff = caught.state.run.activeBuffs.find((b) => b.id === 'event_dew_comet');
    expect(buff?.multiplier).toBe(3);
    expect(buff?.endsAt).toBe(now + 1000 + 60_000);
  });

  it('requires 3 taps on Resonance Node and reduces active Guardian cooldowns by 20%', () => {
    const now = 10_000;
    let state = {
      ...createInitialGameState(now),
      run: { ...createInitialGameState(now).run, lumen: d(1000) },
    };
    state = unlockGuardian(state, 'micelio_batedor').state;
    state = activateGuardian(state, 'micelio_batedor', now).state;
    const initialRemaining = state.meta.guardians['micelio_batedor']!.cooldownEndAt - now;
    expect(initialRemaining).toBeGreaterThan(0);

    state = spawnWorldEvent(state, now, 'resonance_node');
    const t1 = tapWorldEvent(state, now + 200);
    expect(t1.eventCaught).toBe(false);
    expect(t1.tapsDone).toBe(1);

    const t2 = tapWorldEvent(t1.state, now + 400);
    expect(t2.eventCaught).toBe(false);
    expect(t2.tapsDone).toBe(2);

    const t3 = tapWorldEvent(t2.state, now + 600);
    expect(t3.eventCaught).toBe(true);
    const newRemaining = t3.state.meta.guardians['micelio_batedor']!.cooldownEndAt - (now + 600);
    expect(newRemaining).toBeLessThan(initialRemaining * 0.85);
  });
});

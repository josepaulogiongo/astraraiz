import { d, maxDecimal, ONE, safeDecimal, ZERO } from './decimal';
import { evaluateFlow } from './formulas';
import { reduceAllGuardianCooldowns } from './guardians';
import { getMutationEventRewardMult, getMutationEventSpawnSpeedMult } from './mutations';
import { getActivePlanetModifiers } from './planets';
import {
  type ActionResult,
  type ActiveWorldEvent,
  type GameState,
  type WorldEventKind,
} from './types';

export const EVENT_MIN_INTERVAL_MS = 120_000; // 2 min
export const EVENT_MAX_INTERVAL_MS = 300_000; // 5 min
export const SPORE_DURATION_MS = 22_000;
export const COMET_DURATION_MS = 16_000;
export const RESONANCE_DURATION_MS = 20_000;
export const COMET_BUFF_DURATION_MS = 60_000;
export const COMET_BUFF_MULTIPLIER = 3;
export const SPORE_LUMEN_SECONDS = 240; // 4 min of production
export const MIN_SPORE_LUMEN = d(50);

const ALL_EVENT_KINDS: readonly WorldEventKind[] = [
  'bioluminescent_spore',
  'dew_comet',
  'resonance_node',
];

function getTotalEventSpawnSpeedMult(state: GameState): number {
  return (
    getMutationEventSpawnSpeedMult(state) *
    getActivePlanetModifiers(state).eventSpawnSpeedMult
  );
}

function nextDelayMs(rng: () => number, spawnSpeedMult = 1): number {
  const clamped = Math.max(0, Math.min(1, rng()));
  const base =
    EVENT_MIN_INTERVAL_MS + clamped * (EVENT_MAX_INTERVAL_MS - EVENT_MIN_INTERVAL_MS);
  return Math.round(base / Math.max(0.25, spawnSpeedMult));
}

function getDeepestUnlockedRoot(state: GameState): number {
  let deepest = 1;
  for (let i = 1; i <= 30; i += 1) {
    if (state.run.roots[i]?.unlocked) {
      deepest = i;
    }
  }
  return deepest;
}

export function spawnWorldEvent(
  state: GameState,
  nowMs: number,
  forcedKind?: WorldEventKind,
  rng: () => number = Math.random,
): GameState {
  const kind =
    forcedKind ??
    ALL_EVENT_KINDS[Math.min(ALL_EVENT_KINDS.length - 1, Math.floor(rng() * ALL_EVENT_KINDS.length))]!;
  const deepestRoot = getDeepestUnlockedRoot(state);
  const maxRootY = 110 + (deepestRoot - 1) * 135;
  const canopyTierY = -225 - (state.run.canopyTier - 1) * 320;

  let event: ActiveWorldEvent;
  const id = `evt_${kind}_${nowMs}`;

  if (kind === 'bioluminescent_spore') {
    const startY = Math.max(120, Math.min(maxRootY, 140 + rng() * Math.max(80, maxRootY - 120)));
    const side = rng() > 0.5 ? 1 : -1;
    event = {
      id,
      kind,
      worldX: side * (55 + rng() * 90),
      worldY: startY,
      vx: -side * 10,
      vy: -20,
      radius: 28,
      tapsRequired: 1,
      tapsDone: 0,
      spawnedAt: nowMs,
      expiresAt: nowMs + SPORE_DURATION_MS,
    };
  } else if (kind === 'dew_comet') {
    const startFromLeft = rng() > 0.5;
    event = {
      id,
      kind,
      worldX: startFromLeft ? -210 : 210,
      worldY: Math.min(-180, canopyTierY - 40),
      vx: startFromLeft ? 34 : -34,
      vy: 4,
      radius: 30,
      tapsRequired: 1,
      tapsDone: 0,
      spawnedAt: nowMs,
      expiresAt: nowMs + COMET_DURATION_MS,
    };
  } else {
    event = {
      id,
      kind,
      worldX: (rng() - 0.5) * 44,
      worldY: -55 + (rng() - 0.5) * 60,
      vx: 0,
      vy: 0,
      radius: 32,
      tapsRequired: 3,
      tapsDone: 0,
      spawnedAt: nowMs,
      expiresAt: nowMs + RESONANCE_DURATION_MS,
    };
  }

  return {
    ...state,
    run: {
      ...state.run,
      activeEvent: event,
      nextEventSpawnAt: nowMs + nextDelayMs(rng, getTotalEventSpawnSpeedMult(state)),
    },
  };
}

export function stepWorldEvent(
  state: GameState,
  dtSec: number,
  nowMs: number,
  rng: () => number = Math.random,
): GameState {
  const active = state.run.activeEvent;

  if (!active) {
    if (nowMs >= state.run.nextEventSpawnAt && state.run.nextEventSpawnAt > 0) {
      return spawnWorldEvent(state, nowMs, undefined, rng);
    }
    if (state.run.nextEventSpawnAt <= 0) {
      return {
        ...state,
        run: {
          ...state.run,
          nextEventSpawnAt: nowMs + nextDelayMs(rng, getTotalEventSpawnSpeedMult(state)),
        },
      };
    }
    return state;
  }

  if (nowMs >= active.expiresAt) {
    return {
      ...state,
      run: {
        ...state.run,
        activeEvent: null,
        nextEventSpawnAt: Math.max(
          state.run.nextEventSpawnAt,
          nowMs + nextDelayMs(rng, getTotalEventSpawnSpeedMult(state)),
        ),
      },
    };
  }

  // Smooth procedural movement within world bounds.
  let nextX = active.worldX + active.vx * dtSec;
  let nextY = active.worldY + active.vy * dtSec;
  let nextVx = active.vx;

  if (active.kind === 'bioluminescent_spore') {
    const wobble = Math.sin((nowMs - active.spawnedAt) * 0.003) * 18 * dtSec;
    nextX += wobble;
    if (nextX > 160 || nextX < -160) {
      nextVx = -nextVx;
      nextX = Math.max(-160, Math.min(160, nextX));
    }
    if (nextY < -40) {
      nextY = -40;
    }
  } else if (active.kind === 'dew_comet') {
    if (nextX > 240) {
      nextX = -240;
    } else if (nextX < -240) {
      nextX = 240;
    }
  }

  return {
    ...state,
    run: {
      ...state.run,
      activeEvent: {
        ...active,
        worldX: nextX,
        worldY: nextY,
        vx: nextVx,
      },
    },
  };
}

export function tapWorldEvent(
  state: GameState,
  nowMs: number,
  rng: () => number = Math.random,
): ActionResult {
  const active = state.run.activeEvent;
  if (!active || nowMs >= active.expiresAt) {
    return { ok: false, reason: 'NO_ACTIVE_EVENT', state };
  }

  const nextTaps = active.tapsDone + 1;
  if (nextTaps < active.tapsRequired) {
    return {
      ok: true,
      eventCaught: false,
      eventKind: active.kind,
      tapsDone: nextTaps,
      tapsRequired: active.tapsRequired,
      state: {
        ...state,
        run: {
          ...state.run,
          activeEvent: {
            ...active,
            tapsDone: nextTaps,
          },
        },
      },
    };
  }

  // Reward granted!
  const flow = evaluateFlow(state, true);
  const lumenPerSec = safeDecimal(flow.effectiveRate.mul(flow.lumenValue));
  const rewardMult = getMutationEventRewardMult(state);
  let lumenReward = ZERO;
  let starDewReward = ZERO;
  let nextBuffs = state.run.activeBuffs.filter((b) => b.endsAt > nowMs);
  let nextState: GameState = state;

  if (active.kind === 'bioluminescent_spore') {
    lumenReward = maxDecimal(
      MIN_SPORE_LUMEN,
      safeDecimal(lumenPerSec.mul(SPORE_LUMEN_SECONDS)),
    ).mul(rewardMult);
    if (state.run.canopyTier >= 2) {
      starDewReward = safeDecimal(ONE.mul(rewardMult).ceil());
    }
  } else if (active.kind === 'dew_comet') {
    nextBuffs = [
      ...nextBuffs.filter((b) => b.id !== 'event_dew_comet'),
      {
        id: 'event_dew_comet',
        source: 'event_dew_comet',
        target: 'global',
        multiplier: COMET_BUFF_MULTIPLIER,
        endsAt: nowMs + COMET_BUFF_DURATION_MS,
      },
    ];
    if (state.run.canopyTier >= 2) {
      starDewReward = safeDecimal(ONE.mul(rewardMult).ceil());
    }
  } else {
    // Resonance Node: -20% remaining cooldown on all Guardians + 30s Lumen burst.
    nextState = reduceAllGuardianCooldowns(nextState, nowMs, 0.2);
    lumenReward = maxDecimal(d(20), safeDecimal(lumenPerSec.mul(30))).mul(rewardMult);
  }

  lumenReward = safeDecimal(lumenReward);

  const finalState: GameState = {
    ...nextState,
    stats: {
      ...nextState.stats,
      eventsCaught: nextState.stats.eventsCaught + 1,
      sporesCaught:
        nextState.stats.sporesCaught + (active.kind === 'bioluminescent_spore' ? 1 : 0),
      cometsCaught:
        nextState.stats.cometsCaught + (active.kind === 'dew_comet' ? 1 : 0),
      resonanceNodesCaught:
        nextState.stats.resonanceNodesCaught + (active.kind === 'resonance_node' ? 1 : 0),
      totalLumenAllTime: safeDecimal(nextState.stats.totalLumenAllTime.add(lumenReward)),
    },
    run: {
      ...nextState.run,
      lumen: safeDecimal(nextState.run.lumen.add(lumenReward)),
      lumenRunTotal: safeDecimal(nextState.run.lumenRunTotal.add(lumenReward)),
      starDew: safeDecimal(nextState.run.starDew.add(starDewReward)),
      activeBuffs: nextBuffs,
      activeEvent: null,
      nextEventSpawnAt: nowMs + nextDelayMs(rng, getTotalEventSpawnSpeedMult(state)),
    },
  };

  return {
    ok: true,
    eventCaught: true,
    eventKind: active.kind,
    tapsDone: nextTaps,
    tapsRequired: active.tapsRequired,
    amountProduced: lumenReward,
    starDewGained: starDewReward,
    state: finalState,
  };
}

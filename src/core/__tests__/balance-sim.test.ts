import { describe, expect, it } from 'vitest';
import { COSMIC_UPGRADES, getNextPlanetId, type CosmicUpgradeId } from '../../data/planets';
import { MUTATIONS, type MutationId } from '../../data/mutations';
import { GUARDIANS, type GuardianId } from '../../data/guardians';
import { evaluateAchievementsAndJournal } from '../achievements';
import {
  previewCanopyUpgrade,
  previewRootUpgrade,
  previewTrunkUpgrade,
  pulseCanopy,
  pulseRoot,
  pulseTrunk,
  unlockRoot,
  upgradeCanopy,
  upgradeRoot,
  upgradeTrunk,
} from '../actions';
import {
  breakSkyBarrier,
  breakSoilBarrier,
  evaluateSkyBarrier,
  evaluateSoilBarrier,
} from '../barriers';
import { d, Decimal } from '../decimal';
import { evaluateFlow, TOTAL_ROOT_NODES } from '../formulas';
import { triggerSymphonyCombo, unlockGuardian, upgradeGuardian } from '../guardians';
import { buyMutation, canBuyMutation } from '../mutations';
import { calculateOfflineProgress } from '../offline';
import {
  buyCosmicUpgrade,
  canBuyCosmicUpgrade,
  canTriggerTrueEnding,
  completeTrueEnding,
  launchStellarSeed,
  previewPlanetaryAwakening,
  pulseStellarBridge,
  transcend,
} from '../planets';
import { pollinate, previewPollination } from '../prestige';
import { tick } from '../simulation';
import { createInitialGameState, type GameState, type PlanetId } from '../types';

const ACTIVE_SESSION_SEC = 15 * 60; // 15 min active per session
const OFFLINE_GAP_SEC = 7 * 3600 + 45 * 60; // 7h45m offline between sessions
const SESSIONS_PER_DAY = 3; // 24h virtual per day
const MAX_DAYS = 40;

const MUTATION_PRIORITY: readonly MutationId[] = [
  'root_vitality',
  'xylem_pressure',
  'canopy_luminance',
  'pollen_harvest',
  'root_cost_reduction',
  'xylem_cost_reduction',
  'canopy_cost_reduction',
  'offline_efficiency',
  'symphony_button',
  'auto_buyer',
  'auto_break_barriers',
  'root_headstart_3',
  'root_headstart_5',
  'root_milestone_power',
  'root_deep_synergy',
  'root_starting_lumen',
  'harmonic_boost_1',
  'harmonic_boost_2',
  'trunk_slot_2',
  'canopy_slot_2',
  'canopy_slot_3',
  'canopy_dew_surge',
  'canopy_crit_bloom',
  'xylem_buffer_surge',
  'harmonic_tolerance',
  'offline_cap',
  'guardian_cooldown_mastery',
  'event_magnet',
];

const COSMIC_PRIORITY: readonly CosmicUpgradeId[] = [
  'cos_stellar_flow',
  'cos_root_singularity',
  'cos_xylem_superconduct',
  'cos_pollen_nova',
  'cos_essence_resonance',
  'cos_bridge_catalyst',
];

function buyAffordableMutations(state: GameState): GameState {
  let current = state;
  for (let pass = 0; pass < 40; pass += 1) {
    let bought = false;
    for (const mId of MUTATION_PRIORITY) {
      if (canBuyMutation(current, mId)) {
        const res = buyMutation(current, mId);
        if (res.ok) {
          current = res.state;
          bought = true;
        }
      }
    }
    // Safety sweep for any unlisted mutation
    if (!bought) {
      for (const m of MUTATIONS) {
        if (canBuyMutation(current, m.id)) {
          const res = buyMutation(current, m.id);
          if (res.ok) {
            current = res.state;
            bought = true;
          }
        }
      }
    }
    if (!bought) break;
  }
  return current;
}

function buyAffordableCosmicUpgrades(state: GameState): GameState {
  let current = state;
  for (let pass = 0; pass < 20; pass += 1) {
    let bought = false;
    for (const cid of COSMIC_PRIORITY) {
      if (canBuyCosmicUpgrade(current, cid)) {
        const res = buyCosmicUpgrade(current, cid);
        if (res.ok) {
          current = res.state;
          bought = true;
        }
      }
    }
    if (!bought && COSMIC_UPGRADES.length > 0) {
      break;
    }
  }
  return current;
}

function buyAffordableGuardians(state: GameState): GameState {
  let current = state;
  for (const g of GUARDIANS) {
    if (!current.meta.guardians[g.id]?.unlocked) {
      const res = unlockGuardian(current, g.id as GuardianId);
      if (res.ok) {
        current = res.state;
      }
    }
  }
  // Upgrade core trio lightly if cheap relative to current Lumen
  const budget = current.run.lumen.mul(0.05);
  for (const gId of ['micelio_batedor', 'nautilus_osmotico', 'mariposa_lumen', 'verme_magma', 'beija_estrela', 'coruja_eclipse'] as GuardianId[]) {
    if (current.meta.guardians[gId]?.unlocked) {
      const res = upgradeGuardian(current, gId);
      if (res.ok && res.costPaid && res.costPaid.lte(budget)) {
        current = res.state;
      }
    }
  }
  return current;
}

function performBotInvestments(state: GameState, nowMs: number): GameState {
  let current = state;

  // Break any ready soil/sky barriers first (without spending away our last dew unnecessarily)
  for (let id = 1; id <= 5; id += 1) {
    if (!current.run.brokenSoilBarriers.includes(id)) {
      const ev = evaluateSoilBarrier(current, id, nowMs);
      if (ev.canBreak) {
        const res = breakSoilBarrier(current, id, nowMs);
        if (res.ok) current = res.state;
      }
    }
  }
  for (let id = 1; id <= 5; id += 1) {
    if (!current.run.brokenSkyBarriers.includes(id)) {
      const ev = evaluateSkyBarrier(current, id, nowMs);
      if (ev.canBreak) {
        const res = breakSkyBarrier(current, id, nowMs);
        if (res.ok) current = res.state;
      }
    }
  }

  // Unlock next root whenever affordable
  for (let id = 2; id <= TOTAL_ROOT_NODES; id += 1) {
    if (!current.run.roots[id]?.unlocked) {
      const res = unlockRoot(current, id, 0, true);
      if (res.ok) {
        current = res.state;
      } else {
        break;
      }
    }
  }

  // Buy guardians
  current = buyAffordableGuardians(current);

  // Invest in current bottleneck in bounded rounds
  for (let round = 0; round < 18; round += 1) {
    const flow = evaluateFlow(current, true);
    let progressed = false;

    if (flow.bottleneck === 'trunk') {
      const res = upgradeTrunk(current, 'max');
      if (res.ok) {
        current = res.state;
        progressed = true;
      } else {
        const x1 = upgradeTrunk(current, 'x1');
        if (x1.ok) {
          current = x1.state;
          progressed = true;
        }
      }
    } else if (flow.bottleneck === 'canopy') {
      const res = upgradeCanopy(current, 'max');
      if (res.ok) {
        current = res.state;
        progressed = true;
      } else {
        const x1 = upgradeCanopy(current, 'x1');
        if (x1.ok) {
          current = x1.state;
          progressed = true;
        }
      }
    } else {
      // Upgrade deepest unlocked root first (strongest base production)
      for (let id = TOTAL_ROOT_NODES; id >= 1; id -= 1) {
        if (current.run.roots[id]?.unlocked) {
          const prev = previewRootUpgrade(current, id, 'max');
          if (prev.canAfford && prev.count > 0) {
            const res = upgradeRoot(current, id, 'max');
            if (res.ok) {
              current = res.state;
              progressed = true;
              break;
            }
          }
        }
      }
    }

    // Balance fallback if bottleneck couldn't be upgraded this round
    if (!progressed) {
      const tP = previewTrunkUpgrade(current, 'x1');
      const cP = previewCanopyUpgrade(current, 'x1');
      if (tP.canAfford) {
        const r = upgradeTrunk(current, 'x1');
        if (r.ok) {
          current = r.state;
          progressed = true;
        }
      } else if (cP.canAfford) {
        const r = upgradeCanopy(current, 'x1');
        if (r.ok) {
          current = r.state;
          progressed = true;
        }
      }
    }
    if (!progressed) break;
  }

  current = evaluateAchievementsAndJournal(current).state;
  return current;
}

describe('30-day headless balance simulator', () => {
  it('hits proportional pacing targets (1st Pollination 0.5–3h, Gaia 4–10d, True Ending 18–35d) with balanced sectors and zero NaN/Infinity/deadlocks', () => {
    const startMs = 1_700_000_000_000;
    let state = createInitialGameState(startMs);
    let virtualSec = 0;

    let firstPollinationHours: number | null = null;
    const planetCompletionDays: Partial<Record<PlanetId, number>> = {};
    let trueEndingDays: number | null = null;

    let lastProgressSignature = '';
    let lastProgressSec = 0;
    let maxStallHours = 0;

    // Check first-day continuous curve in 5-min steps (0 -> 5h) to accurately measure 1st Pollination (target 2–4h)
    let firstPollinationState = createInitialGameState(startMs);
    for (let m = 0; m < 60; m += 1) {
      const stepMs = startMs + m * 300_000;
      if (m < 2) {
        for (let t = 0; t < 20; t += 1) {
          firstPollinationState = pulseRoot(firstPollinationState, 1).state;
          firstPollinationState = pulseTrunk(firstPollinationState).state;
          firstPollinationState = pulseCanopy(firstPollinationState).state;
          firstPollinationState = tick(firstPollinationState, 1, stepMs + t * 1000);
        }
      }
      firstPollinationState = tick(firstPollinationState, 300, stepMs);
      firstPollinationState = performBotInvestments(firstPollinationState, stepMs);
      if (firstPollinationHours === null && previewPollination(firstPollinationState).canPollinate) {
        firstPollinationHours = ((m + 1) * 300) / 3600;
        break;
      }
    }

    const totalSessions = MAX_DAYS * SESSIONS_PER_DAY;
    for (let session = 0; session < totalSessions; session += 1) {
      const nowMs = startMs + virtualSec * 1000;

      // Early manual taps until starter trio is unlocked
      if (
        !state.meta.guardians['micelio_batedor']?.unlocked ||
        !state.meta.guardians['nautilus_osmotico']?.unlocked ||
        !state.meta.guardians['mariposa_lumen']?.unlocked
      ) {
        for (let t = 0; t < 20; t += 1) {
          state = pulseRoot(state, 1).state;
          state = pulseTrunk(state).state;
          state = pulseCanopy(state).state;
          state = tick(state, 2, nowMs + t * 2000);
        }
      }

      // Check Planetary Awakening & Stellar Seed launch FIRST (after offline income arrives, like a real player!)
      const checkAndLaunch = () => {
        const aw = previewPlanetaryAwakening(state);
        if (aw.canAwaken) {
          const completedId = state.meta.activePlanetId;
          const nextId = getNextPlanetId(completedId) ?? completedId;
          const seedRes = launchStellarSeed(state, nextId, startMs + virtualSec * 1000);
          if (seedRes.ok) {
            state = seedRes.state;
            if (planetCompletionDays[completedId] === undefined) {
              planetCompletionDays[completedId] = virtualSec / 86400;
            }
            state = buyAffordableCosmicUpgrades(state);
            state = buyAffordableMutations(state);
            return true;
          }
        }
        return false;
      };

      checkAndLaunch();

      // Trigger one Symphony combo per active session once unlocked
      const symRes = triggerSymphonyCombo(state, nowMs);
      if (symRes.ok) {
        state = symRes.state;
      }

      // Active 15-minute session in 3 × 300s steps (investing at each step unless ready to awaken)
      const subStepSec = 300;
      const subSteps = ACTIVE_SESSION_SEC / subStepSec;
      for (let s = 0; s < subSteps; s += 1) {
        const stepMs = nowMs + s * subStepSec * 1000;
        state = tick(state, subStepSec, stepMs);
        virtualSec += subStepSec;
        if (!checkAndLaunch()) {
          const awPre = previewPlanetaryAwakening(state);
          // Only save lumen when actually close (within 0.25x of awakening cost), otherwise keep investing!
          const closeToAwakening =
            awPre.rootReady &&
            awPre.canopyReady &&
            awPre.starDewReady &&
            state.run.lumen.gte(awPre.lumenCost.mul(0.25));
          if (!closeToAwakening) {
            state = performBotInvestments(state, stepMs);
          }
        }

        // Charge Stellar Bridge when all 5 fragments gathered
        if (state.meta.coreFragments >= 5 && state.meta.stellarBridgeCharge < 100) {
          for (let p = 0; p < 8; p += 1) {
            const br = pulseStellarBridge(state);
            if (br.ok) state = br.state;
          }
        }
      }

      // Check Planetary Awakening & Stellar Seed launch
      if (!checkAndLaunch()) {
        // Pollinate strategically when pollen gain meaningfully boosts lifetime pollen
        // (and after letting the run actually push barriers/canopy tiers instead of loop-resetting).
        const pollPreview = previewPollination(state);
        const canPushAwakeningSoon =
          state.meta.activePlanetId === 'eter' &&
          state.run.lumenRunTotal.gte(new Decimal('1e150'));
        if (pollPreview.canPollinate && !canPushAwakeningSoon) {
          const allMutMax = MUTATIONS.every(
            (m) => (state.meta.mutations[m.id] ?? 0) >= m.maxLevel,
          );
          const minRunSec = allMutMax ? 2 * OFFLINE_GAP_SEC : 0;
          const threshold =
            state.stats.totalPollinations === 0
              ? d(1)
              : state.meta.pollenLifetime.mul(allMutMax ? 2.5 : 0.8);
          if (state.run.runPlayTimeSec >= minRunSec && pollPreview.pollenGain.gte(threshold)) {
            const pRes = pollinate(state, startMs + virtualSec * 1000);
            if (pRes.ok) {
              state = pRes.state;
              state = buyAffordableMutations(state);
            }
          }
        }
      }

      // True Ending check
      if (trueEndingDays === null && canTriggerTrueEnding(state)) {
        const endRes = completeTrueEnding(state, startMs + virtualSec * 1000);
        if (endRes.ok) {
          state = endRes.state;
          trueEndingDays = virtualSec / 86400;
          break;
        }
      }

      // Offline block between sessions (O(1) exact analytical formula)
      const offRes = calculateOfflineProgress(
        state,
        OFFLINE_GAP_SEC,
        startMs + (virtualSec + OFFLINE_GAP_SEC) * 1000,
      );
      state = offRes.state;
      virtualSec += OFFLINE_GAP_SEC;
      state = evaluateAchievementsAndJournal(state).state;

      // Assert numerical integrity on every session
      const flowCheck = evaluateFlow(state, true);
      expect(state.run.lumen.isFinite() && !state.run.lumen.isNan()).toBe(true);
      expect(state.meta.pollen.isFinite() && !state.meta.pollen.isNan()).toBe(true);
      expect(state.meta.cosmicEssence.isFinite() && !state.meta.cosmicEssence.isNan()).toBe(true);
      expect(flowCheck.effectiveRate.isFinite() && !flowCheck.effectiveRate.isNan()).toBe(true);

      // Deadlock detector (no progression for > 48 virtual hours)
      const highestRoot = (() => {
        let h = 1;
        for (let i = 1; i <= TOTAL_ROOT_NODES; i += 1) {
          if (state.run.roots[i]?.unlocked) h = i;
        }
        return h;
      })();
      const sig = [
        state.meta.activePlanetId,
        state.meta.completedPlanets.length,
        state.stats.totalPollinations,
        highestRoot,
        state.run.canopyTier,
        state.run.lumenRunTotal.log10().floor().toString(),
      ].join(':');
      if (sig !== lastProgressSignature) {
        const stallH = (virtualSec - lastProgressSec) / 3600;
        if (stallH > maxStallHours) maxStallHours = stallH;
        lastProgressSignature = sig;
        lastProgressSec = virtualSec;
      }
    }

    // Log diagnostic pacing table for calibration
    const endAwaken = previewPlanetaryAwakening(state);
    // eslint-disable-next-line no-console
    console.info('[BALANCE SIM REPORT]', {
      firstPollinationHours: firstPollinationHours?.toFixed(2) ?? 'NOT_REACHED',
      planetCompletionDays: Object.fromEntries(
        Object.entries(planetCompletionDays).map(([k, v]) => [k, v?.toFixed(2)]),
      ),
      trueEndingDays: trueEndingDays?.toFixed(2) ?? 'NOT_REACHED',
      totalPollinations: state.stats.totalPollinations,
      achievements: state.meta.achievements.length,
      maxStallHours: maxStallHours.toFixed(2),
      finalPlanet: state.meta.activePlanetId,
      finalLumenLog10: state.run.lumenRunTotal.gt(0)
        ? state.run.lumenRunTotal.log10().toNumber().toFixed(1)
        : '0',
      cosmicEssence: state.meta.cosmicEssence.toString(),
      endAwaken: {
        rootReady: endAwaken.rootReady,
        canopyReady: endAwaken.canopyReady,
        lumenReady: endAwaken.lumenReady,
        starDewReady: endAwaken.starDewReady,
        canopyTier: state.run.canopyTier,
        starDew: state.run.starDew.toFixed(1),
        brokenSoil: state.run.brokenSoilBarriers,
        brokenSky: state.run.brokenSkyBarriers,
        soil1: evaluateSoilBarrier(state, 1, startMs + virtualSec * 1000).requirements.map((r) => `${r.id}:${r.met}`).join(','),
        sky1: evaluateSkyBarrier(state, 1, startMs + virtualSec * 1000).requirements.map((r) => `${r.id}:${r.met}`).join(','),
        pollenLifetime: state.meta.pollenLifetime.toString(),
        flowRates: (() => {
          const f = evaluateFlow(state, false);
          return `R=${f.rootRate.log10().toFixed(1)} T=${f.trunkRate.log10().toFixed(1)} C=${f.canopyRate.log10().toFixed(1)} V=${f.lumenValue.log10().toFixed(1)}`;
        })(),
        transCycle: state.meta.transcendenceCycle,
        eterPhase: state.stats.totalPlayTimeSec % 900,
      },
    });

    // Core pacing invariants
    expect(firstPollinationHours, '1st Pollination must occur between 0.5h and 3h').not.toBeNull();
    expect(firstPollinationHours!).toBeGreaterThanOrEqual(0.5);
    expect(firstPollinationHours!).toBeLessThanOrEqual(3);

    expect(planetCompletionDays.gaia, 'Gaia must complete between 4 and 10 days').toBeDefined();
    expect(planetCompletionDays.gaia!).toBeGreaterThanOrEqual(4);
    expect(planetCompletionDays.gaia!).toBeLessThanOrEqual(10);

    // All 5 planets progress smoothly in sequence
    expect(planetCompletionDays.cristalia!).toBeGreaterThan(planetCompletionDays.gaia!);
    expect(planetCompletionDays.ignis!).toBeGreaterThan(planetCompletionDays.cristalia!);
    expect(planetCompletionDays.vespera!).toBeGreaterThan(planetCompletionDays.ignis!);
    expect(planetCompletionDays.eter!).toBeGreaterThan(planetCompletionDays.vespera!);

    expect(trueEndingDays, 'True Ending must occur between 18 and 35 days').not.toBeNull();
    expect(trueEndingDays!).toBeGreaterThanOrEqual(18);
    expect(trueEndingDays!).toBeLessThanOrEqual(35);

    expect(maxStallHours, 'No deadlock > 24h virtual').toBeLessThanOrEqual(24);

    // Verify all 3 sectors stay proportional in late game (within 15 orders of magnitude, never 30+ apart!)
    const endFlow = evaluateFlow(state, false);
    const rLog = endFlow.rootRate.log10().toNumber();
    const tLog = endFlow.trunkRate.log10().toNumber();
    const cLog = endFlow.canopyRate.log10().toNumber();
    expect(Math.max(rLog, tLog, cLog) - Math.min(rLog, tLog, cLog)).toBeLessThanOrEqual(15);

    // Post-ending Endless Mode sanity past 1e308
    const endlessState = {
      ...state,
      meta: { ...state.meta, endlessModeUnlocked: true },
      run: { ...state.run, lumenRunTotal: new Decimal('1e320') },
    };
    const tr = transcend(endlessState, startMs + virtualSec * 1000);
    expect(tr.ok).toBe(true);
    expect(tr.state.meta.transcendenceCycle).toBe(1);
    expect(evaluateFlow(tr.state, false).effectiveRate.isFinite()).toBe(true);
  });
});

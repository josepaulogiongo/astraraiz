import {
  STELLAR_BRIDGE_BASE_CHARGE_SEC,
  STELLAR_BRIDGE_PULSE_PERCENT,
  TRANSCENDENCE_BASE_LUMEN,
  TRANSCENDENCE_MULT_EXP_PER_CYCLE,
  TRANSCENDENCE_STEP_EXP,
} from '../data/balance';
import {
  ETER_PHASE_DURATION_SEC,
  ETER_PHASES,
  getCosmicUpgradeDefinition,
  getEndlessChallengeDefinition,
  getPlanetDefinition,
  PLANETS,
  type CosmicUpgradeId,
  type EterPhase,
} from '../data/planets';
import { d, Decimal, maxDecimal, ONE, safeDecimal, ZERO } from './decimal';
import {
  calculateCosmicEssenceGain,
  calculatePollenGain,
  TOTAL_ROOT_NODES,
} from './formulas';
import { getGuardianPrestigeMultiplier } from './guardians';
import {
  getMutationPollenMultiplier,
  getStartingLumen,
  getStartingUnlockedRootCount,
} from './mutations';
import {
  DEFAULT_FIRST_EVENT_DELAY_MS,
  type ActionResult,
  type EndlessChallengeId,
  type GameState,
  type PlanetId,
  type RootNodeState,
} from './types';

export interface EterPhaseInfo {
  phase: EterPhase;
  remainingSec: number;
  index: 0 | 1 | 2;
}

export interface ActivePlanetModifiers {
  planetId: PlanetId;
  rootMult: number;
  trunkDiv: number;
  canopyMult: number;
  costRatioAdd: number;
  pollenMult: number;
  starDewMult: number;
  critChanceAdd: number;
  tapMult: number;
  eventSpawnSpeedMult: number;
  harmonicTolerance: number;
  harmonicMultOverride: number | null;
  globalMult: number;
  cooldownSpeedMult: number;
  eterPhase: EterPhaseInfo | null;
}

export interface PlanetAwakeningPreview {
  planetId: PlanetId;
  canAwaken: boolean;
  rootReady: boolean;
  canopyReady: boolean;
  lumenReady: boolean;
  starDewReady: boolean;
  requiredRoot: number;
  requiredCanopyTier: number;
  lumenCost: Decimal;
  starDewCost: Decimal;
  cosGain: Decimal;
  isFirstCompletion: boolean;
  grantsFragment: boolean;
  pendingPollenIncluded: Decimal;
}

export function getEterPhase(state: GameState): EterPhaseInfo {
  const t = Math.max(0, Number.isFinite(state.stats.totalPlayTimeSec) ? state.stats.totalPlayTimeSec : 0);
  const rawIdx = Math.floor(t / ETER_PHASE_DURATION_SEC) % ETER_PHASES.length;
  const index = (rawIdx < 0 ? rawIdx + ETER_PHASES.length : rawIdx) as 0 | 1 | 2;
  const elapsedInPhase = t - Math.floor(t / ETER_PHASE_DURATION_SEC) * ETER_PHASE_DURATION_SEC;
  return {
    phase: ETER_PHASES[index]!,
    remainingSec: Math.max(0, ETER_PHASE_DURATION_SEC - elapsedInPhase),
    index,
  };
}

export function getActivePlanetModifiers(state: GameState): ActivePlanetModifiers {
  const def = getPlanetDefinition(state.meta.activePlanetId);

  let rootMult = def.rootMult;
  let trunkDiv = def.trunkDiv;
  let canopyMult = def.canopyMult;
  let costRatioAdd = def.costRatioAdd;
  let pollenMult = def.pollenMult;
  let starDewMult = def.starDewMult;
  let critChanceAdd = def.critChanceAdd;
  let tapMult = def.tapMult;
  let eventSpawnSpeedMult = def.eventSpawnSpeedMult;
  let harmonicTolerance = def.harmonicTolerance;
  let harmonicMultOverride = def.harmonicMultOverride;
  let globalMult = 1;
  let cooldownSpeedMult = def.cooldownSpeedMult;
  let eterPhase: EterPhaseInfo | null = null;

  if (def.id === 'eter') {
    eterPhase = getEterPhase(state);
    if (eterPhase.phase === 'lunar') {
      // Lunar phase echoes Cristália: huge root extraction, denser trunk, extra Star Dew.
      rootMult *= 3;
      trunkDiv *= 2;
      starDewMult *= 1.5;
    } else if (eterPhase.phase === 'solar') {
      // Solar phase echoes Ignis-IV: supercharged canopy, stronger taps & stricter/stronger resonance.
      canopyMult *= 4;
      harmonicTolerance = Math.min(harmonicTolerance, 0.1);
      harmonicMultOverride = 3;
      tapMult *= 2;
    } else {
      // Ethereal phase echoes Vespera: 3x pollen, 2x guardian cooldown speed & faster events.
      pollenMult *= 3;
      cooldownSpeedMult *= 2;
      eventSpawnSpeedMult *= 1.5;
    }
  }

  if (state.meta.activeChallenge === 'strict_harmony') {
    harmonicTolerance = Math.min(harmonicTolerance, 0.08);
    harmonicMultOverride = Math.max(harmonicMultOverride ?? 0, 4);
  }

  if (state.meta.completedChallenges.includes('speedrun_planet')) {
    globalMult *= 1.5;
  }

  return {
    planetId: def.id,
    rootMult,
    trunkDiv,
    canopyMult,
    costRatioAdd,
    pollenMult,
    starDewMult,
    critChanceAdd,
    tapMult,
    eventSpawnSpeedMult,
    harmonicTolerance,
    harmonicMultOverride,
    globalMult,
    cooldownSpeedMult,
    eterPhase,
  };
}

export function isPlanetUnlocked(state: GameState, planetId: PlanetId): boolean {
  if (planetId === 'gaia') {
    return true;
  }
  if (state.meta.completedPlanets.includes(planetId)) {
    return true;
  }
  const target = getPlanetDefinition(planetId);
  const prev = PLANETS.find((p) => p.order === target.order - 1);
  return prev ? state.meta.completedPlanets.includes(prev.id) : false;
}

// ================= COSMIC UPGRADES =================

export function getCosmicUpgradeLevel(state: GameState, upgradeId: CosmicUpgradeId | string): number {
  const raw = state.meta.cosmicUpgrades[upgradeId];
  if (!raw || !Number.isFinite(raw) || raw <= 0) {
    return 0;
  }
  return Math.floor(raw);
}

export function getCosmicUpgradeCost(upgradeId: CosmicUpgradeId, currentLevel: number): Decimal {
  const def = getCosmicUpgradeDefinition(upgradeId);
  if (!def) {
    return d(Infinity);
  }
  const safeLvl = Math.max(0, Math.floor(currentLevel));
  if (safeLvl >= def.maxLevel) {
    return ZERO;
  }
  return safeDecimal(d(def.baseCost).mul(Decimal.pow(def.costRatio, safeLvl)).ceil());
}

export function canBuyCosmicUpgrade(state: GameState, upgradeId: CosmicUpgradeId): boolean {
  const def = getCosmicUpgradeDefinition(upgradeId);
  if (!def) {
    return false;
  }
  const lvl = getCosmicUpgradeLevel(state, upgradeId);
  if (lvl >= def.maxLevel) {
    return false;
  }
  return state.meta.cosmicEssence.gte(getCosmicUpgradeCost(upgradeId, lvl));
}

export function buyCosmicUpgrade(state: GameState, upgradeId: CosmicUpgradeId): ActionResult {
  const def = getCosmicUpgradeDefinition(upgradeId);
  if (!def) {
    return { ok: false, reason: 'INVALID_UPGRADE', state };
  }
  const lvl = getCosmicUpgradeLevel(state, upgradeId);
  if (lvl >= def.maxLevel) {
    return { ok: false, reason: 'MAX_LEVEL', state };
  }
  const cost = getCosmicUpgradeCost(upgradeId, lvl);
  if (state.meta.cosmicEssence.lt(cost)) {
    return { ok: false, reason: 'INSUFFICIENT_COS', state };
  }

  return {
    ok: true,
    costPaid: cost,
    purchasedCount: 1,
    state: {
      ...state,
      meta: {
        ...state.meta,
        cosmicEssence: maxDecimal(ZERO, safeDecimal(state.meta.cosmicEssence.sub(cost))),
        cosmicUpgrades: {
          ...state.meta.cosmicUpgrades,
          [upgradeId]: lvl + 1,
        },
      },
    },
  };
}

export function getCosmicRootMultiplier(state: GameState): Decimal {
  const lvl = getCosmicUpgradeLevel(state, 'cos_root_singularity');
  return lvl > 0 ? Decimal.pow(3, lvl) : ONE;
}

export function getCosmicConduitMultiplier(state: GameState): Decimal {
  const lvl = getCosmicUpgradeLevel(state, 'cos_xylem_superconduct');
  return lvl > 0 ? Decimal.pow(3, lvl) : ONE;
}

export function getCosmicPollenMultiplier(state: GameState): Decimal {
  const lvl = getCosmicUpgradeLevel(state, 'cos_pollen_nova');
  return lvl > 0 ? Decimal.pow(2.5, lvl) : ONE;
}

export function getCosmicEssenceMultiplier(state: GameState): Decimal {
  const lvl = getCosmicUpgradeLevel(state, 'cos_essence_resonance');
  return lvl > 0 ? d(1 + lvl * 0.6) : ONE;
}

export function getBridgeChargeSpeedMultiplier(state: GameState): number {
  const lvl = getCosmicUpgradeLevel(state, 'cos_bridge_catalyst');
  return 1 + lvl * 0.6;
}

export function getCosmicGlobalMultiplier(state: GameState): Decimal {
  const cos = maxDecimal(ZERO, safeDecimal(state.meta.cosmicEssence));
  if (cos.lte(0)) {
    return ONE;
  }
  // +25% per held COS up to 1,000 COS, then smooth continuous taper so holding COS
  // always feels rewarding without collapsing late-planet pacing.
  if (cos.lte(1_000)) {
    return ONE.add(cos.mul(0.25));
  }
  return safeDecimal(ONE.add(d(250).mul(cos.div(1_000).pow(0.62))));
}

// ================= PASSIVE STELLAR FLOW =================

export function getPlanetPassiveFlowContribution(state: GameState, planetId: PlanetId): Decimal {
  if (!state.meta.completedPlanets.includes(planetId)) {
    return ONE;
  }
  const def = getPlanetDefinition(planetId);
  const record = state.meta.planetRecords[planetId];
  const bestLog = record && record.bestLumenPerSec.gt(1) ? record.bestLumenPerSec.log10().toNumber() : 0;
  const safeBestLog = Number.isFinite(bestLog) ? Math.max(0, bestLog) : 0;
  const boostLvl = getCosmicUpgradeLevel(state, 'cos_stellar_flow');
  const flowBoost = 1 + boostLvl;
  return safeDecimal(d(def.passiveFlowBase).mul(1 + 0.15 * safeBestLog).mul(flowBoost));
}

export function getPassiveStellarFlowMultiplier(state: GameState): Decimal {
  if (state.meta.completedPlanets.length === 0) {
    return ONE;
  }
  let mult = ONE;
  for (const planetId of state.meta.completedPlanets) {
    mult = mult.mul(getPlanetPassiveFlowContribution(state, planetId));
  }
  return safeDecimal(mult);
}

// ================= TRANSCENDENCE / ENDLESS (NG+) =================

export function getTranscendenceMultiplier(state: GameState): Decimal {
  const cycle = Math.max(0, Math.floor(state.meta.transcendenceCycle));
  if (cycle <= 0) {
    return ONE;
  }
  return Decimal.pow(10, cycle * TRANSCENDENCE_MULT_EXP_PER_CYCLE);
}

export function getTranscendenceCost(cycle: number): Decimal {
  const safeCycle = Math.max(0, Math.floor(cycle));
  return safeDecimal(
    new Decimal(TRANSCENDENCE_BASE_LUMEN).mul(Decimal.pow(10, safeCycle * TRANSCENDENCE_STEP_EXP)),
  );
}

export function getTranscendenceCosBonus(cycle: number): Decimal {
  const safeCycle = Math.max(0, Math.floor(cycle));
  return safeDecimal(d(100).mul(Decimal.pow(5, Math.min(40, safeCycle))));
}

export function canTranscend(state: GameState): boolean {
  if (!state.meta.endlessModeUnlocked) {
    return false;
  }
  return state.run.lumenRunTotal.gte(getTranscendenceCost(state.meta.transcendenceCycle));
}

// ================= PLANETARY AWAKENING & STELLAR SEED =================

function buildFreshRunForMeta(state: GameState, nowMs: number): GameState['run'] {
  const startingRoots = getStartingUnlockedRootCount(state);
  const startingLumen = getStartingLumen(state);
  const roots: Record<number, RootNodeState> = {};
  for (let i = 1; i <= TOTAL_ROOT_NODES; i += 1) {
    const unlocked = i <= startingRoots;
    roots[i] = {
      id: i,
      unlocked,
      level: unlocked ? 1 : 0,
    };
  }
  return {
    lumen: startingLumen,
    lumenRunTotal: ZERO,
    rawSapBuffer: ZERO,
    canopySapBuffer: ZERO,
    starDew: ZERO,
    roots,
    trunkLevel: 1,
    canopyLevel: 1,
    canopyTier: 1,
    brokenSoilBarriers: [],
    brokenSkyBarriers: [],
    activeBuffs: [],
    harmonicResonanceStreakSec: 0,
    recentGuardianActivations: [],
    activeEvent: null,
    nextEventSpawnAt: nowMs + DEFAULT_FIRST_EVENT_DELAY_MS,
    autoBuyerAccumulatorSec: 0,
    runPlayTimeSec: 0,
    usedActiveGuardianInRun: false,
  };
}

function resetGuardianAssignmentsForFreshRun(state: GameState): GameState['meta']['assignedGuardians'] {
  const startingRoots = getStartingUnlockedRootCount(state);
  const maxStartingBiome = Math.floor((startingRoots - 1) / 5) + 1;
  const nextRoots: Record<number, string | null> = { ...state.meta.assignedGuardians.roots };
  for (let biomeId = maxStartingBiome + 1; biomeId <= 6; biomeId += 1) {
    nextRoots[biomeId] = null;
  }
  return {
    ...state.meta.assignedGuardians,
    roots: nextRoots,
  };
}

function resetGuardianCooldowns(
  guardians: GameState['meta']['guardians'],
): GameState['meta']['guardians'] {
  const out: GameState['meta']['guardians'] = {};
  for (const [id, gs] of Object.entries(guardians)) {
    out[id] = { ...gs, cooldownEndAt: 0 };
  }
  return out;
}

export function previewPlanetaryAwakening(state: GameState): PlanetAwakeningPreview {
  const def = getPlanetDefinition(state.meta.activePlanetId);
  const rootReady = Boolean(state.run.roots[def.requiredRoot]?.unlocked);
  const canopyReady = state.run.canopyTier >= def.requiredCanopyTier;
  const lumenCost = new Decimal(def.awakeningLumenCost);
  const starDewCost = d(def.awakeningStarDewCost);
  const lumenReady = state.run.lumen.gte(lumenCost);
  const starDewReady = state.run.starDew.gte(starDewCost);

  const isFirstCompletion = !state.meta.completedPlanets.includes(def.id);
  const record = state.meta.planetRecords[def.id];
  const mods = getActivePlanetModifiers(state);
  const totalPollenMult = safeDecimal(
    getMutationPollenMultiplier(state)
      .mul(getGuardianPrestigeMultiplier(state))
      .mul(getCosmicPollenMultiplier(state))
      .mul(mods.pollenMult),
  );
  const pendingPollen = calculatePollenGain(state.run.lumenRunTotal, totalPollenMult);
  const effectivePollen = maxDecimal(
    record.pollenEarned,
    safeDecimal(record.pollenEarned.add(pendingPollen)),
  );
  const cosMult = safeDecimal(
    getCosmicEssenceMultiplier(state).mul(getGuardianPrestigeMultiplier(state)),
  );
  const rawCos = calculateCosmicEssenceGain(effectivePollen, d(def.cosMultiplier), cosMult);
  const minFirstCos = safeDecimal(d(5 * def.cosMultiplier).mul(cosMult).ceil());
  const cosGain = isFirstCompletion ? maxDecimal(minFirstCos, rawCos) : maxDecimal(d(1), rawCos);

  return {
    planetId: def.id,
    canAwaken: rootReady && canopyReady && lumenReady && starDewReady,
    rootReady,
    canopyReady,
    lumenReady,
    starDewReady,
    requiredRoot: def.requiredRoot,
    requiredCanopyTier: def.requiredCanopyTier,
    lumenCost,
    starDewCost,
    cosGain,
    isFirstCompletion,
    grantsFragment: isFirstCompletion && state.meta.coreFragments < 5,
    pendingPollenIncluded: pendingPollen,
  };
}

export function launchStellarSeed(
  state: GameState,
  targetPlanetId: PlanetId,
  nowMs = state.lastTickAt,
): ActionResult {
  const preview = previewPlanetaryAwakening(state);
  if (!preview.canAwaken) {
    return { ok: false, reason: 'PLANET_NOT_READY', state };
  }

  const currentPlanet = state.meta.activePlanetId;
  const completedPlanets = Array.from(
    new Set([...state.meta.completedPlanets, currentPlanet]),
  );
  const nextFragments = Math.min(5, completedPlanets.length);

  // Check if target planet is now unlocked given the newly completed planet.
  const canVisitTarget =
    targetPlanetId === 'gaia' ||
    completedPlanets.includes(targetPlanetId) ||
    (() => {
      const targetDef = getPlanetDefinition(targetPlanetId);
      const prevDef = PLANETS.find((p) => p.order === targetDef.order - 1);
      return prevDef ? completedPlanets.includes(prevDef.id) : false;
    })();
  const resolvedTarget: PlanetId = canVisitTarget ? targetPlanetId : currentPlanet;

  const prevRec = state.meta.planetRecords[currentPlanet];
  const runTime = Math.max(1, state.run.runPlayTimeSec);
  const updatedRecord = {
    ...prevRec,
    completed: true,
    completions: prevRec.completions + 1,
    bestCompletionSec:
      prevRec.bestCompletionSec === null
        ? runTime
        : Math.min(prevRec.bestCompletionSec, runTime),
    pollenEarned: safeDecimal(prevRec.pollenEarned.add(preview.pendingPollenIncluded)),
  };

  let challengeCompleted: EndlessChallengeId | undefined;
  let completedChallenges = state.meta.completedChallenges;
  let activeChallenge = state.meta.activeChallenge;
  if (activeChallenge !== 'none') {
    const chDef = getEndlessChallengeDefinition(activeChallenge);
    const challengeWon =
      (activeChallenge === 'speedrun_planet' &&
        chDef?.maxDurationSec !== undefined &&
        state.run.runPlayTimeSec <= chDef.maxDurationSec) ||
      (activeChallenge === 'no_active_guardians' && !state.run.usedActiveGuardianInRun) ||
      activeChallenge === 'strict_harmony';
    if (challengeWon) {
      challengeCompleted = activeChallenge;
      completedChallenges = Array.from(new Set([...completedChallenges, activeChallenge]));
    }
    activeChallenge = 'none';
  }

  const everSoil = Array.from(
    new Set([...state.meta.everBrokenSoilBarriers, ...state.run.brokenSoilBarriers]),
  ).sort((a, b) => a - b);
  const everSky = Array.from(
    new Set([...state.meta.everBrokenSkyBarriers, ...state.run.brokenSkyBarriers]),
  ).sort((a, b) => a - b);

  const nextState: GameState = {
    ...state,
    lastTickAt: nowMs,
    stats: {
      ...state.stats,
      totalStellarSeeds: state.stats.totalStellarSeeds + 1,
    },
    meta: {
      ...state.meta,
      activePlanetId: resolvedTarget,
      completedPlanets,
      coreFragments: nextFragments,
      cosmicEssence: safeDecimal(state.meta.cosmicEssence.add(preview.cosGain)),
      pollen: safeDecimal(state.meta.pollen.add(preview.pendingPollenIncluded)),
      pollenLifetime: safeDecimal(state.meta.pollenLifetime.add(preview.pendingPollenIncluded)),
      planetRecords: {
        ...state.meta.planetRecords,
        [currentPlanet]: updatedRecord,
      },
      guardians: resetGuardianCooldowns(state.meta.guardians),
      assignedGuardians: resetGuardianAssignmentsForFreshRun(state),
      everBrokenSoilBarriers: everSoil,
      everBrokenSkyBarriers: everSky,
      activeChallenge,
      completedChallenges,
    },
    run: buildFreshRunForMeta(state, nowMs),
  };

  return {
    ok: true,
    cosmicEssenceGained: preview.cosGain,
    fragmentAwarded: preview.grantsFragment,
    planetCompleted: currentPlanet,
    challengeCompleted,
    state: nextState,
  };
}

export function travelToPlanet(
  state: GameState,
  targetPlanetId: PlanetId,
  nowMs = state.lastTickAt,
): ActionResult {
  if (targetPlanetId === state.meta.activePlanetId) {
    return { ok: false, reason: 'ALREADY_ON_PLANET', state };
  }
  if (!isPlanetUnlocked(state, targetPlanetId)) {
    return { ok: false, reason: 'PLANET_LOCKED', state };
  }

  const everSoil = Array.from(
    new Set([...state.meta.everBrokenSoilBarriers, ...state.run.brokenSoilBarriers]),
  ).sort((a, b) => a - b);
  const everSky = Array.from(
    new Set([...state.meta.everBrokenSkyBarriers, ...state.run.brokenSkyBarriers]),
  ).sort((a, b) => a - b);

  return {
    ok: true,
    state: {
      ...state,
      lastTickAt: nowMs,
      meta: {
        ...state.meta,
        activePlanetId: targetPlanetId,
        guardians: resetGuardianCooldowns(state.meta.guardians),
        assignedGuardians: resetGuardianAssignmentsForFreshRun(state),
        everBrokenSoilBarriers: everSoil,
        everBrokenSkyBarriers: everSky,
        activeChallenge: 'none',
      },
      run: buildFreshRunForMeta(state, nowMs),
    },
  };
}

// ================= STELLAR BRIDGE & TRUE ENDING =================

export function getStellarBridgeChargeRatePerSec(state: GameState): number {
  if (state.meta.coreFragments < 5 || state.meta.stellarBridgeCharge >= 100) {
    return 0;
  }
  const baseRate = 100 / STELLAR_BRIDGE_BASE_CHARGE_SEC;
  const speedMult = getBridgeChargeSpeedMultiplier(state);
  const planetMult = 1 + state.meta.completedPlanets.length * 0.2;
  return baseRate * speedMult * planetMult;
}

export function pulseStellarBridge(state: GameState): ActionResult {
  if (state.meta.coreFragments < 5) {
    return { ok: false, reason: 'FRAGMENTS_REQUIRED', state };
  }
  if (state.meta.stellarBridgeCharge >= 100) {
    return { ok: false, reason: 'ALREADY_CHARGED', state };
  }
  const nextCharge = Math.min(100, state.meta.stellarBridgeCharge + STELLAR_BRIDGE_PULSE_PERCENT);
  return {
    ok: true,
    state: {
      ...state,
      meta: {
        ...state.meta,
        stellarBridgeCharge: nextCharge,
      },
    },
  };
}

export function canTriggerTrueEnding(state: GameState): boolean {
  return state.meta.coreFragments >= 5 && state.meta.stellarBridgeCharge >= 100;
}

export function completeTrueEnding(state: GameState, nowMs = state.lastTickAt): ActionResult {
  if (!canTriggerTrueEnding(state) && !state.meta.endlessModeUnlocked) {
    return { ok: false, reason: 'ENDING_NOT_READY', state };
  }
  return {
    ok: true,
    state: {
      ...state,
      lastTickAt: nowMs,
      stats: {
        ...state.stats,
        completedAt: state.stats.completedAt ?? nowMs,
      },
      meta: {
        ...state.meta,
        stellarBridgeCharge: 100,
        endlessModeUnlocked: true,
      },
    },
  };
}

// ================= TRANSCENDENCE (NG+) & CHALLENGES =================

export function transcend(state: GameState, nowMs = state.lastTickAt): ActionResult {
  if (!canTranscend(state)) {
    return { ok: false, reason: 'CANNOT_TRANSCEND', state };
  }

  const nextCycle = state.meta.transcendenceCycle + 1;
  const cosBonus = getTranscendenceCosBonus(state.meta.transcendenceCycle);

  return {
    ok: true,
    cosmicEssenceGained: cosBonus,
    transcendenceCycle: nextCycle,
    state: {
      ...state,
      lastTickAt: nowMs,
      meta: {
        ...state.meta,
        transcendenceCycle: nextCycle,
        cosmicEssence: safeDecimal(state.meta.cosmicEssence.add(cosBonus)),
        guardians: resetGuardianCooldowns(state.meta.guardians),
        assignedGuardians: resetGuardianAssignmentsForFreshRun(state),
      },
      run: buildFreshRunForMeta(state, nowMs),
    },
  };
}

export function startEndlessChallenge(
  state: GameState,
  challengeId: Exclude<EndlessChallengeId, 'none'>,
  nowMs = state.lastTickAt,
): ActionResult {
  if (!state.meta.endlessModeUnlocked) {
    return { ok: false, reason: 'ENDLESS_LOCKED', state };
  }
  return {
    ok: true,
    state: {
      ...state,
      lastTickAt: nowMs,
      meta: {
        ...state.meta,
        activePlanetId: 'gaia',
        activeChallenge: challengeId,
        guardians: resetGuardianCooldowns(state.meta.guardians),
        assignedGuardians: resetGuardianAssignmentsForFreshRun(state),
      },
      run: buildFreshRunForMeta(state, nowMs),
    },
  };
}

export function abandonEndlessChallenge(
  state: GameState,
  nowMs = state.lastTickAt,
): ActionResult {
  if (state.meta.activeChallenge === 'none') {
    return { ok: false, reason: 'NO_ACTIVE_CHALLENGE', state };
  }
  return {
    ok: true,
    state: {
      ...state,
      lastTickAt: nowMs,
      meta: {
        ...state.meta,
        activeChallenge: 'none',
      },
    },
  };
}

export function setAutoPollinateConfig(
  state: GameState,
  enabled: boolean,
  multiplier?: number,
): GameState {
  if (!state.meta.completedPlanets.includes('vespera')) {
    return state;
  }
  const safeMult =
    multiplier !== undefined && Number.isFinite(multiplier)
      ? Math.max(1, Math.min(100, multiplier))
      : state.meta.autoPollinateMultiplier;
  if (
    state.meta.autoPollinateEnabled === enabled &&
    state.meta.autoPollinateMultiplier === safeMult
  ) {
    return state;
  }
  return {
    ...state,
    meta: {
      ...state.meta,
      autoPollinateEnabled: enabled,
      autoPollinateMultiplier: safeMult,
    },
  };
}

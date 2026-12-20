import { getGuardianDefinition, GUARDIANS, type GuardianId } from '../data/guardians';
import { d, Decimal, maxDecimal, minDecimal, ONE, safeDecimal, ZERO } from './decimal';
import { getMutationCooldownSpeedAdd, getMutationCritChanceAdd } from './mutations';
import { calculateOfflineProgress } from './offline';
import { getActivePlanetModifiers } from './planets';
import {
  type ActionResult,
  type ActiveBuff,
  type GameState,
  type GuardianActivationRecord,
  type Sector,
  type SymphonyStatus,
} from './types';

export const SYMPHONY_WINDOW_MS = 10_000;
export const SYMPHONY_DUO_MULTIPLIER = 1.5;
export const SYMPHONY_TRIAD_MULTIPLIER = 2.5;
export const SYMPHONY_DEFAULT_DURATION_MS = 30_000;
export const CORUJA_INSTANT_OFFLINE_SEC = 15 * 60; // 15 minutes
export const GUARDIAN_LEVEL_BONUS_STEP = 0.15;

export interface AssignedGuardianEntry {
  guardianId: string;
  sector: Sector;
  slotKey: number;
  level: number;
}

function getLevelScale(level: number): number {
  const safeLevel = Math.max(1, Math.floor(level));
  return 1 + (safeLevel - 1) * GUARDIAN_LEVEL_BONUS_STEP;
}

export function getMaxTrunkSlots(state: GameState): number {
  const mut = state.meta.mutations['trunk_slot_2'] ?? 0;
  return mut > 0 ? 2 : 1;
}

export function getMaxCanopySlots(state: GameState): number {
  const mut2 = state.meta.mutations['canopy_slot_2'] ?? 0;
  const mut3 = state.meta.mutations['canopy_slot_3'] ?? 0;
  if (mut3 > 0) return 3;
  if (mut2 > 0) return 2;
  return 1;
}

export function isBiomeUnlockedForSlot(state: GameState, biomeId: number): boolean {
  if (biomeId < 1 || biomeId > 6) {
    return false;
  }
  const firstRootId = (biomeId - 1) * 5 + 1;
  return Boolean(state.run.roots[firstRootId]?.unlocked);
}

export function getAssignedGuardianEntries(state: GameState): AssignedGuardianEntry[] {
  const entries: AssignedGuardianEntry[] = [];

  for (let biomeId = 1; biomeId <= 6; biomeId += 1) {
    const id = state.meta.assignedGuardians.roots[biomeId];
    if (id && state.meta.guardians[id]?.unlocked) {
      entries.push({
        guardianId: id,
        sector: 'roots',
        slotKey: biomeId,
        level: Math.max(1, state.meta.guardians[id]!.level),
      });
    }
  }

  state.meta.assignedGuardians.trunk.forEach((id, idx) => {
    if (id && state.meta.guardians[id]?.unlocked) {
      entries.push({
        guardianId: id,
        sector: 'trunk',
        slotKey: idx,
        level: Math.max(1, state.meta.guardians[id]!.level),
      });
    }
  });

  state.meta.assignedGuardians.canopy.forEach((id, idx) => {
    if (id && state.meta.guardians[id]?.unlocked) {
      entries.push({
        guardianId: id,
        sector: 'canopy',
        slotKey: idx,
        level: Math.max(1, state.meta.guardians[id]!.level),
      });
    }
  });

  return entries;
}

export function getAssignedGuardianEntry(
  state: GameState,
  guardianId: string,
): AssignedGuardianEntry | undefined {
  return getAssignedGuardianEntries(state).find((entry) => entry.guardianId === guardianId);
}

export function getAssignedGuardianSector(
  state: GameState,
  guardianId: string,
): Sector | null {
  return getAssignedGuardianEntry(state, guardianId)?.sector ?? null;
}

export function isGuardianAssigned(state: GameState, guardianId: string): boolean {
  return Boolean(getAssignedGuardianEntry(state, guardianId));
}

export function getGuardianUpgradeCost(guardianId: string, level: number): Decimal {
  const def = getGuardianDefinition(guardianId);
  if (!def) {
    return d(Infinity);
  }
  const safeLevel = Math.max(1, Math.floor(level));
  return d(def.upgradeCostBase).mul(Decimal.pow(def.upgradeCostRatio, safeLevel - 1));
}

function getPassiveChallengeMult(state: GameState): number {
  return state.meta.completedChallenges.includes('no_active_guardians') ? 2 : 1;
}

export function getGuardianRootMultiplier(state: GameState, biomeId: number): Decimal {
  const passiveBonus = getPassiveChallengeMult(state);
  let mult = ONE;
  const assignedInBiome = state.meta.assignedGuardians.roots[biomeId];
  if (assignedInBiome === 'micelio_batedor') {
    const lvl = state.meta.guardians[assignedInBiome]?.level ?? 1;
    mult = mult.mul(1 + 0.15 * getLevelScale(lvl) * passiveBonus);
  }
  // Micélio Batedor passive also provides a global root boost if assigned anywhere in roots.
  const entries = getAssignedGuardianEntries(state);
  for (const entry of entries) {
    if (entry.guardianId === 'micelio_batedor' && entry.slotKey !== biomeId) {
      mult = mult.mul(1 + 0.15 * getLevelScale(entry.level) * passiveBonus);
    }
    if (entry.guardianId === 'verme_magma' && biomeId >= 4 && biomeId <= 6) {
      mult = mult.mul(1 + 0.4 * getLevelScale(entry.level) * passiveBonus);
    }
  }
  return mult;
}

export function getGuardianTrunkMultiplier(state: GameState): Decimal {
  const passiveBonus = getPassiveChallengeMult(state);
  let mult = ONE;
  for (const entry of getAssignedGuardianEntries(state)) {
    if (entry.guardianId === 'nautilus_osmotico') {
      mult = mult.mul(1 + 0.2 * getLevelScale(entry.level) * passiveBonus);
    }
  }
  return mult;
}

export function getGuardianCanopyLumenMultiplier(state: GameState): Decimal {
  const passiveBonus = getPassiveChallengeMult(state);
  let mult = ONE;
  for (const entry of getAssignedGuardianEntries(state)) {
    if (entry.guardianId === 'mariposa_lumen') {
      mult = mult.mul(1 + 0.15 * getLevelScale(entry.level) * passiveBonus);
    }
  }
  return mult;
}

export function getGuardianStarDewMultiplier(state: GameState): Decimal {
  const passiveBonus = getPassiveChallengeMult(state);
  let mult = ONE;
  for (const entry of getAssignedGuardianEntries(state)) {
    if (entry.guardianId === 'beija_estrela') {
      mult = mult.mul(1 + 0.3 * getLevelScale(entry.level) * passiveBonus);
    }
  }
  return mult;
}

export function getGuardianHarmonicBonusAdd(state: GameState): number {
  const passiveBonus = getPassiveChallengeMult(state);
  let bonus = 0;
  for (const entry of getAssignedGuardianEntries(state)) {
    if (entry.guardianId === 'valvula_abissal') {
      bonus += 0.25 * getLevelScale(entry.level) * passiveBonus;
    }
  }
  return bonus;
}

export function getGuardianCritMultiplier(
  state: GameState,
  includeActiveBuffs: boolean,
): Decimal {
  let critChance =
    getMutationCritChanceAdd(state) + getActivePlanetModifiers(state).critChanceAdd;
  for (const entry of getAssignedGuardianEntries(state)) {
    if (entry.guardianId === 'sapo_prisma') {
      critChance = Math.min(1, critChance + 0.1 * getLevelScale(entry.level));
    }
  }
  critChance = Math.min(1, critChance);
  if (includeActiveBuffs) {
    const hasOverride = state.run.activeBuffs.some(
      (b) => b.target === 'crit_override' && b.multiplier >= 1,
    );
    if (hasOverride) {
      critChance = 1;
    }
  }
  if (critChance <= 0) {
    return ONE;
  }
  const critFactor = state.meta.completedPlanets.includes('cristalia') ? 5 : 3;
  return d(1 + critChance * (critFactor - 1));
}

export function getGuardianOfflineEfficiencyBonus(state: GameState): number {
  let bonus = 0;
  for (const entry of getAssignedGuardianEntries(state)) {
    if (entry.guardianId === 'coruja_eclipse') {
      bonus += 0.25 * getLevelScale(entry.level);
    }
  }
  return bonus;
}

export function getGuardianCostDiscount(
  state: GameState,
  sector: Sector,
  includeActiveBuffs = true,
): number {
  let discount = 0;
  for (const entry of getAssignedGuardianEntries(state)) {
    if (entry.guardianId === 'tatu_cristal' && sector === 'roots') {
      discount += 0.15;
    }
    if (entry.guardianId === 'golem_raiz' && entry.sector === sector) {
      discount += 0.2;
    }
  }
  if (includeActiveBuffs) {
    const target =
      sector === 'roots'
        ? 'root_cost_discount'
        : sector === 'trunk'
          ? 'trunk_cost_discount'
          : 'canopy_cost_discount';
    for (const buff of state.run.activeBuffs) {
      if (buff.target === target && buff.multiplier > 0 && buff.multiplier < 1) {
        discount += buff.multiplier;
      }
    }
  }
  return Math.max(0, Math.min(0.5, discount));
}

export function getGuardianCooldownSpeedMultiplier(state: GameState): number {
  let speed = 1 + getMutationCooldownSpeedAdd(state);
  for (const entry of getAssignedGuardianEntries(state)) {
    if (entry.guardianId === 'medusa_eter') {
      speed += 0.15 * getLevelScale(entry.level);
    }
  }
  if (state.meta.completedPlanets.includes('vespera')) {
    speed *= 2;
  }
  speed *= getActivePlanetModifiers(state).cooldownSpeedMult;
  return speed;
}

export function getGuardianPrestigeMultiplier(state: GameState): Decimal {
  let mult = ONE;
  for (const entry of getAssignedGuardianEntries(state)) {
    if (entry.guardianId === 'fenix_semente') {
      mult = mult.mul(1 + 0.2 * getLevelScale(entry.level));
    }
  }
  return mult;
}

export function getSoilBarrierDiscount(state: GameState): number {
  const hasBuff = state.run.activeBuffs.some(
    (b) => b.target === 'barrier_discount' && b.multiplier > 0 && b.multiplier < 1,
  );
  return hasBuff ? 0.25 : 0;
}

export function getSymphonyStatus(state: GameState, nowMs: number): SymphonyStatus {
  const recent = state.run.recentGuardianActivations.filter(
    (rec) => nowMs - rec.activatedAt <= SYMPHONY_WINDOW_MS && rec.activatedAt <= nowMs,
  );
  const sectorSet = new Set<Sector>();
  let earliestInWindow = Infinity;
  for (const rec of recent) {
    sectorSet.add(rec.sector);
    if (rec.activatedAt < earliestInWindow) {
      earliestInWindow = rec.activatedAt;
    }
  }

  const symphonyBuff = state.run.activeBuffs.find(
    (b) => b.target === 'symphony' && b.endsAt > nowMs,
  );
  let tier: 0 | 2 | 3 = 0;
  let multiplier = 1;
  let endsAt = 0;

  if (symphonyBuff) {
    multiplier = symphonyBuff.multiplier;
    endsAt = symphonyBuff.endsAt;
    tier = multiplier >= SYMPHONY_TRIAD_MULTIPLIER - 0.01 ? 3 : 2;
  }

  const windowRemainingMs =
    recent.length > 0 && Number.isFinite(earliestInWindow)
      ? Math.max(0, SYMPHONY_WINDOW_MS - (nowMs - earliestInWindow))
      : 0;

  return {
    tier,
    multiplier,
    endsAt,
    sectorsInWindow: Array.from(sectorSet),
    windowRemainingMs,
  };
}

export function unlockGuardian(state: GameState, guardianId: GuardianId): ActionResult {
  const def = getGuardianDefinition(guardianId);
  if (!def) {
    return { ok: false, reason: 'INVALID_GUARDIAN', state };
  }
  if (state.meta.guardians[guardianId]?.unlocked) {
    return { ok: false, reason: 'ALREADY_UNLOCKED', state };
  }
  if (
    def.requiresCompletedPlanets &&
    state.meta.completedPlanets.length < def.requiresCompletedPlanets
  ) {
    return { ok: false, reason: 'PLANETS_REQUIRED', state };
  }

  const cost = d(def.unlockCostLumen);
  if (state.run.lumen.lt(cost)) {
    return { ok: false, reason: 'INSUFFICIENT_LUMEN', state };
  }

  let nextState: GameState = {
    ...state,
    run: {
      ...state.run,
      lumen: maxDecimal(ZERO, safeDecimal(state.run.lumen.sub(cost))),
    },
    meta: {
      ...state.meta,
      guardians: {
        ...state.meta.guardians,
        [guardianId]: {
          unlocked: true,
          level: 1,
          cooldownEndAt: 0,
        },
      },
    },
  };

  // Auto-assign to first available matching slot for smooth immediate automation.
  const autoSlot = findFirstEmptySlot(nextState, def.sector);
  if (autoSlot) {
    const assigned = assignGuardian(nextState, guardianId, autoSlot.sector, autoSlot.slotKey);
    if (assigned.ok) {
      nextState = assigned.state;
    }
  }

  return {
    ok: true,
    costPaid: cost,
    purchasedCount: 1,
    state: nextState,
  };
}

function findFirstEmptySlot(
  state: GameState,
  guardianSector: string,
): { sector: Sector; slotKey: number } | null {
  const checkRoots = guardianSector === 'roots' || guardianSector === 'flexible' || guardianSector === 'global';
  const checkTrunk = guardianSector === 'trunk' || guardianSector === 'flexible' || guardianSector === 'global';
  const checkCanopy = guardianSector === 'canopy' || guardianSector === 'flexible' || guardianSector === 'global';

  if (checkRoots) {
    for (let biomeId = 1; biomeId <= 6; biomeId += 1) {
      if (isBiomeUnlockedForSlot(state, biomeId) && !state.meta.assignedGuardians.roots[biomeId]) {
        return { sector: 'roots', slotKey: biomeId };
      }
    }
  }
  if (checkTrunk) {
    const maxTrunk = getMaxTrunkSlots(state);
    for (let i = 0; i < maxTrunk; i += 1) {
      if (!state.meta.assignedGuardians.trunk[i]) {
        return { sector: 'trunk', slotKey: i };
      }
    }
  }
  if (checkCanopy) {
    const maxCanopy = getMaxCanopySlots(state);
    for (let i = 0; i < maxCanopy; i += 1) {
      if (!state.meta.assignedGuardians.canopy[i]) {
        return { sector: 'canopy', slotKey: i };
      }
    }
  }
  return null;
}

export function upgradeGuardian(state: GameState, guardianId: GuardianId): ActionResult {
  const gState = state.meta.guardians[guardianId];
  if (!gState?.unlocked) {
    return { ok: false, reason: 'GUARDIAN_LOCKED', state };
  }

  const cost = getGuardianUpgradeCost(guardianId, gState.level);
  if (state.run.lumen.lt(cost)) {
    return { ok: false, reason: 'INSUFFICIENT_LUMEN', state };
  }

  return {
    ok: true,
    costPaid: cost,
    purchasedCount: 1,
    state: {
      ...state,
      run: {
        ...state.run,
        lumen: maxDecimal(ZERO, safeDecimal(state.run.lumen.sub(cost))),
      },
      meta: {
        ...state.meta,
        guardians: {
          ...state.meta.guardians,
          [guardianId]: {
            ...gState,
            level: gState.level + 1,
          },
        },
      },
    },
  };
}

function stripGuardianFromSlots(
  assigned: GameState['meta']['assignedGuardians'],
  guardianId: string,
): GameState['meta']['assignedGuardians'] {
  const roots: Record<number, string | null> = { ...assigned.roots };
  for (let b = 1; b <= 6; b += 1) {
    if (roots[b] === guardianId) {
      roots[b] = null;
    }
  }
  const trunk = assigned.trunk.map((id) => (id === guardianId ? null : id));
  const canopy = assigned.canopy.map((id) => (id === guardianId ? null : id));
  return { roots, trunk, canopy };
}

export function unassignGuardian(state: GameState, guardianId: string): ActionResult {
  if (!isGuardianAssigned(state, guardianId)) {
    return { ok: false, reason: 'NOT_ASSIGNED', state };
  }
  return {
    ok: true,
    state: {
      ...state,
      meta: {
        ...state.meta,
        assignedGuardians: stripGuardianFromSlots(state.meta.assignedGuardians, guardianId),
      },
    },
  };
}

export function assignGuardian(
  state: GameState,
  guardianId: string,
  sector: Sector,
  slotKey: number,
): ActionResult {
  const def = getGuardianDefinition(guardianId);
  if (!def) {
    return { ok: false, reason: 'INVALID_GUARDIAN', state };
  }
  if (!state.meta.guardians[guardianId]?.unlocked) {
    return { ok: false, reason: 'GUARDIAN_LOCKED', state };
  }
  if (def.sector !== 'flexible' && def.sector !== 'global' && def.sector !== sector) {
    return { ok: false, reason: 'SECTOR_MISMATCH', state };
  }

  if (sector === 'roots') {
    if (!Number.isInteger(slotKey) || slotKey < 1 || slotKey > 6 || !isBiomeUnlockedForSlot(state, slotKey)) {
      return { ok: false, reason: 'SLOT_LOCKED', state };
    }
  } else if (sector === 'trunk') {
    if (!Number.isInteger(slotKey) || slotKey < 0 || slotKey >= getMaxTrunkSlots(state)) {
      return { ok: false, reason: 'SLOT_LOCKED', state };
    }
  } else if (sector === 'canopy') {
    if (!Number.isInteger(slotKey) || slotKey < 0 || slotKey >= getMaxCanopySlots(state)) {
      return { ok: false, reason: 'SLOT_LOCKED', state };
    }
  }

  const cleared = stripGuardianFromSlots(state.meta.assignedGuardians, guardianId);
  if (sector === 'roots') {
    cleared.roots[slotKey] = guardianId;
  } else if (sector === 'trunk') {
    while (cleared.trunk.length <= slotKey) {
      cleared.trunk.push(null);
    }
    cleared.trunk[slotKey] = guardianId;
  } else {
    while (cleared.canopy.length <= slotKey) {
      cleared.canopy.push(null);
    }
    cleared.canopy[slotKey] = guardianId;
  }

  return {
    ok: true,
    state: {
      ...state,
      meta: {
        ...state.meta,
        assignedGuardians: cleared,
      },
    },
  };
}

function upsertBuff(buffs: ActiveBuff[], next: ActiveBuff): ActiveBuff[] {
  const filtered = buffs.filter((b) => b.id !== next.id);
  return [...filtered, next];
}

function buildActiveBuffsForGuardian(
  _state: GameState,
  guardianId: GuardianId,
  assignedSector: Sector,
  level: number,
  nowMs: number,
  powerScale = 1,
): ActiveBuff[] {
  const def = getGuardianDefinition(guardianId);
  if (!def || def.activeDurationSec <= 0) {
    return [];
  }
  const endsAt = nowMs + def.activeDurationSec * 1000;
  const lvlMult = getLevelScale(level);
  const scaleMult = (base: number) =>
    powerScale === 1 ? 1 + (base - 1) * lvlMult : 1 + (base - 1) * lvlMult * powerScale;
  const suffix = powerScale === 1 ? '' : '_echo';

  switch (guardianId) {
    case 'micelio_batedor':
      return [
        {
          id: `guardian_micelio${suffix}`,
          source: guardianId,
          target: 'roots',
          multiplier: scaleMult(4),
          endsAt,
        },
      ];
    case 'tatu_cristal':
      return [
        {
          id: `guardian_tatu${suffix}`,
          source: guardianId,
          target: 'barrier_discount',
          multiplier: 0.25,
          endsAt,
        },
      ];
    case 'verme_magma':
      return [
        {
          id: `guardian_verme${suffix}`,
          source: guardianId,
          target: 'roots',
          multiplier: scaleMult(8),
          endsAt,
        },
      ];
    case 'nautilus_osmotico':
      return [
        {
          id: `guardian_nautilus${suffix}`,
          source: guardianId,
          target: 'trunk',
          multiplier: scaleMult(5),
          endsAt,
        },
      ];
    case 'valvula_abissal':
      return [
        {
          id: `guardian_valvula${suffix}`,
          source: guardianId,
          target: 'trunk_vortex',
          multiplier: 1.5,
          endsAt,
        },
      ];
    case 'sapo_prisma':
      return [
        {
          id: `guardian_sapo${suffix}`,
          source: guardianId,
          target: 'crit_override',
          multiplier: 1,
          endsAt,
        },
      ];
    case 'mariposa_lumen':
      return [
        {
          id: `guardian_mariposa_rate${suffix}`,
          source: guardianId,
          target: 'canopy',
          multiplier: scaleMult(4),
          endsAt,
        },
        {
          id: `guardian_mariposa_val${suffix}`,
          source: guardianId,
          target: 'lumen',
          multiplier: scaleMult(4),
          endsAt,
        },
      ];
    case 'beija_estrela':
      return [
        {
          id: `guardian_beija${suffix}`,
          source: guardianId,
          target: 'lumen',
          multiplier: scaleMult(6),
          endsAt,
        },
      ];
    case 'golem_raiz': {
      const discountTarget =
        assignedSector === 'roots'
          ? 'root_cost_discount'
          : assignedSector === 'trunk'
            ? 'trunk_cost_discount'
            : 'canopy_cost_discount';
      return [
        {
          id: `guardian_golem_eff${suffix}`,
          source: guardianId,
          target: assignedSector,
          multiplier: scaleMult(3),
          endsAt,
        },
        {
          id: `guardian_golem_disc${suffix}`,
          source: guardianId,
          target: discountTarget,
          multiplier: Math.min(0.25, 0.15 * powerScale),
          endsAt,
        },
      ];
    }
    case 'fenix_semente':
      return [
        {
          id: `guardian_fenix${suffix}`,
          source: guardianId,
          target: 'global',
          multiplier: scaleMult(10),
          endsAt,
        },
      ];
    default:
      return [];
  }
}

export function activateGuardian(
  state: GameState,
  guardianId: GuardianId,
  nowMs: number,
): ActionResult {
  if (state.meta.activeChallenge === 'no_active_guardians') {
    return { ok: false, reason: 'CHALLENGE_FORBIDS_ACTIVES', state };
  }
  const def = getGuardianDefinition(guardianId);
  if (!def) {
    return { ok: false, reason: 'INVALID_GUARDIAN', state };
  }
  const gState = state.meta.guardians[guardianId];
  if (!gState?.unlocked) {
    return { ok: false, reason: 'GUARDIAN_LOCKED', state };
  }
  const assignment = getAssignedGuardianEntry(state, guardianId);
  if (!assignment) {
    return { ok: false, reason: 'NOT_ASSIGNED', state };
  }
  if (gState.cooldownEndAt > nowMs) {
    return { ok: false, reason: 'ON_COOLDOWN', state };
  }

  let nextState: GameState = state;
  let buffs = state.run.activeBuffs.filter((b) => b.endsAt > nowMs);
  let starDewGained = ZERO;
  let lumenProduced = ZERO;

  // Apply Guardian's primary buffs
  const newBuffs = buildActiveBuffsForGuardian(
    nextState,
    guardianId,
    assignment.sector,
    gState.level,
    nowMs,
    1,
  );
  for (const buff of newBuffs) {
    buffs = upsertBuff(buffs, buff);
  }

  // Special instant effects
  if (guardianId === 'beija_estrela') {
    const convertedSap = safeDecimal(nextState.run.canopySapBuffer.mul(0.1));
    if (convertedSap.gt(0)) {
      const rawDew = maxDecimal(ONE, safeDecimal(convertedSap.log10().add(1)));
      starDewGained = rawDew;
      nextState = {
        ...nextState,
        run: {
          ...nextState.run,
          canopySapBuffer: maxDecimal(ZERO, safeDecimal(nextState.run.canopySapBuffer.sub(convertedSap))),
          starDew: safeDecimal(nextState.run.starDew.add(starDewGained)),
        },
      };
    }
  } else if (guardianId === 'coruja_eclipse') {
    const offline = calculateOfflineProgress(
      nextState,
      CORUJA_INSTANT_OFFLINE_SEC,
      nowMs,
      CORUJA_INSTANT_OFFLINE_SEC,
    );
    nextState = offline.state;
    lumenProduced = offline.report.lumenGained;
    starDewGained = offline.report.starDewGained;
  } else if (guardianId === 'medusa_eter') {
    const others = getAssignedGuardianEntries(nextState).filter(
      (entry) => entry.guardianId !== 'medusa_eter',
    );
    for (const other of others) {
      const echoBuffs = buildActiveBuffsForGuardian(
        nextState,
        other.guardianId as GuardianId,
        other.sector,
        other.level,
        nowMs,
        0.3,
      );
      for (const eb of echoBuffs) {
        buffs = upsertBuff(buffs, eb);
      }
    }
  }

  // Record activation for Sinfonia Bioluminescente (10s interval across distinct sectors)
  const prunedActivations: GuardianActivationRecord[] = [
    ...nextState.run.recentGuardianActivations.filter(
      (rec) => nowMs - rec.activatedAt <= SYMPHONY_WINDOW_MS && rec.activatedAt <= nowMs,
    ),
    {
      guardianId,
      sector: assignment.sector,
      activatedAt: nowMs,
    },
  ];

  const distinctSectors = new Set(prunedActivations.map((r) => r.sector));
  const prevSymphony = buffs.find((b) => b.id === 'symphony_combo' && b.endsAt > nowMs);
  const prevTier: 0 | 2 | 3 = prevSymphony
    ? prevSymphony.multiplier >= SYMPHONY_TRIAD_MULTIPLIER - 0.01
      ? 3
      : 2
    : 0;

  let symphonyTier: 0 | 2 | 3 = prevTier;
  let symphoniesDelta = 0;

  if (distinctSectors.size >= 3) {
    symphonyTier = 3;
    const durationMs = Math.max(
      SYMPHONY_DEFAULT_DURATION_MS,
      def.activeDurationSec * 1000,
    );
    buffs = upsertBuff(buffs, {
      id: 'symphony_combo',
      source: 'symphony',
      target: 'symphony',
      multiplier: SYMPHONY_TRIAD_MULTIPLIER,
      endsAt: nowMs + durationMs,
    });
    if (prevTier < 3) {
      symphoniesDelta = 1;
    }
  } else if (distinctSectors.size === 2) {
    if (prevTier < 3) {
      symphonyTier = 2;
      const durationMs = Math.max(
        SYMPHONY_DEFAULT_DURATION_MS,
        def.activeDurationSec * 1000,
      );
      buffs = upsertBuff(buffs, {
        id: 'symphony_combo',
        source: 'symphony',
        target: 'symphony',
        multiplier: SYMPHONY_DUO_MULTIPLIER,
        endsAt: nowMs + durationMs,
      });
      if (prevTier < 2) {
        symphoniesDelta = 1;
      }
    }
  }

  const cdSpeed = getGuardianCooldownSpeedMultiplier(nextState);
  const effectiveCooldownMs = Math.round((def.cooldownSec * 1000) / cdSpeed);

  const prevCount = nextState.stats.guardianActivations[guardianId] ?? 0;
  const finalState: GameState = {
    ...nextState,
    stats: {
      ...nextState.stats,
      symphoniesTriggered: nextState.stats.symphoniesTriggered + symphoniesDelta,
      guardianActivations: {
        ...nextState.stats.guardianActivations,
        [guardianId]: prevCount + 1,
      },
    },
    meta: {
      ...nextState.meta,
      guardians: {
        ...nextState.meta.guardians,
        [guardianId]: {
          ...gState,
          cooldownEndAt: nowMs + effectiveCooldownMs,
        },
      },
    },
    run: {
      ...nextState.run,
      activeBuffs: buffs,
      recentGuardianActivations: prunedActivations,
      usedActiveGuardianInRun: true,
    },
  };

  return {
    ok: true,
    state: finalState,
    amountProduced: lumenProduced,
    starDewGained,
    symphonyTier,
  };
}

export function triggerSymphonyCombo(state: GameState, nowMs: number): ActionResult {
  const assigned = getAssignedGuardianEntries(state);
  const ready = assigned.filter(
    (entry) => (state.meta.guardians[entry.guardianId]?.cooldownEndAt ?? 0) <= nowMs,
  );
  if (ready.length === 0) {
    return { ok: false, reason: 'NO_GUARDIANS_READY', state };
  }

  // Pick up to 1 ready Guardian per distinct sector first to guarantee max Symphony tier.
  const picked: AssignedGuardianEntry[] = [];
  const usedSectors = new Set<Sector>();
  for (const sector of ['roots', 'trunk', 'canopy'] as const) {
    const match = ready.find((e) => e.sector === sector);
    if (match) {
      picked.push(match);
      usedSectors.add(sector);
    }
  }
  if (picked.length < 2) {
    return { ok: false, reason: 'NEED_TWO_SECTORS', state };
  }

  let current = state;
  let maxSymphonyTier: 0 | 2 | 3 = 0;
  let totalDew = ZERO;
  let totalLumen = ZERO;

  for (const entry of picked) {
    const res = activateGuardian(current, entry.guardianId as GuardianId, nowMs);
    if (res.ok) {
      current = res.state;
      if ((res.symphonyTier ?? 0) > maxSymphonyTier) {
        maxSymphonyTier = res.symphonyTier ?? 0;
      }
      if (res.starDewGained) {
        totalDew = safeDecimal(totalDew.add(res.starDewGained));
      }
      if (res.amountProduced) {
        totalLumen = safeDecimal(totalLumen.add(res.amountProduced));
      }
    }
  }

  return {
    ok: true,
    state: {
      ...current,
      stats: {
        ...current.stats,
        symphoniesTriggered:
          state.stats.symphoniesTriggered + (maxSymphonyTier >= 2 ? 1 : 0),
      },
    },
    purchasedCount: picked.length,
    amountProduced: totalLumen,
    starDewGained: totalDew,
    symphonyTier: maxSymphonyTier,
  };
}

export function reduceAllGuardianCooldowns(
  state: GameState,
  nowMs: number,
  reductionFraction: number,
): GameState {
  const frac = Math.max(0, Math.min(1, reductionFraction));
  const nextGuardians: GameState['meta']['guardians'] = { ...state.meta.guardians };
  let changed = false;

  for (const def of GUARDIANS) {
    const gState = nextGuardians[def.id];
    if (gState && gState.cooldownEndAt > nowMs) {
      const remaining = gState.cooldownEndAt - nowMs;
      const nextEnd = nowMs + Math.round(remaining * (1 - frac));
      nextGuardians[def.id] = {
        ...gState,
        cooldownEndAt: nextEnd,
      };
      changed = true;
    }
  }

  if (!changed) {
    return state;
  }

  return {
    ...state,
    meta: {
      ...state.meta,
      guardians: nextGuardians,
    },
  };
}

export function getGuardianCooldownRemainingSec(
  state: GameState,
  guardianId: string,
  nowMs: number,
): number {
  const end = state.meta.guardians[guardianId]?.cooldownEndAt ?? 0;
  return end > nowMs ? (end - nowMs) / 1000 : 0;
}

export function getGuardianBuffRemainingSec(
  state: GameState,
  guardianId: string,
  nowMs: number,
): number {
  let maxEnd = 0;
  for (const buff of state.run.activeBuffs) {
    if (buff.source === guardianId && buff.endsAt > maxEnd) {
      maxEnd = buff.endsAt;
    }
  }
  return maxEnd > nowMs ? (maxEnd - nowMs) / 1000 : 0;
}

export function getSafeGuardianSlotCountLabel(state: GameState): number {
  return (
    getAssignedGuardianEntries(state).length +
    Math.max(0, minDecimal(ZERO, ZERO).toNumber())
  );
}

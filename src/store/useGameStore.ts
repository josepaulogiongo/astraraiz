import { create } from 'zustand';
import { getAmbientToneForWorldY, soundEngine } from '../audio/SoundEngine';
import {
  abandonEndlessChallenge as coreAbandonEndlessChallenge,
  activateGuardian as coreActivateGuardian,
  advanceCanopyTier as coreAdvanceCanopyTier,
  assignGuardian as coreAssignGuardian,
  breakSkyBarrier as coreBreakSkyBarrier,
  breakSoilBarrier as coreBreakSoilBarrier,
  buyCosmicUpgrade as coreBuyCosmicUpgrade,
  buyMutation as coreBuyMutation,
  calculateOfflineProgress,
  completeTrueEnding as coreCompleteTrueEnding,
  createInitialGameState,
  d,
  Decimal,
  evaluateAchievementsAndJournal,
  evaluateFlow,
  formatDecimal,
  getPreviousMilestoneLevel,
  launchStellarSeed as coreLaunchStellarSeed,
  pollinate as corePollinate,
  pulseCanopy as corePulseCanopy,
  pulseRoot as corePulseRoot,
  pulseStellarBridge as corePulseStellarBridge,
  pulseTrunk as corePulseTrunk,
  setAutoBreakBarriersEnabled as coreSetAutoBreakBarriersEnabled,
  setAutoBuyerMode as coreSetAutoBuyerMode,
  setAutoPollinateConfig as coreSetAutoPollinateConfig,
  startEndlessChallenge as coreStartEndlessChallenge,
  tapTree as coreTapTree,
  tapWorldEvent as coreTapWorldEvent,
  tick,
  transcend as coreTranscend,
  travelToPlanet as coreTravelToPlanet,
  triggerSymphonyCombo as coreTriggerSymphonyCombo,
  unassignGuardian as coreUnassignGuardian,
  unlockGuardian as coreUnlockGuardian,
  unlockRoot as coreUnlockRoot,
  upgradeCanopy as coreUpgradeCanopy,
  upgradeGuardian as coreUpgradeGuardian,
  upgradeRoot as coreUpgradeRoot,
  upgradeTrunk as coreUpgradeTrunk,
  type AutoBuyerMode,
  type BuyMode,
  type EndlessChallengeId,
  type FlowSnapshot,
  type GameSettings,
  type GameState,
  type OfflineProgressReport,
  type PlanetId,
  type Sector,
} from '../core';
import { MAX_ROOT_NODE, getBiomeForRoot } from '../data/biomes';
import { MAX_CANOPY_TIER } from '../data/canopy';
import { getGuardianDefinition, type GuardianId } from '../data/guardians';
import type { MutationId } from '../data/mutations';
import type { CosmicUpgradeId } from '../data/planets';
import { t, type TranslationKey } from '../i18n';
import {
  clearAccountSession,
  clearLocalSave,
  deserializeGameState,
  loadAccountSession,
  loadLocal,
  migrateLegacyIndexedDb,
  pushCloudAccountSave,
  saveAccountSession,
  saveLocal,
  type AccountSession,
} from '../persistence';
import {
  getBiomeBoundaryY,
  getCanopyTierY,
  getRootNodeY,
  getSkyBarrierY,
  TRUNK_FOCUS_Y,
} from '../render/RootGeometry';
import type { VisualEvent } from '../render/TreeCanvasRenderer';

export type PanelTab = 'tree' | 'roots' | 'guardians' | 'mutations' | 'planets' | 'journal' | 'settings';
export type SheetSnap = 'collapsed' | 'medium' | 'expanded';
export type CameraZone = 'canopy' | 'trunk' | 'roots';
export type CameraJumpTarget =
  | 'canopy'
  | 'trunk'
  | 'roots'
  | 'bottleneck'
  | { rootId: number }
  | { worldY: number };

export interface UnlockToastItem {
  id: string;
  kind: 'achievement' | 'journal';
  title: string;
  subtitle: string;
}

const SIM_TICK_INTERVAL_MS = 200; // 5 ticks/s decoupled from 60fps rAF (smooth mobile!)
const ACHIEVEMENT_EVAL_INTERVAL_MS = 1_000; // Evaluate achievements/journal at most 1x/s on ticks
const AUTOSAVE_INTERVAL_MS = 10_000; // 10s silent synchronous localStorage save
const CLOUD_AUTOSYNC_INTERVAL_MS = 60_000; // 60s silent cloud sync when logged in
const DEBOUNCED_ACTION_SAVE_MS = 1_000; // 1s fast save after player actions
const OFFLINE_GAP_THRESHOLD_SEC = 2;
const OFFLINE_MODAL_THRESHOLD_SEC = 30;
const MAX_TOASTS = 4;

type VisualListener = (event: VisualEvent) => void;
type JumpListener = (worldY: number) => void;

const visualListeners = new Set<VisualListener>();
const jumpListeners = new Set<JumpListener>();

let lastCameraWorldY = TRUNK_FOCUS_Y;
let lastAchievementEvalMs = 0;
let toastCounter = 0;
let debouncedSaveTimer: ReturnType<typeof setTimeout> | null = null;

function scheduleQuickLocalSave(): void {
  if (typeof window === 'undefined') return;
  if (debouncedSaveTimer !== null) {
    clearTimeout(debouncedSaveTimer);
  }
  debouncedSaveTimer = setTimeout(() => {
    debouncedSaveTimer = null;
    const s = useGameStore.getState();
    if (s.hydrated) {
      void s.saveNow();
    }
  }, DEBOUNCED_ACTION_SAVE_MS);
}

export function subscribeVisualEvents(listener: VisualListener): () => void {
  visualListeners.add(listener);
  return () => {
    visualListeners.delete(listener);
  };
}

export function emitVisualEvent(event: VisualEvent): void {
  visualListeners.forEach((listener) => listener(event));
}

export function subscribeCameraJumps(listener: JumpListener): () => void {
  jumpListeners.add(listener);
  return () => {
    jumpListeners.delete(listener);
  };
}

export function getDeepestUnlockedRootId(state: GameState): number {
  let deepest = 1;
  for (let i = 1; i <= MAX_ROOT_NODE; i += 1) {
    if (state.run.roots[i]?.unlocked) {
      deepest = i;
    }
  }
  return deepest;
}

export function resolveJumpWorldY(
  target: CameraJumpTarget,
  state: GameState,
  flow: FlowSnapshot,
): number {
  if (typeof target === 'object') {
    if ('worldY' in target) {
      return target.worldY;
    }
    return getRootNodeY(target.rootId);
  }
  if (target === 'canopy') {
    return getCanopyTierY(state.run.canopyTier);
  }
  if (target === 'trunk') {
    return TRUNK_FOCUS_Y;
  }
  if (target === 'roots') {
    return getRootNodeY(getDeepestUnlockedRootId(state));
  }
  if (flow.bottleneck === 'canopy') {
    return getCanopyTierY(state.run.canopyTier);
  }
  if (flow.bottleneck === 'trunk') {
    return TRUNK_FOCUS_Y;
  }
  return getRootNodeY(getDeepestUnlockedRootId(state));
}

export interface GameStoreState {
  game: GameState;
  flow: FlowSnapshot;
  buyMode: BuyMode;
  shiftHeld: boolean;
  activeTab: PanelTab;
  menuOpen: boolean;
  sheetSnap: SheetSnap;
  cameraZone: CameraZone;

  hydrated: boolean;
  lastSavedAt: number | null;
  account: AccountSession | null;
  cloudSyncStatus: 'idle' | 'syncing' | 'synced' | 'offline';
  pendingOfflineReport: OfflineProgressReport | null;
  unreadJournalCount: number;
  toasts: UnlockToastItem[];
  pollinateModalOpen: boolean;
  rankModalOpen: boolean;
  endingRitualOpen: boolean;
  planetArrivalBanner: { planetId: PlanetId; shownAt: number } | null;

  tapTree: (worldX?: number, worldY?: number) => void;
  pulseRoot: (rootId?: number) => void;
  pulseTrunk: () => void;
  pulseCanopy: () => void;
  unlockRoot: (rootId: number) => boolean;
  upgradeRoot: (rootId: number) => boolean;
  upgradeTrunk: () => boolean;
  upgradeCanopy: () => boolean;
  advanceCanopyTier: () => boolean;

  breakSoilBarrier: (barrierId: number) => boolean;
  breakSkyBarrier: (barrierId: number) => boolean;

  unlockGuardian: (guardianId: GuardianId) => boolean;
  upgradeGuardian: (guardianId: GuardianId) => boolean;
  assignGuardian: (guardianId: GuardianId, sector: Sector, slotKey: number) => boolean;
  unassignGuardian: (guardianId: GuardianId) => boolean;
  activateGuardian: (guardianId: GuardianId) => boolean;
  triggerSymphony: () => boolean;

  buyMutation: (mutationId: MutationId) => boolean;
  pollinate: () => boolean;
  setAutoBuyerMode: (mode: AutoBuyerMode) => void;
  setAutoBreakBarriersEnabled: (enabled: boolean) => void;

  launchStellarSeed: (targetPlanetId: PlanetId) => boolean;
  travelToPlanet: (targetPlanetId: PlanetId) => boolean;
  buyCosmicUpgrade: (upgradeId: CosmicUpgradeId) => boolean;
  pulseStellarBridge: () => boolean;
  openEndingRitual: () => void;
  closeEndingRitual: () => void;
  completeTrueEnding: () => boolean;
  transcend: () => boolean;
  startEndlessChallenge: (challengeId: Exclude<EndlessChallengeId, 'none'>) => boolean;
  abandonEndlessChallenge: () => boolean;
  setAutoPollinateConfig: (enabled: boolean, multiplier?: number) => void;
  debugPrepareEnding: () => void;
  debugUnlockEndless: () => void;
  debugSwitchPlanet: (planetId: PlanetId) => void;
  dismissPlanetArrivalBanner: () => void;

  tapWorldEvent: () => boolean;
  jumpToActiveEvent: () => void;
  syncCameraAmbient: (worldY: number) => void;

  requestCameraJump: (target: CameraJumpTarget) => void;
  setBuyMode: (mode: BuyMode) => void;
  setShiftHeld: (held: boolean) => void;
  setActiveTab: (tab: PanelTab) => void;
  setMenuOpen: (open: boolean) => void;
  toggleMenu: () => void;
  openMenuTab: (tab: PanelTab) => void;
  setSheetSnap: (snap: SheetSnap) => void;
  setCameraZone: (zone: CameraZone) => void;
  updateSettings: (patch: Partial<GameSettings>) => void;
  toggleMute: () => void;
  resetGame: () => void;
  stepSimulation: (dtSec: number, nowMs?: number) => void;

  dismissOfflineModal: () => void;
  dismissToast: (id: string) => void;
  markJournalRead: () => void;
  setPollinateModalOpen: (open: boolean) => void;
  setRankModalOpen: (open: boolean) => void;
  setAccount: (session: AccountSession | null) => void;
  logoutAccount: () => void;
  syncCloudNow: (options?: { keepalive?: boolean }) => Promise<boolean>;
  saveNow: () => Promise<void>;
  importLoadedState: (nextState: GameState, savedAt?: number) => Promise<void>;
  hydrateFromStorage: () => Promise<void>;
}

function createInitialSlice() {
  const game = createInitialGameState(Date.now());
  if (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    game.settings.reducedMotion = true;
  }
  return {
    game,
    flow: evaluateFlow(game, true),
  };
}

function getEffectiveBuyMode(buyMode: BuyMode, shiftHeld: boolean): BuyMode {
  return shiftHeld ? 'max' : buyMode;
}

function commitWithEvaluation(
  nextState: GameState,
  prevToasts: UnlockToastItem[],
  prevUnreadJournal: number,
  activeTab: PanelTab,
): {
  game: GameState;
  flow: FlowSnapshot;
  toasts: UnlockToastItem[];
  unreadJournalCount: number;
} {
  const evaluated = evaluateAchievementsAndJournal(nextState);
  let toasts = prevToasts;
  let unreadJournalCount = prevUnreadJournal;

  if (
    evaluated.newlyUnlockedAchievements.length > 0 ||
    evaluated.newlyUnlockedJournal.length > 0
  ) {
    const added: UnlockToastItem[] = [];
    for (const achId of evaluated.newlyUnlockedAchievements) {
      toastCounter += 1;
      added.push({
        id: `ach_${achId}_${toastCounter}`,
        kind: 'achievement',
        title: t(`achievements.items.${achId}.name` as TranslationKey),
        subtitle: t('achievements.toastBonus'),
      });
    }
    for (const entryId of evaluated.newlyUnlockedJournal) {
      toastCounter += 1;
      added.push({
        id: `jrn_${entryId}_${toastCounter}`,
        kind: 'journal',
        title: t(`journal.entries.${entryId}.title` as TranslationKey),
        subtitle: t('journal.toastUnlocked'),
      });
    }
    toasts = [...added, ...prevToasts].slice(0, MAX_TOASTS);
    if (activeTab !== 'journal') {
      unreadJournalCount += evaluated.newlyUnlockedJournal.length;
    }
    soundEngine.playAchievement(
      evaluated.state.settings.sfxVolume,
      evaluated.state.settings.muted,
    );
  }

  return {
    game: evaluated.state,
    flow: evaluateFlow(evaluated.state, true),
    toasts,
    unreadJournalCount,
  };
}

const initial = createInitialSlice();

export const useGameStore = create<GameStoreState>((set, get) => ({
  game: initial.game,
  flow: initial.flow,
  buyMode: 'x1',
  shiftHeld: false,
  activeTab: 'tree',
  menuOpen: false,
  sheetSnap: 'medium',
  cameraZone: 'trunk',

  hydrated: false,
  lastSavedAt: null,
  account: loadAccountSession(),
  cloudSyncStatus: 'idle',
  pendingOfflineReport: null,
  unreadJournalCount: 0,
  toasts: [],
  pollinateModalOpen: false,
  rankModalOpen: false,
  endingRitualOpen: false,
  planetArrivalBanner: null,

  tapTree: (worldX = 0, worldY = -60) => {
    const { game } = get();
    const result = coreTapTree(game);
    if (!result.ok) {
      return;
    }
    set({
      game: result.state,
      flow: evaluateFlow(result.state, true),
    });
    soundEngine.playPulse(
      worldY < -110 ? 'canopy' : worldY > 45 ? 'roots' : 'trunk',
      game.settings.sfxVolume,
      game.settings.muted,
    );
    const glow = worldY < -110 ? 'lumen' : worldY > 45 ? 'sap' : 'leaf';
    emitVisualEvent({
      type: 'burst',
      worldX,
      worldY,
      glow,
      count: 7,
      speed: 105,
    });
    if (result.amountProduced) {
      emitVisualEvent({
        type: 'floatingText',
        worldX: worldX + (Math.random() - 0.5) * 24,
        worldY: worldY - 18,
        text: `+${formatDecimal(result.amountProduced, game.settings.notation)} LM`,
        color: '#FDE047',
        scale: 1.05,
      });
    }
    scheduleQuickLocalSave();
  },

  pulseRoot: (rootId) => {
    const { game, toasts, unreadJournalCount, activeTab } = get();
    const result = corePulseRoot(game, rootId);
    if (!result.ok) {
      return;
    }
    set(commitWithEvaluation(result.state, toasts, unreadJournalCount, activeTab));
    soundEngine.playPulse('roots', game.settings.sfxVolume, game.settings.muted);

    const targetRootId = rootId ?? getDeepestUnlockedRootId(result.state);
    const targetY = getRootNodeY(targetRootId);
    const biome = getBiomeForRoot(targetRootId);
    emitVisualEvent({
      type: 'burst',
      worldX: 0,
      worldY: targetY,
      glow: biome.glowKey,
      count: 10,
      speed: 115,
    });
    if (result.amountProduced) {
      emitVisualEvent({
        type: 'floatingText',
        worldX: (Math.random() - 0.5) * 44,
        worldY: targetY - 18,
        text: `+${formatDecimal(result.amountProduced, game.settings.notation)} SEIVA`,
        color: biome.accentSecondary,
        scale: 0.95,
      });
    }
  },

  pulseTrunk: () => {
    const { game, toasts, unreadJournalCount, activeTab } = get();
    const result = corePulseTrunk(game);
    if (!result.ok) {
      return;
    }
    set(commitWithEvaluation(result.state, toasts, unreadJournalCount, activeTab));
    soundEngine.playPulse('trunk', game.settings.sfxVolume, game.settings.muted);

    emitVisualEvent({
      type: 'burst',
      worldX: 0,
      worldY: -48,
      glow: 'sap',
      count: 11,
      speed: 120,
    });
    if (result.amountProduced) {
      emitVisualEvent({
        type: 'floatingText',
        worldX: (Math.random() - 0.5) * 44,
        worldY: -76,
        text: `↑${formatDecimal(result.amountProduced, game.settings.notation)}`,
        color: '#67E8F9',
        scale: 0.98,
      });
    }
  },

  pulseCanopy: () => {
    const { game, toasts, unreadJournalCount, activeTab } = get();
    const result = corePulseCanopy(game);
    if (!result.ok) {
      return;
    }
    set(commitWithEvaluation(result.state, toasts, unreadJournalCount, activeTab));
    soundEngine.playPulse('canopy', game.settings.sfxVolume, game.settings.muted);

    const targetY = getCanopyTierY(game.run.canopyTier);
    emitVisualEvent({
      type: 'burst',
      worldX: 0,
      worldY: targetY,
      glow: 'lumen',
      count: 12,
      speed: 130,
    });
    if (result.amountProduced) {
      emitVisualEvent({
        type: 'floatingText',
        worldX: (Math.random() - 0.5) * 48,
        worldY: targetY - 24,
        text: `+${formatDecimal(result.amountProduced, game.settings.notation)} LM`,
        color: '#FACC15',
        scale: 1.05,
      });
    }
  },

  unlockRoot: (rootId) => {
    if (rootId < 1 || rootId > MAX_ROOT_NODE) {
      return false;
    }
    const { game, toasts, unreadJournalCount, activeTab } = get();
    const result = coreUnlockRoot(game, rootId, 0, true);
    if (!result.ok) {
      return false;
    }
    set(commitWithEvaluation(result.state, toasts, unreadJournalCount, activeTab));
    soundEngine.playUnlock(game.settings.sfxVolume, game.settings.muted);
    const biome = getBiomeForRoot(rootId);
    emitVisualEvent({ type: 'unlockRoot', rootId });
    emitVisualEvent({
      type: 'floatingText',
      worldX: 0,
      worldY: getRootNodeY(rootId) - 24,
      text: `R${rootId} Desbloqueada!`,
      color: biome.accent,
      scale: 1.1,
    });
    scheduleQuickLocalSave();
    return true;
  },

  upgradeRoot: (rootId) => {
    if (rootId < 1 || rootId > MAX_ROOT_NODE) {
      return false;
    }
    const { game, buyMode, shiftHeld, toasts, unreadJournalCount, activeTab } = get();
    const prevLevel = game.run.roots[rootId]?.level ?? 0;
    const mode = getEffectiveBuyMode(buyMode, shiftHeld);
    const result = coreUpgradeRoot(game, rootId, mode);
    if (!result.ok) {
      return false;
    }
    const nextLevel = result.state.run.roots[rootId]?.level ?? prevLevel;
    const hitMilestone =
      getPreviousMilestoneLevel(nextLevel) > getPreviousMilestoneLevel(prevLevel);
    set(commitWithEvaluation(result.state, toasts, unreadJournalCount, activeTab));

    const biome = getBiomeForRoot(rootId);
    if (hitMilestone) {
      soundEngine.playMilestone(game.settings.sfxVolume, game.settings.muted);
      emitVisualEvent({
        type: 'burst',
        worldX: 0,
        worldY: getRootNodeY(rootId),
        glow: 'lumen',
        count: 18,
        speed: 160,
      });
      emitVisualEvent({ type: 'shake', intensity: 3.5, duration: 0.2 });
      emitVisualEvent({
        type: 'floatingText',
        worldX: 0,
        worldY: getRootNodeY(rootId) - 26,
        text: `MARCO Nv ${nextLevel}!`,
        color: '#FACC15',
        scale: 1.15,
      });
    } else {
      soundEngine.playUpgrade(game.settings.sfxVolume, game.settings.muted);
      emitVisualEvent({
        type: 'burst',
        worldX: 0,
        worldY: getRootNodeY(rootId),
        glow: biome.glowKey,
        count: 8,
        speed: 90,
      });
    }
    scheduleQuickLocalSave();
    return true;
  },

  upgradeTrunk: () => {
    const { game, buyMode, shiftHeld, toasts, unreadJournalCount, activeTab } = get();
    const prevLevel = game.run.trunkLevel;
    const mode = getEffectiveBuyMode(buyMode, shiftHeld);
    const result = coreUpgradeTrunk(game, mode);
    if (!result.ok) {
      return false;
    }
    const nextLevel = result.state.run.trunkLevel;
    const hitMilestone =
      getPreviousMilestoneLevel(nextLevel) > getPreviousMilestoneLevel(prevLevel);
    set(commitWithEvaluation(result.state, toasts, unreadJournalCount, activeTab));

    if (hitMilestone) {
      soundEngine.playMilestone(game.settings.sfxVolume, game.settings.muted);
      emitVisualEvent({
        type: 'burst',
        worldX: 0,
        worldY: -48,
        glow: 'lumen',
        count: 18,
        speed: 160,
      });
      emitVisualEvent({ type: 'shake', intensity: 3.5, duration: 0.2 });
      emitVisualEvent({
        type: 'floatingText',
        worldX: 0,
        worldY: -78,
        text: `MARCO Nv ${nextLevel}!`,
        color: '#FACC15',
        scale: 1.15,
      });
    } else {
      soundEngine.playUpgrade(game.settings.sfxVolume, game.settings.muted);
      emitVisualEvent({
        type: 'burst',
        worldX: 0,
        worldY: -48,
        glow: 'sap',
        count: 8,
        speed: 95,
      });
    }
    scheduleQuickLocalSave();
    return true;
  },

  upgradeCanopy: () => {
    const { game, buyMode, shiftHeld, toasts, unreadJournalCount, activeTab } = get();
    const prevLevel = game.run.canopyLevel;
    const mode = getEffectiveBuyMode(buyMode, shiftHeld);
    const result = coreUpgradeCanopy(game, mode);
    if (!result.ok) {
      return false;
    }
    const nextLevel = result.state.run.canopyLevel;
    const hitMilestone =
      getPreviousMilestoneLevel(nextLevel) > getPreviousMilestoneLevel(prevLevel);
    set(commitWithEvaluation(result.state, toasts, unreadJournalCount, activeTab));

    const targetY = getCanopyTierY(game.run.canopyTier);
    if (hitMilestone) {
      soundEngine.playMilestone(game.settings.sfxVolume, game.settings.muted);
      emitVisualEvent({
        type: 'burst',
        worldX: 0,
        worldY: targetY,
        glow: 'lumen',
        count: 20,
        speed: 165,
      });
      emitVisualEvent({ type: 'shake', intensity: 3.8, duration: 0.22 });
      emitVisualEvent({
        type: 'floatingText',
        worldX: 0,
        worldY: targetY - 26,
        text: `MARCO Nv ${nextLevel}!`,
        color: '#FACC15',
        scale: 1.15,
      });
    } else {
      soundEngine.playUpgrade(game.settings.sfxVolume, game.settings.muted);
      emitVisualEvent({
        type: 'burst',
        worldX: 0,
        worldY: targetY,
        glow: 'leaf',
        count: 9,
        speed: 95,
      });
    }
    scheduleQuickLocalSave();
    return true;
  },

  advanceCanopyTier: () => {
    const { game, toasts, unreadJournalCount, activeTab } = get();
    if (game.run.canopyTier >= MAX_CANOPY_TIER) {
      return false;
    }
    const result = coreAdvanceCanopyTier(game, false);
    if (!result.ok) {
      return false;
    }
    const next = commitWithEvaluation(result.state, toasts, unreadJournalCount, activeTab);
    set(next);
    soundEngine.playUnlock(game.settings.sfxVolume, game.settings.muted);
    emitVisualEvent({
      type: 'unlockCanopy',
      canopyTier: result.state.run.canopyTier,
    });
    const targetY = resolveJumpWorldY('canopy', next.game, next.flow);
    jumpListeners.forEach((listener) => listener(targetY));
    return true;
  },

  breakSoilBarrier: (barrierId) => {
    const { game, toasts, unreadJournalCount, activeTab } = get();
    const nowMs = Date.now();
    const result = coreBreakSoilBarrier(game, barrierId, nowMs);
    if (!result.ok) {
      return false;
    }
    set(commitWithEvaluation(result.state, toasts, unreadJournalCount, activeTab));
    soundEngine.playBarrierBreak(game.settings.sfxVolume, game.settings.muted);
    const by = getBiomeBoundaryY(barrierId);
    emitVisualEvent({ type: 'barrierBreak', worldY: by, glow: 'cyan' });
    emitVisualEvent({
      type: 'floatingText',
      worldX: 0,
      worldY: by - 22,
      text: `${t('barriers.broken')}!`,
      color: '#67E8F9',
      scale: 1.25,
    });
    jumpListeners.forEach((listener) => listener(by));
    scheduleQuickLocalSave();
    return true;
  },

  breakSkyBarrier: (barrierId) => {
    const { game, toasts, unreadJournalCount, activeTab } = get();
    const nowMs = Date.now();
    const result = coreBreakSkyBarrier(game, barrierId, nowMs);
    if (!result.ok) {
      return false;
    }
    const next = commitWithEvaluation(result.state, toasts, unreadJournalCount, activeTab);
    set(next);
    soundEngine.playBarrierBreak(game.settings.sfxVolume, game.settings.muted);
    const sy = getSkyBarrierY(barrierId);
    emitVisualEvent({ type: 'barrierBreak', worldY: sy, glow: 'starGold' });
    emitVisualEvent({
      type: 'unlockCanopy',
      canopyTier: result.state.run.canopyTier,
    });
    const targetY = resolveJumpWorldY('canopy', next.game, next.flow);
    jumpListeners.forEach((listener) => listener(targetY));
    scheduleQuickLocalSave();
    return true;
  },

  unlockGuardian: (guardianId) => {
    const { game, toasts, unreadJournalCount, activeTab } = get();
    const result = coreUnlockGuardian(game, guardianId);
    if (!result.ok) {
      return false;
    }
    set(commitWithEvaluation(result.state, toasts, unreadJournalCount, activeTab));
    soundEngine.playUnlock(game.settings.sfxVolume, game.settings.muted);
    emitVisualEvent({
      type: 'guardianActivate',
      worldX: 0,
      worldY: TRUNK_FOCUS_Y,
      glow: 'violet',
    });
    scheduleQuickLocalSave();
    return true;
  },

  upgradeGuardian: (guardianId) => {
    const { game, toasts, unreadJournalCount, activeTab } = get();
    const result = coreUpgradeGuardian(game, guardianId);
    if (!result.ok) {
      return false;
    }
    set(commitWithEvaluation(result.state, toasts, unreadJournalCount, activeTab));
    soundEngine.playUpgrade(game.settings.sfxVolume, game.settings.muted);
    scheduleQuickLocalSave();
    return true;
  },

  assignGuardian: (guardianId, sector, slotKey) => {
    const { game } = get();
    const result = coreAssignGuardian(game, guardianId, sector, slotKey);
    if (!result.ok) {
      return false;
    }
    set({ game: result.state, flow: evaluateFlow(result.state, true) });
    soundEngine.playPulse(sector, game.settings.sfxVolume, game.settings.muted);
    scheduleQuickLocalSave();
    return true;
  },

  unassignGuardian: (guardianId) => {
    const { game } = get();
    const result = coreUnassignGuardian(game, guardianId);
    if (!result.ok) {
      return false;
    }
    set({ game: result.state, flow: evaluateFlow(result.state, true) });
    scheduleQuickLocalSave();
    return true;
  },

  activateGuardian: (guardianId) => {
    const { game, toasts, unreadJournalCount, activeTab } = get();
    const nowMs = Date.now();
    const prevSym = game.stats.symphoniesTriggered;
    const result = coreActivateGuardian(game, guardianId, nowMs);
    if (!result.ok) {
      return false;
    }
    set(commitWithEvaluation(result.state, toasts, unreadJournalCount, activeTab));

    const def = getGuardianDefinition(guardianId);
    const sector: Sector =
      def?.sector === 'roots'
        ? 'roots'
        : def?.sector === 'canopy'
          ? 'canopy'
          : 'trunk';
    const worldY =
      sector === 'roots'
        ? getRootNodeY(1)
        : sector === 'canopy'
          ? getCanopyTierY(result.state.run.canopyTier)
          : TRUNK_FOCUS_Y;

    if (
      (result.symphonyTier === 2 || result.symphonyTier === 3) &&
      result.state.stats.symphoniesTriggered > prevSym
    ) {
      soundEngine.playSymphony(result.symphonyTier, game.settings.sfxVolume, game.settings.muted);
      emitVisualEvent({ type: 'symphony', symphonyTier: result.symphonyTier });
      emitVisualEvent({
        type: 'floatingText',
        worldX: 0,
        worldY: TRUNK_FOCUS_Y - 40,
        text:
          result.symphonyTier === 3
            ? t('guardians.symphonyTriad')
            : t('guardians.symphonyDuo'),
        color: '#FEF08A',
        scale: 1.25,
      });
    } else {
      soundEngine.playGuardianActivate(sector, game.settings.sfxVolume, game.settings.muted);
    }

    emitVisualEvent({
      type: 'guardianActivate',
      worldX: 0,
      worldY,
      glow: sector === 'roots' ? 'emerald' : sector === 'canopy' ? 'lumen' : 'cyan',
    });

    if (result.starDewGained && result.starDewGained.gt(0)) {
      emitVisualEvent({
        type: 'floatingText',
        worldX: 0,
        worldY: worldY - 22,
        text: `+${formatDecimal(result.starDewGained, game.settings.notation)} ORV`,
        color: '#38BDF8',
        scale: 1.15,
      });
    } else if (result.amountProduced && result.amountProduced.gt(0)) {
      emitVisualEvent({
        type: 'floatingText',
        worldX: 0,
        worldY: worldY - 22,
        text: `+${formatDecimal(result.amountProduced, game.settings.notation)} LM`,
        color: '#FACC15',
        scale: 1.15,
      });
    }
    return true;
  },

  triggerSymphony: () => {
    const { game, toasts, unreadJournalCount, activeTab } = get();
    const nowMs = Date.now();
    const result = coreTriggerSymphonyCombo(game, nowMs);
    if (!result.ok) {
      return false;
    }
    set(commitWithEvaluation(result.state, toasts, unreadJournalCount, activeTab));
    const tier: 2 | 3 = result.symphonyTier === 3 ? 3 : 2;
    soundEngine.playSymphony(tier, game.settings.sfxVolume, game.settings.muted);
    emitVisualEvent({ type: 'symphony', symphonyTier: tier });
    emitVisualEvent({
      type: 'floatingText',
      worldX: 0,
      worldY: TRUNK_FOCUS_Y - 40,
      text: tier === 3 ? t('guardians.symphonyTriad') : t('guardians.symphonyDuo'),
      color: '#FEF08A',
      scale: 1.3,
    });
    return true;
  },

  buyMutation: (mutationId) => {
    const { game, toasts, unreadJournalCount, activeTab } = get();
    const result = coreBuyMutation(game, mutationId);
    if (!result.ok) {
      return false;
    }
    set(commitWithEvaluation(result.state, toasts, unreadJournalCount, activeTab));
    soundEngine.playUpgrade(game.settings.sfxVolume, game.settings.muted);
    if (get().hydrated) {
      void get().saveNow();
    }
    return true;
  },

  pollinate: () => {
    const { game, toasts, unreadJournalCount, activeTab } = get();
    const nowMs = Date.now();
    const result = corePollinate(game, nowMs);
    if (!result.ok) {
      return false;
    }
    const next = commitWithEvaluation(result.state, toasts, unreadJournalCount, activeTab);
    set({
      ...next,
      pollinateModalOpen: false,
      activeTab: 'mutations',
    });
    soundEngine.playPollination(game.settings.sfxVolume, game.settings.muted);
    emitVisualEvent({ type: 'pollination' });
    emitVisualEvent({
      type: 'floatingText',
      worldX: 0,
      worldY: TRUNK_FOCUS_Y - 50,
      text: `+${formatDecimal(result.pollenGained ?? 0, game.settings.notation)} POL`,
      color: '#FB923C',
      scale: 1.4,
    });
    jumpListeners.forEach((listener) => listener(TRUNK_FOCUS_Y));
    if (get().hydrated) {
      void get().saveNow();
    }
    return true;
  },

  setAutoBuyerMode: (mode) => {
    const { game } = get();
    const next = coreSetAutoBuyerMode(game, mode);
    if (next !== game) {
      set({ game: next });
      scheduleQuickLocalSave();
    }
  },

  setAutoBreakBarriersEnabled: (enabled) => {
    const { game } = get();
    const next = coreSetAutoBreakBarriersEnabled(game, enabled);
    if (next !== game) {
      set({ game: next });
      scheduleQuickLocalSave();
    }
  },

  launchStellarSeed: (targetPlanetId) => {
    const { game, toasts, unreadJournalCount, activeTab } = get();
    const nowMs = Date.now();
    const result = coreLaunchStellarSeed(game, targetPlanetId, nowMs);
    if (!result.ok) {
      return false;
    }
    const next = commitWithEvaluation(result.state, toasts, unreadJournalCount, activeTab);
    set({
      ...next,
      menuOpen: false,
      activeTab: 'planets',
      planetArrivalBanner: {
        planetId: result.state.meta.activePlanetId,
        shownAt: nowMs,
      },
    });
    soundEngine.playStellarSeed(game.settings.sfxVolume, game.settings.muted);
    emitVisualEvent({ type: 'stellarSeed' });
    emitVisualEvent({
      type: 'floatingText',
      worldX: 0,
      worldY: TRUNK_FOCUS_Y - 50,
      text: `+${formatDecimal(result.cosmicEssenceGained ?? 0, game.settings.notation)} COS`,
      color: '#C084FC',
      scale: 1.45,
    });
    jumpListeners.forEach((listener) => listener(TRUNK_FOCUS_Y));
    if (get().hydrated) {
      void get().saveNow();
    }
    return true;
  },

  travelToPlanet: (targetPlanetId) => {
    const { game, toasts, unreadJournalCount, activeTab } = get();
    const nowMs = Date.now();
    const result = coreTravelToPlanet(game, targetPlanetId, nowMs);
    if (!result.ok) {
      return false;
    }
    const next = commitWithEvaluation(result.state, toasts, unreadJournalCount, activeTab);
    set({
      ...next,
      menuOpen: false,
      planetArrivalBanner: {
        planetId: result.state.meta.activePlanetId,
        shownAt: nowMs,
      },
    });
    soundEngine.playStellarSeed(game.settings.sfxVolume, game.settings.muted);
    emitVisualEvent({ type: 'stellarSeed' });
    jumpListeners.forEach((listener) => listener(TRUNK_FOCUS_Y));
    if (get().hydrated) {
      void get().saveNow();
    }
    return true;
  },

  buyCosmicUpgrade: (upgradeId) => {
    const { game, toasts, unreadJournalCount, activeTab } = get();
    const result = coreBuyCosmicUpgrade(game, upgradeId);
    if (!result.ok) {
      return false;
    }
    set(commitWithEvaluation(result.state, toasts, unreadJournalCount, activeTab));
    soundEngine.playMilestone(game.settings.sfxVolume, game.settings.muted);
    if (get().hydrated) {
      void get().saveNow();
    }
    return true;
  },

  pulseStellarBridge: () => {
    const { game, toasts, unreadJournalCount, activeTab } = get();
    const result = corePulseStellarBridge(game);
    if (!result.ok) {
      return false;
    }
    set(commitWithEvaluation(result.state, toasts, unreadJournalCount, activeTab));
    soundEngine.playPulse('canopy', game.settings.sfxVolume, game.settings.muted);
    emitVisualEvent({
      type: 'burst',
      worldX: 0,
      worldY: -2120,
      glow: 'cosmic',
      count: 14,
      speed: 140,
    });
    return true;
  },

  openEndingRitual: () => set({ endingRitualOpen: true }),
  closeEndingRitual: () => set({ endingRitualOpen: false }),

  completeTrueEnding: () => {
    const { game, toasts, unreadJournalCount, activeTab } = get();
    const result = coreCompleteTrueEnding(game, Date.now());
    if (!result.ok) {
      return false;
    }
    set(commitWithEvaluation(result.state, toasts, unreadJournalCount, activeTab));
    if (get().hydrated) {
      void get().saveNow();
    }
    return true;
  },

  transcend: () => {
    const { game, toasts, unreadJournalCount, activeTab } = get();
    const result = coreTranscend(game, Date.now());
    if (!result.ok) {
      return false;
    }
    set(commitWithEvaluation(result.state, toasts, unreadJournalCount, activeTab));
    soundEngine.playTranscendence(game.settings.sfxVolume, game.settings.muted);
    emitVisualEvent({ type: 'transcendence' });
    emitVisualEvent({
      type: 'floatingText',
      worldX: 0,
      worldY: TRUNK_FOCUS_Y - 50,
      text: `Ciclo Cósmico ${result.transcendenceCycle ?? 1}!`,
      color: '#E879F9',
      scale: 1.5,
    });
    jumpListeners.forEach((listener) => listener(TRUNK_FOCUS_Y));
    if (get().hydrated) {
      void get().saveNow();
    }
    return true;
  },

  startEndlessChallenge: (challengeId) => {
    const { game, toasts, unreadJournalCount, activeTab } = get();
    const result = coreStartEndlessChallenge(game, challengeId, Date.now());
    if (!result.ok) {
      return false;
    }
    set(commitWithEvaluation(result.state, toasts, unreadJournalCount, activeTab));
    soundEngine.playTranscendence(game.settings.sfxVolume, game.settings.muted);
    jumpListeners.forEach((listener) => listener(TRUNK_FOCUS_Y));
    return true;
  },

  abandonEndlessChallenge: () => {
    const { game } = get();
    const result = coreAbandonEndlessChallenge(game, Date.now());
    if (!result.ok) {
      return false;
    }
    set({ game: result.state, flow: evaluateFlow(result.state, true) });
    return true;
  },

  setAutoPollinateConfig: (enabled, multiplier) => {
    const { game } = get();
    const next = coreSetAutoPollinateConfig(game, enabled, multiplier);
    if (next !== game) {
      set({ game: next });
      scheduleQuickLocalSave();
    }
  },

  debugPrepareEnding: () => {
    const { game, toasts, unreadJournalCount, activeTab } = get();
    const nextRoots = { ...game.run.roots };
    for (let i = 1; i <= MAX_ROOT_NODE; i += 1) {
      nextRoots[i] = { id: i, unlocked: true, level: Math.max(nextRoots[i]?.level ?? 0, 50) };
    }
    const prepared: GameState = {
      ...game,
      stats: {
        ...game.stats,
        totalPlayTimeSec: Math.max(game.stats.totalPlayTimeSec, 24 * 86400),
        totalLumenAllTime: new Decimal('1e220'),
        totalPollinations: Math.max(game.stats.totalPollinations, 25),
        totalStellarSeeds: Math.max(game.stats.totalStellarSeeds, 5),
        highestRootUnlocked: 30,
        highestCanopyTier: 6,
      },
      meta: {
        ...game.meta,
        activePlanetId: 'eter',
        completedPlanets: ['gaia', 'cristalia', 'ignis', 'vespera', 'eter'],
        coreFragments: 5,
        cosmicEssence: game.meta.cosmicEssence.add(d(1e6)),
        stellarBridgeCharge: 100,
        pollen: game.meta.pollen.add(d(1e12)),
        pollenLifetime: game.meta.pollenLifetime.add(d(1e12)),
        everBrokenSoilBarriers: [1, 2, 3, 4, 5],
        everBrokenSkyBarriers: [1, 2, 3, 4, 5],
      },
      run: {
        ...game.run,
        roots: nextRoots,
        canopyTier: 6,
        trunkLevel: Math.max(game.run.trunkLevel, 80),
        canopyLevel: Math.max(game.run.canopyLevel, 80),
        brokenSoilBarriers: [1, 2, 3, 4, 5],
        brokenSkyBarriers: [1, 2, 3, 4, 5],
        lumen: new Decimal('1e220'),
        lumenRunTotal: new Decimal('1e220'),
        starDew: d(50_000),
      },
    };
    set({
      ...commitWithEvaluation(prepared, toasts, unreadJournalCount, activeTab),
      activeTab: 'planets',
    });
  },

  debugUnlockEndless: () => {
    get().debugPrepareEnding();
    get().completeTrueEnding();
  },

  debugSwitchPlanet: (planetId) => {
    const { game, toasts, unreadJournalCount, activeTab } = get();
    const nowMs = Date.now();
    const switched: GameState = {
      ...game,
      meta: {
        ...game.meta,
        activePlanetId: planetId,
        completedPlanets: Array.from(
          new Set<PlanetId>([
            ...game.meta.completedPlanets,
            'gaia',
            'cristalia',
            'ignis',
            'vespera',
            'eter',
          ]),
        ),
      },
    };
    set({
      ...commitWithEvaluation(switched, toasts, unreadJournalCount, activeTab),
      planetArrivalBanner: { planetId, shownAt: nowMs },
    });
    emitVisualEvent({ type: 'stellarSeed' });
  },

  dismissPlanetArrivalBanner: () => set({ planetArrivalBanner: null }),

  tapWorldEvent: () => {
    const { game, toasts, unreadJournalCount, activeTab } = get();
    const active = game.run.activeEvent;
    if (!active) {
      return false;
    }
    const nowMs = Date.now();
    const result = coreTapWorldEvent(game, nowMs);
    if (!result.ok) {
      return false;
    }
    set(commitWithEvaluation(result.state, toasts, unreadJournalCount, activeTab));

    soundEngine.playEventCatch(
      active.kind,
      result.tapsDone ?? 1,
      result.tapsRequired ?? 1,
      game.settings.sfxVolume,
      game.settings.muted,
    );

    if (result.eventCaught) {
      emitVisualEvent({
        type: 'eventCatch',
        worldX: active.worldX,
        worldY: active.worldY,
        glow:
          active.kind === 'bioluminescent_spore'
            ? 'emerald'
            : active.kind === 'dew_comet'
              ? 'starGold'
              : 'violet',
      });
      const text =
        active.kind === 'bioluminescent_spore'
          ? t('events.bioluminescent_spore.reward', {
              amount: formatDecimal(result.amountProduced ?? 0, game.settings.notation),
            })
          : active.kind === 'dew_comet'
            ? t('events.dew_comet.reward')
            : t('events.resonance_node.reward');
      emitVisualEvent({
        type: 'floatingText',
        worldX: active.worldX,
        worldY: active.worldY - 22,
        text,
        color: '#FEF08A',
        scale: 1.2,
      });
    } else {
      emitVisualEvent({
        type: 'burst',
        worldX: active.worldX,
        worldY: active.worldY,
        glow: 'violet',
        count: 10,
        speed: 105,
      });
      emitVisualEvent({
        type: 'floatingText',
        worldX: active.worldX,
        worldY: active.worldY - 24,
        text: `${result.tapsDone}/${result.tapsRequired}`,
        color: '#E879F9',
        scale: 1.15,
      });
    }
    return true;
  },

  jumpToActiveEvent: () => {
    const active = get().game.run.activeEvent;
    if (!active) {
      return;
    }
    jumpListeners.forEach((listener) => listener(active.worldY));
  },

  syncCameraAmbient: (worldY) => {
    lastCameraWorldY = worldY;
    const { settings } = get().game;
    soundEngine.syncAmbient(
      settings.ambientVolume,
      settings.muted,
      getAmbientToneForWorldY(worldY),
    );
  },

  requestCameraJump: (target) => {
    const { game, flow } = get();
    const worldY = resolveJumpWorldY(target, game, flow);
    jumpListeners.forEach((listener) => listener(worldY));
  },

  setBuyMode: (buyMode) => set({ buyMode }),
  setShiftHeld: (shiftHeld) => set({ shiftHeld }),
  setActiveTab: (activeTab) => {
    if (activeTab === 'journal') {
      set({ activeTab, unreadJournalCount: 0 });
      return;
    }
    set({ activeTab });
  },
  setMenuOpen: (menuOpen) => set({ menuOpen }),
  toggleMenu: () => set((s) => ({ menuOpen: !s.menuOpen })),
  openMenuTab: (tab) => {
    if (tab === 'journal') {
      set({ activeTab: tab, menuOpen: true, unreadJournalCount: 0 });
      return;
    }
    set({ activeTab: tab, menuOpen: true });
  },
  setSheetSnap: (sheetSnap) => set({ sheetSnap }),
  setCameraZone: (cameraZone) => set({ cameraZone }),

  updateSettings: (patch) => {
    const { game } = get();
    const nextSettings = {
      ...game.settings,
      ...patch,
    };
    set({
      game: {
        ...game,
        settings: nextSettings,
      },
    });
    soundEngine.syncAmbient(
      nextSettings.ambientVolume,
      nextSettings.muted,
      getAmbientToneForWorldY(lastCameraWorldY),
    );
    scheduleQuickLocalSave();
  },

  toggleMute: () => {
    const { game } = get();
    const nextMuted = !game.settings.muted;
    set({
      game: {
        ...game,
        settings: {
          ...game.settings,
          muted: nextMuted,
        },
      },
    });
    soundEngine.syncAmbient(
      game.settings.ambientVolume,
      nextMuted,
      getAmbientToneForWorldY(lastCameraWorldY),
    );
    scheduleQuickLocalSave();
  },

  resetGame: () => {
    const fresh = createInitialSlice();
    set({
      game: fresh.game,
      flow: fresh.flow,
      buyMode: 'x1',
      activeTab: 'tree',
      pendingOfflineReport: null,
      toasts: [],
      unreadJournalCount: 0,
      pollinateModalOpen: false,
      rankModalOpen: false,
      endingRitualOpen: false,
      planetArrivalBanner: null,
      lastSavedAt: null,
    });
    clearLocalSave();
    jumpListeners.forEach((listener) => listener(TRUNK_FOCUS_Y));
  },

  stepSimulation: (dtSec, nowMs) => {
    if (!Number.isFinite(dtSec) || dtSec <= 0) {
      return;
    }
    const { game, toasts, unreadJournalCount, activeTab } = get();
    const hadEvent = Boolean(game.run.activeEvent);
    const nextGame =
      dtSec >= OFFLINE_GAP_THRESHOLD_SEC
        ? calculateOfflineProgress(game, dtSec, nowMs).state
        : tick(game, dtSec, nowMs);

    const evalNow = nowMs ?? Date.now();
    if (evalNow - lastAchievementEvalMs >= ACHIEVEMENT_EVAL_INTERVAL_MS || dtSec >= OFFLINE_GAP_THRESHOLD_SEC) {
      lastAchievementEvalMs = evalNow;
      set(commitWithEvaluation(nextGame, toasts, unreadJournalCount, activeTab));
    } else {
      set({
        game: nextGame,
        flow: evaluateFlow(nextGame, true),
      });
    }

    if (!hadEvent && nextGame.run.activeEvent) {
      soundEngine.playEventSpawn(nextGame.settings.sfxVolume, nextGame.settings.muted);
      emitVisualEvent({
        type: 'eventSpawn',
        worldX: nextGame.run.activeEvent.worldX,
        worldY: nextGame.run.activeEvent.worldY,
        glow: 'starGold',
      });
    }
  },

  dismissOfflineModal: () => {
    const { game, pendingOfflineReport } = get();
    if (!pendingOfflineReport) {
      return;
    }
    set({ pendingOfflineReport: null });
    soundEngine.playMilestone(game.settings.sfxVolume, game.settings.muted);
    emitVisualEvent({
      type: 'burst',
      worldX: 0,
      worldY: getCanopyTierY(game.run.canopyTier),
      glow: 'lumen',
      count: 24,
      speed: 170,
    });
  },

  dismissToast: (id) => {
    set((s) => ({ toasts: s.toasts.filter((item) => item.id !== id) }));
  },

  markJournalRead: () => set({ unreadJournalCount: 0 }),
  setPollinateModalOpen: (open) => set({ pollinateModalOpen: open }),
  setRankModalOpen: (open) => set({ rankModalOpen: open }),

  setAccount: (session) => {
    if (session) {
      saveAccountSession(session);
    } else {
      clearAccountSession();
    }
    set({ account: session, cloudSyncStatus: session ? 'synced' : 'idle' });
  },

  logoutAccount: () => {
    clearAccountSession();
    set({ account: null, cloudSyncStatus: 'idle' });
  },

  syncCloudNow: async (options) => {
    const { game, account } = get();
    if (!account) return false;
    set({ cloudSyncStatus: 'syncing' });
    const res = await pushCloudAccountSave(account, game, options);
    if (res.ok) {
      const updated: AccountSession = { ...account, lastSyncedAt: res.updatedAt };
      set({ account: updated, cloudSyncStatus: 'synced' });
      return true;
    }
    if (res.error === 'UNAUTHORIZED') {
      clearAccountSession();
      set({ account: null, cloudSyncStatus: 'idle' });
    } else if (res.error === 'OFFLINE') {
      set({ cloudSyncStatus: 'offline' });
    } else {
      set({ cloudSyncStatus: 'idle' });
    }
    return false;
  },

  saveNow: async () => {
    const { game } = get();
    const savedAt = Date.now();
    saveLocal(game, savedAt);
    set({ lastSavedAt: savedAt });
  },

  importLoadedState: async (nextState, savedAt = Date.now()) => {
    const evaluated = evaluateAchievementsAndJournal({
      ...nextState,
      lastTickAt: savedAt,
    });
    saveLocal(evaluated.state, savedAt);
    set({
      game: evaluated.state,
      flow: evaluateFlow(evaluated.state, true),
      hydrated: true,
      lastSavedAt: savedAt,
      pendingOfflineReport: null,
      rankModalOpen: false,
      pollinateModalOpen: false,
      planetArrivalBanner: null,
      toasts: [],
      unreadJournalCount: 0,
    });
    soundEngine.playUnlock(
      evaluated.state.settings.sfxVolume,
      evaluated.state.settings.muted,
    );
    jumpListeners.forEach((listener) => listener(TRUNK_FOCUS_Y));
  },

  hydrateFromStorage: async () => {
    if (get().hydrated) {
      return;
    }
    try {
      let saved = loadLocal();
      if (!saved) {
        saved = await migrateLegacyIndexedDb();
      } else {
        // Check legacy IDB once in background only if migration flag isn't set
        void migrateLegacyIndexedDb().catch(() => {});
      }
      if (!saved) {
        set({ hydrated: true });
        return;
      }
      const nowMs = Date.now();
      const loaded = deserializeGameState(saved);
      const elapsedSec = Math.max(0, (nowMs - saved.savedAt) / 1000);

      let nextState = loaded;
      let offlineReport: OfflineProgressReport | null = null;

      if (elapsedSec >= OFFLINE_MODAL_THRESHOLD_SEC) {
        const result = calculateOfflineProgress(loaded, elapsedSec, nowMs);
        nextState = result.state;
        offlineReport = result.report;
      } else if (elapsedSec >= OFFLINE_GAP_THRESHOLD_SEC) {
        nextState = calculateOfflineProgress(loaded, elapsedSec, nowMs).state;
      } else {
        nextState = { ...loaded, lastTickAt: nowMs };
      }

      const evaluated = evaluateAchievementsAndJournal(nextState);
      set({
        game: evaluated.state,
        flow: evaluateFlow(evaluated.state, true),
        hydrated: true,
        lastSavedAt: saved.savedAt,
        pendingOfflineReport: offlineReport,
      });
    } catch {
      set({ hydrated: true });
    }
  },
}));

let loopTimer: ReturnType<typeof setInterval> | null = null;
let autosaveTimer: ReturnType<typeof setInterval> | null = null;
let cloudSyncTimer: ReturnType<typeof setInterval> | null = null;
let lastLoopMs = 0;
let visibilityHandler: (() => void) | null = null;
let pageHideHandler: (() => void) | null = null;

export function startLoop(): void {
  if (typeof window === 'undefined' || loopTimer !== null) {
    return;
  }
  lastLoopMs = Date.now();

  loopTimer = setInterval(() => {
    if (typeof document !== 'undefined' && document.hidden) {
      return;
    }
    const now = Date.now();
    const dtSec = Math.max(0.001, (now - lastLoopMs) / 1000);
    lastLoopMs = now;
    useGameStore.getState().stepSimulation(dtSec, now);
  }, SIM_TICK_INTERVAL_MS);

  autosaveTimer = setInterval(() => {
    const s = useGameStore.getState();
    if (s.hydrated) {
      void s.saveNow();
    }
  }, AUTOSAVE_INTERVAL_MS);

  cloudSyncTimer = setInterval(() => {
    const s = useGameStore.getState();
    if (s.hydrated && s.account) {
      void s.syncCloudNow();
    }
  }, CLOUD_AUTOSYNC_INTERVAL_MS);

  visibilityHandler = () => {
    if (typeof document === 'undefined') {
      return;
    }
    const store = useGameStore.getState();
    if (document.hidden) {
      if (store.hydrated) {
        saveLocal(store.game, Date.now());
        if (store.account) {
          void store.syncCloudNow({ keepalive: true });
        }
      }
      return;
    }
    const now = Date.now();
    const dtSec = (now - lastLoopMs) / 1000;
    lastLoopMs = now;
    if (dtSec >= OFFLINE_MODAL_THRESHOLD_SEC && store.hydrated) {
      const calc = calculateOfflineProgress(store.game, dtSec, now);
      const evaluated = evaluateAchievementsAndJournal(calc.state);
      useGameStore.setState({
        game: evaluated.state,
        flow: evaluateFlow(evaluated.state, true),
        pendingOfflineReport: calc.report,
      });
    } else if (dtSec > 0.25) {
      store.stepSimulation(dtSec, now);
    }
  };
  document.addEventListener('visibilitychange', visibilityHandler);

  pageHideHandler = () => {
    const store = useGameStore.getState();
    if (store.hydrated) {
      saveLocal(store.game, Date.now());
      if (store.account) {
        void store.syncCloudNow({ keepalive: true });
      }
    }
  };
  window.addEventListener('pagehide', pageHideHandler);
}

export function stopLoop(): void {
  if (loopTimer !== null) {
    clearInterval(loopTimer);
    loopTimer = null;
  }
  if (autosaveTimer !== null) {
    clearInterval(autosaveTimer);
    autosaveTimer = null;
  }
  if (cloudSyncTimer !== null) {
    clearInterval(cloudSyncTimer);
    cloudSyncTimer = null;
  }
  if (debouncedSaveTimer !== null) {
    clearTimeout(debouncedSaveTimer);
    debouncedSaveTimer = null;
  }
  if (visibilityHandler && typeof document !== 'undefined') {
    document.removeEventListener('visibilitychange', visibilityHandler);
    visibilityHandler = null;
  }
  if (pageHideHandler && typeof window !== 'undefined') {
    window.removeEventListener('pagehide', pageHideHandler);
    pageHideHandler = null;
  }
}

export function isDebugModeEnabled(): boolean {
  if (import.meta.env.DEV) {
    return true;
  }
  if (typeof window !== 'undefined') {
    return new URLSearchParams(window.location.search).get('debug') === '1';
  }
  return false;
}

if (typeof window !== 'undefined' && isDebugModeEnabled()) {
  const debugApi = {
    prepareEnding: () => useGameStore.getState().debugPrepareEnding(),
    triggerEnding: () => {
      useGameStore.getState().debugPrepareEnding();
      useGameStore.getState().openEndingRitual();
    },
    unlockEndless: () => useGameStore.getState().debugUnlockEndless(),
    grantResources: (lumen = '1e100', pollen = '1e10', cos = '1e4') => {
      useGameStore.setState((s) => {
        const next: GameState = {
          ...s.game,
          meta: {
            ...s.game.meta,
            pollen: s.game.meta.pollen.add(new Decimal(pollen)),
            pollenLifetime: s.game.meta.pollenLifetime.add(new Decimal(pollen)),
            cosmicEssence: s.game.meta.cosmicEssence.add(new Decimal(cos)),
          },
          run: {
            ...s.game.run,
            lumen: s.game.run.lumen.add(new Decimal(lumen)),
            lumenRunTotal: s.game.run.lumenRunTotal.add(new Decimal(lumen)),
          },
        };
        return { game: next, flow: evaluateFlow(next, true) };
      });
    },
    jumpToPlanet: (planetId: PlanetId) => useGameStore.getState().travelToPlanet(planetId),
  };
  (window as unknown as Record<string, unknown>).__ASTRARAIZ_DEBUG__ = debugApi;
}

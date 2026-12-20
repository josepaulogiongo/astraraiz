import {
  countUnlockedRoots,
  formatDecimal,
  getMilestoneProgress,
  getNextPlayerGoal,
  pickSmartRootId,
  previewCanopyRateGain,
  previewCanopyUpgrade,
  previewPlanetaryAwakening,
  previewPollination,
  previewRootRateGain,
  previewRootUpgrade,
  previewTrunkRateGain,
  previewTrunkUpgrade,
  type BuyMode,
} from '../../core';
import { getSkyBarrierById, getSoilBarrierById } from '../../data/barriers';
import { GUARDIANS } from '../../data/guardians';
import { getPlanetDefinition } from '../../data/planets';
import { t, type TranslationKey } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import {
  ArrowRightIcon,
  BarrierIcon,
  CanopyIcon,
  GuardianIcon,
  MenuIcon,
  PlanetEmblem,
  PollenIcon,
  RootIcon,
  SparkleIcon,
  TrunkIcon,
} from '../icons/GameIcons';

const QUICK_CYCLE_MODES: readonly BuyMode[] = ['x1', 'x10', 'nextMilestone', 'max'];

function modeShortLabel(mode: BuyMode): string {
  if (mode === 'x1') return '1×';
  if (mode === 'x10') return '10×';
  if (mode === 'x100') return '100×';
  if (mode === 'nextMilestone') return 'Meta';
  return 'Máx';
}

function nextQuickMode(current: BuyMode): BuyMode {
  const idx = QUICK_CYCLE_MODES.indexOf(current);
  if (idx === -1) return 'x1';
  return QUICK_CYCLE_MODES[(idx + 1) % QUICK_CYCLE_MODES.length]!;
}

export function QuickUpgradeDock() {
  const game = useGameStore((s) => s.game);
  const flow = useGameStore((s) => s.flow);
  const buyMode = useGameStore((s) => s.buyMode);
  const shiftHeld = useGameStore((s) => s.shiftHeld);
  const menuOpen = useGameStore((s) => s.menuOpen);
  const unreadJournalCount = useGameStore((s) => s.unreadJournalCount);

  const setBuyMode = useGameStore((s) => s.setBuyMode);
  const toggleMenu = useGameStore((s) => s.toggleMenu);
  const openMenuTab = useGameStore((s) => s.openMenuTab);
  const upgradeRoot = useGameStore((s) => s.upgradeRoot);
  const unlockRoot = useGameStore((s) => s.unlockRoot);
  const upgradeTrunk = useGameStore((s) => s.upgradeTrunk);
  const upgradeCanopy = useGameStore((s) => s.upgradeCanopy);
  const breakSoilBarrier = useGameStore((s) => s.breakSoilBarrier);
  const breakSkyBarrier = useGameStore((s) => s.breakSkyBarrier);
  const openEndingRitual = useGameStore((s) => s.openEndingRitual);

  const notation = game.settings.notation;
  const effectiveMode: BuyMode = shiftHeld ? 'max' : buyMode;
  const nowMs = game.lastTickAt || Date.now();

  // Pure-Decimal smart target root + previews
  const smartRootId = pickSmartRootId(game, effectiveMode);
  const smartRootNode = game.run.roots[smartRootId]!;
  const unlockedRootsCount = countUnlockedRoots(game);
  const rootPreview = previewRootUpgrade(game, smartRootId, effectiveMode);
  const trunkPreview = previewTrunkUpgrade(game, effectiveMode);
  const canopyPreview = previewCanopyUpgrade(game, effectiveMode);

  // Quick real rate gains for instant clarity
  const rootBuyDelta = rootPreview.count > 0 ? rootPreview.count : 1;
  const trunkBuyDelta = trunkPreview.count > 0 ? trunkPreview.count : 1;
  const canopyBuyDelta = canopyPreview.count > 0 ? canopyPreview.count : 1;

  const rootGain = previewRootRateGain(game, smartRootId, rootBuyDelta);
  const trunkGain = previewTrunkRateGain(game, trunkBuyDelta);
  const canopyGain = previewCanopyRateGain(game, canopyBuyDelta);

  const rootMilestone = getMilestoneProgress(smartRootNode.level);
  const trunkMilestone = getMilestoneProgress(game.run.trunkLevel);
  const canopyMilestone = getMilestoneProgress(game.run.canopyLevel);

  // Single unified next-goal tracker (actionable CTA or calm progress bar)
  const goal = getNextPlayerGoal(game, nowMs);
  const activePlanet = getPlanetDefinition(game.meta.activePlanetId);

  const pollPreview = previewPollination(game);
  const planetReady = previewPlanetaryAwakening(game).canAwaken;
  const affordableGuardian = GUARDIANS.some((g) => {
    if (game.meta.guardians[g.id]?.unlocked) return false;
    const planetsOk =
      !g.requiresCompletedPlanets ||
      game.meta.completedPlanets.length >= g.requiresCompletedPlanets;
    return planetsOk && game.run.lumen.gte(g.unlockCostLumen);
  });
  const menuHasAttention =
    pollPreview.canPollinate || planetReady || affordableGuardian || unreadJournalCount > 0;

  const isHarmonic = flow.isHarmonicResonance;
  const tipRoot = !isHarmonic && flow.bottleneck === 'roots';
  const tipTrunk = !isHarmonic && flow.bottleneck === 'trunk';
  const tipCanopy = !isHarmonic && flow.bottleneck === 'canopy';

  const rootCost = rootPreview.count > 0 ? rootPreview.totalCost : rootPreview.nextSingleCost;
  const trunkCost = trunkPreview.count > 0 ? trunkPreview.totalCost : trunkPreview.nextSingleCost;
  const canopyCost =
    canopyPreview.count > 0 ? canopyPreview.totalCost : canopyPreview.nextSingleCost;

  const renderContextualGoal = () => {
    if (goal.kind === 'ending') {
      return (
        <button
          type="button"
          onClick={openEndingRitual}
          className="min-h-[36px] rounded-full game-btn-gold px-4 py-1 text-xs font-extrabold flex items-center gap-1.5 shadow-md cursor-pointer"
        >
          <SparkleIcon size={14} />
          <span>Despertar Núcleo Estelar</span>
        </button>
      );
    }
    if (goal.kind === 'planet_awaken') {
      return (
        <button
          type="button"
          onClick={() => openMenuTab('planets')}
          className="min-h-[36px] rounded-full game-btn-cosmic px-4 py-1 text-xs font-extrabold flex items-center gap-1.5 shadow-md cursor-pointer tabular-nums"
        >
          <PlanetEmblem id={activePlanet.id} size={14} />
          <span>
            Despertar {t(activePlanet.nameKey as TranslationKey)}
            {goal.amount ? ` (+${formatDecimal(goal.amount, notation)} COS)` : ''}
          </span>
        </button>
      );
    }
    if (goal.kind === 'sky_barrier' && goal.id !== undefined) {
      const def = getSkyBarrierById(goal.id);
      return (
        <button
          type="button"
          onClick={() => breakSkyBarrier(goal.id!)}
          className="min-h-[36px] rounded-full game-btn-gold px-4 py-1 text-xs font-extrabold flex items-center gap-1.5 shadow-md cursor-pointer"
        >
          <BarrierIcon size={14} />
          <span>Subir Copa · {def ? t(def.nameKey) : `Camada ${goal.id + 1}`}</span>
        </button>
      );
    }
    if (goal.kind === 'soil_barrier' && goal.id !== undefined) {
      const def = getSoilBarrierById(goal.id);
      return (
        <button
          type="button"
          onClick={() => breakSoilBarrier(goal.id!)}
          className="min-h-[36px] rounded-full game-btn-gold px-4 py-1 text-xs font-extrabold flex items-center gap-1.5 shadow-md cursor-pointer"
        >
          <BarrierIcon size={14} />
          <span>Romper Solo · {def ? t(def.nameKey) : `Barreira ${goal.id}`}</span>
        </button>
      );
    }
    if (goal.kind === 'unlock_root' && goal.id !== undefined && goal.amount) {
      return (
        <button
          type="button"
          onClick={() => unlockRoot(goal.id!)}
          className="min-h-[36px] rounded-full game-btn-primary px-4 py-1 text-xs font-extrabold flex items-center gap-1.5 shadow-md cursor-pointer tabular-nums"
        >
          <RootIcon size={14} />
          <span>
            Nova Raiz #{goal.id} · {formatDecimal(goal.amount, notation)} LM
          </span>
        </button>
      );
    }
    if (goal.kind === 'pollinate' && goal.amount) {
      return (
        <button
          type="button"
          onClick={() => openMenuTab('mutations')}
          className="min-h-[34px] rounded-full game-btn-pollen px-3.5 py-1 text-xs font-extrabold flex items-center gap-1.5 shadow-md cursor-pointer tabular-nums"
        >
          <PollenIcon size={13} />
          <span>Polinizar (+{formatDecimal(goal.amount, notation)} Pólen)</span>
        </button>
      );
    }
    if (goal.kind === 'guardian') {
      return (
        <button
          type="button"
          onClick={() => openMenuTab('guardians')}
          className="min-h-[34px] rounded-full game-btn-cosmic px-3.5 py-1 text-xs font-extrabold flex items-center gap-1.5 shadow-md cursor-pointer"
        >
          <GuardianIcon size={13} />
          <span>Novo Guardião disponível!</span>
        </button>
      );
    }

    // Calm clickable progress hint toward the immediate next milestone!
    const pct = Math.max(0, Math.min(99, Math.round(goal.progress * 100)));
    let label = '';
    if (goal.kind === 'progress_root' && goal.id !== undefined && goal.targetAmount) {
      label = `Meta: Raiz #${goal.id} (${formatDecimal(goal.targetAmount, notation)} LM)`;
    } else if (goal.kind === 'progress_sky' && goal.id !== undefined) {
      const def = getSkyBarrierById(goal.id);
      label = `Meta: ${def ? t(def.nameKey) : 'Subir Copa'} (${
        goal.targetAmount ? `${formatDecimal(goal.targetAmount, notation)} LM` : `${pct}%`
      })`;
    } else if (goal.kind === 'progress_soil' && goal.id !== undefined) {
      const def = getSoilBarrierById(goal.id);
      label = `Meta: ${def ? t(def.nameKey) : 'Romper Solo'} (${
        goal.targetAmount ? `${formatDecimal(goal.targetAmount, notation)} LM` : `${pct}%`
      })`;
    } else if (goal.kind === 'progress_planet') {
      label = `Meta: Despertar ${t(activePlanet.nameKey as TranslationKey)} (${pct}%)`;
    } else {
      return null;
    }

    return (
      <button
        type="button"
        onClick={() => openMenuTab(goal.targetTab)}
        className="rounded-full border border-[#CFC2AD]/90 bg-[#FCF9F2]/94 hover:bg-[#FCF9F2] px-3 py-1 text-[10.5px] font-bold text-ink-muted hover:text-ink flex items-center gap-2 shadow-xs cursor-pointer transition tabular-nums"
        title="Clique para ver detalhes desta meta"
      >
        <span className="truncate max-w-[230px] sm:max-w-[340px]">{label}</span>
        <span className="w-12 h-1.5 rounded-full bg-well overflow-hidden shrink-0">
          <span
            className="block h-full rounded-full bg-sap transition-[width] duration-200"
            style={{ width: `${Math.max(5, pct)}%` }}
          />
        </span>
        <span className="text-[10px] font-extrabold text-sap shrink-0">{pct}%</span>
      </button>
    );
  };

  return (
    <div className="pointer-events-none flex flex-col items-center gap-1.5 sm:gap-2 w-full max-w-[700px] mx-auto px-2 sm:px-3 pl-safe pr-safe pb-safe select-none">
      {/* Contextual Next-Goal Action / Progress Pill */}
      <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5">
        {renderContextualGoal()}
      </div>

      {/* Main Floating Quick-Upgrade Dock */}
      <div className="pointer-events-auto w-full rounded-2xl border border-[#CFC2AD]/90 bg-[#FCF9F2]/97 shadow-[0_8px_28px_rgba(18,14,10,0.28)] p-1.5 sm:p-2">
        <div className="flex flex-col sm:flex-row items-stretch gap-1.5 sm:gap-2">
          {/* The 3 Core Upgrade Buttons: Raiz -> Tronco -> Copa */}
          <div className="flex-1 min-w-0 grid grid-cols-3 sm:grid-cols-[1fr_auto_1fr_auto_1fr] items-stretch gap-1 sm:gap-1.5">
            {/* 1. RAIZ */}
            <button
              type="button"
              onClick={() => upgradeRoot(smartRootId)}
              disabled={!rootPreview.canAfford}
              title={`Evoluir Raiz #${smartRootId} (+${formatDecimal(rootGain, notation)}/s seiva · próximo marco Nv ${rootMilestone.next})`}
              className={`relative min-w-0 rounded-xl px-1.5 sm:px-2.5 pt-2 pb-2 sm:pt-2 sm:pb-2.5 text-left flex flex-col justify-between gap-1 min-h-[66px] sm:min-h-[70px] transition tabular-nums ${
                rootPreview.canAfford
                  ? tipRoot
                    ? 'bg-[#E5F4EC] border-2 border-sap shadow-xs hover:bg-[#D8EDE2] active:translate-y-[1px] cursor-pointer'
                    : 'bg-card border border-line hover:bg-parchment hover:border-sap/60 active:translate-y-[1px] cursor-pointer'
                  : tipRoot
                    ? 'bg-parchment/85 border-2 border-sap/45 opacity-80 cursor-not-allowed'
                    : 'bg-parchment/75 border border-line/70 opacity-70 cursor-not-allowed'
              }`}
            >
              {tipRoot && (
                <span className="absolute -top-2.5 left-1.5 sm:left-2 z-10 rounded-full bg-sap text-white px-1.5 py-[1px] text-[8.5px] sm:text-[9px] font-extrabold uppercase tracking-wide shadow-xs leading-tight">
                  Melhorar
                </span>
              )}
              <div className="flex items-center justify-between gap-0.5 sm:gap-1 w-full min-w-0">
                <span className="flex items-center gap-1 min-w-0">
                  <span className="w-4.5 h-4.5 sm:w-5 sm:h-5 rounded-md bg-sap-soft text-sap flex items-center justify-center shrink-0">
                    <RootIcon size={11} />
                  </span>
                  <span className="text-[10.5px] sm:text-xs font-extrabold text-ink truncate">
                    {unlockedRootsCount > 1 ? `Raiz #${smartRootId}` : 'Raiz'}
                  </span>
                </span>
                <span className="text-[9.5px] sm:text-[10px] font-bold text-ink-soft shrink-0">
                  Nv {smartRootNode.level}
                </span>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-0 sm:gap-1 w-full min-w-0 pt-0.5">
                <span className="text-[9.5px] sm:text-[10px] font-bold text-sap whitespace-nowrap truncate">
                  +{formatDecimal(rootGain, notation)}/s
                </span>
                <span
                  className={`text-[10.5px] sm:text-xs font-extrabold shrink-0 whitespace-nowrap ${
                    rootPreview.canAfford ? 'text-sap' : 'text-ink-soft'
                  }`}
                >
                  {formatDecimal(rootCost, notation)} LM
                </span>
              </div>

              {/* Subtle bottom milestone progress hairline (clipped inside its own rounded layer) */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 overflow-hidden rounded-[10px]"
              >
                <span className="absolute left-0 right-0 bottom-0 h-[3px] bg-well/80">
                  <span
                    className="block h-full bg-sap/80 transition-[width] duration-150"
                    style={{ width: `${Math.max(4, Math.round(rootMilestone.ratio * 100))}%` }}
                  />
                </span>
              </span>
            </button>

            <div className="hidden sm:flex items-center justify-center text-ink-soft/60">
              <ArrowRightIcon size={12} />
            </div>

            {/* 2. TRONCO */}
            <button
              type="button"
              onClick={upgradeTrunk}
              disabled={!trunkPreview.canAfford}
              title={`Evoluir Tronco (+${formatDecimal(trunkGain, notation)}/s fluxo · próximo marco Nv ${trunkMilestone.next})`}
              className={`relative min-w-0 rounded-xl px-1.5 sm:px-2.5 pt-2 pb-2 sm:pt-2 sm:pb-2.5 text-left flex flex-col justify-between gap-1 min-h-[66px] sm:min-h-[70px] transition tabular-nums ${
                trunkPreview.canAfford
                  ? tipTrunk
                    ? 'bg-[#FFF5E7] border-2 border-alert shadow-xs hover:bg-[#FDEBD2] active:translate-y-[1px] cursor-pointer'
                    : 'bg-card border border-line hover:bg-parchment hover:border-dew/60 active:translate-y-[1px] cursor-pointer'
                  : tipTrunk
                    ? 'bg-parchment/85 border-2 border-alert/45 opacity-80 cursor-not-allowed'
                    : 'bg-parchment/75 border border-line/70 opacity-70 cursor-not-allowed'
              }`}
            >
              {tipTrunk && (
                <span className="absolute -top-2.5 left-1.5 sm:left-2 z-10 rounded-full bg-alert text-white px-1.5 py-[1px] text-[8.5px] sm:text-[9px] font-extrabold uppercase tracking-wide shadow-xs leading-tight">
                  Melhorar
                </span>
              )}
              <div className="flex items-center justify-between gap-0.5 sm:gap-1 w-full min-w-0">
                <span className="flex items-center gap-1 min-w-0">
                  <span className="w-4.5 h-4.5 sm:w-5 sm:h-5 rounded-md bg-dew-soft text-dew flex items-center justify-center shrink-0">
                    <TrunkIcon size={11} />
                  </span>
                  <span className="text-[10.5px] sm:text-xs font-extrabold text-ink truncate">
                    Tronco
                  </span>
                </span>
                <span className="text-[9.5px] sm:text-[10px] font-bold text-ink-soft shrink-0">
                  Nv {game.run.trunkLevel}
                </span>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-0 sm:gap-1 w-full min-w-0 pt-0.5">
                <span className="text-[9.5px] sm:text-[10px] font-bold text-dew whitespace-nowrap truncate">
                  +{formatDecimal(trunkGain, notation)}/s
                </span>
                <span
                  className={`text-[10.5px] sm:text-xs font-extrabold shrink-0 whitespace-nowrap ${
                    trunkPreview.canAfford ? 'text-ink' : 'text-ink-soft'
                  }`}
                >
                  {formatDecimal(trunkCost, notation)} LM
                </span>
              </div>

              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 overflow-hidden rounded-[10px]"
              >
                <span className="absolute left-0 right-0 bottom-0 h-[3px] bg-well/80">
                  <span
                    className="block h-full bg-dew/80 transition-[width] duration-150"
                    style={{ width: `${Math.max(4, Math.round(trunkMilestone.ratio * 100))}%` }}
                  />
                </span>
              </span>
            </button>

            <div className="hidden sm:flex items-center justify-center text-ink-soft/60">
              <ArrowRightIcon size={12} />
            </div>

            {/* 3. COPA */}
            <button
              type="button"
              onClick={upgradeCanopy}
              disabled={!canopyPreview.canAfford}
              title={`Evoluir Copa (+${formatDecimal(canopyGain, notation)}/s conversão · próximo marco Nv ${canopyMilestone.next})`}
              className={`relative min-w-0 rounded-xl px-1.5 sm:px-2.5 pt-2 pb-2 sm:pt-2 sm:pb-2.5 text-left flex flex-col justify-between gap-1 min-h-[66px] sm:min-h-[70px] transition tabular-nums ${
                canopyPreview.canAfford
                  ? tipCanopy
                    ? 'bg-[#FDF4DF] border-2 border-lumen shadow-xs hover:bg-[#FAEAC4] active:translate-y-[1px] cursor-pointer'
                    : 'bg-card border border-line hover:bg-parchment hover:border-lumen/60 active:translate-y-[1px] cursor-pointer'
                  : tipCanopy
                    ? 'bg-parchment/85 border-2 border-lumen/45 opacity-80 cursor-not-allowed'
                    : 'bg-parchment/75 border border-line/70 opacity-70 cursor-not-allowed'
              }`}
            >
              {tipCanopy && (
                <span className="absolute -top-2.5 left-1.5 sm:left-2 z-10 rounded-full bg-lumen text-white px-1.5 py-[1px] text-[8.5px] sm:text-[9px] font-extrabold uppercase tracking-wide shadow-xs leading-tight">
                  Melhorar
                </span>
              )}
              <div className="flex items-center justify-between gap-0.5 sm:gap-1 w-full min-w-0">
                <span className="flex items-center gap-1 min-w-0">
                  <span className="w-4.5 h-4.5 sm:w-5 sm:h-5 rounded-md bg-lumen-soft text-lumen flex items-center justify-center shrink-0">
                    <CanopyIcon size={11} />
                  </span>
                  <span className="text-[10.5px] sm:text-xs font-extrabold text-ink truncate">
                    Copa
                  </span>
                </span>
                <span className="text-[9.5px] sm:text-[10px] font-bold text-ink-soft shrink-0">
                  Nv {game.run.canopyLevel}
                </span>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-0 sm:gap-1 w-full min-w-0 pt-0.5">
                <span className="text-[9.5px] sm:text-[10px] font-bold text-lumen whitespace-nowrap truncate">
                  +{formatDecimal(canopyGain, notation)}/s
                </span>
                <span
                  className={`text-[10.5px] sm:text-xs font-extrabold shrink-0 whitespace-nowrap ${
                    canopyPreview.canAfford ? 'text-lumen' : 'text-ink-soft'
                  }`}
                >
                  {formatDecimal(canopyCost, notation)} LM
                </span>
              </div>

              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 overflow-hidden rounded-[10px]"
              >
                <span className="absolute left-0 right-0 bottom-0 h-[3px] bg-well/80">
                  <span
                    className="block h-full bg-lumen-bright/90 transition-[width] duration-150"
                    style={{ width: `${Math.max(4, Math.round(canopyMilestone.ratio * 100))}%` }}
                  />
                </span>
              </span>
            </button>
          </div>

          {/* Right compact controls: Buy Multiplier Cycle (1× / 10× / Meta / Máx) + Menu Toggle */}
          <div className="flex sm:flex-col items-stretch justify-between gap-1.5 shrink-0 sm:w-[76px]">
            <button
              type="button"
              onClick={() => setBuyMode(nextQuickMode(buyMode))}
              title="Trocar quantidade de compra (1× / 10× / Meta / Máx)"
              className={`flex-1 sm:flex-none min-h-[34px] sm:min-h-[31px] rounded-lg border px-2.5 text-[11px] font-extrabold tabular-nums transition cursor-pointer flex items-center justify-center gap-1 ${
                shiftHeld
                  ? 'border-lumen bg-lumen text-white'
                  : 'border-line bg-well/80 text-ink hover:bg-well'
              }`}
            >
              <span className="sm:hidden text-[10px] font-semibold text-ink-muted">Comprar:</span>
              <span>{modeShortLabel(effectiveMode)}</span>
            </button>

            <button
              type="button"
              onClick={toggleMenu}
              aria-expanded={menuOpen}
              aria-label={menuOpen ? 'Fechar menu' : 'Abrir menu completo'}
              className={`relative flex-1 sm:flex-none min-h-[34px] sm:min-h-[33px] rounded-lg px-2.5 text-[11px] font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                menuOpen ? 'game-btn-primary' : 'game-btn-secondary'
              }`}
            >
              <MenuIcon size={14} />
              <span>Menu</span>
              {menuHasAttention && !menuOpen && (
                <span
                  className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-pollen ring-2 ring-card"
                  aria-hidden="true"
                />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

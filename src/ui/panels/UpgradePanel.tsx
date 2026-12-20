import { useState, type ReactNode } from 'react';
import {
  canTriggerTrueEnding,
  countUnlockedRoots,
  findNextLockedRootId,
  formatDecimal,
  getActivePlanetModifiers,
  getEffectiveRootProduction,
  getEffectiveRootUnlockCost,
  getEterPhase,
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
  type PlanetId,
} from '../../core';
import { getSoilBarrierForRoot, SKY_BARRIERS } from '../../data/barriers';
import { BIOMES, getBiomeById, MAX_ROOT_NODE, ROOT_NODES_META } from '../../data/biomes';
import { CANOPY_TIERS, getCanopyTierMeta, MAX_CANOPY_TIER } from '../../data/canopy';
import { getPlanetDefinition, PLANETS } from '../../data/planets';
import { t, type TranslationKey } from '../../i18n';
import { getPlanetVisualTheme } from '../../render/PlanetThemes';
import { isDebugModeEnabled, useGameStore } from '../../store/useGameStore';
import { BarrierCard } from '../components/BarrierCard';
import { BuyModeToggle } from '../components/BuyModeToggle';
import { MilestoneBar } from '../components/MilestoneBar';
import { usePwaInstall } from '../hooks/usePwaInstall';
import { getPlanetQuickTraitChips } from '../hud/PlanetArrivalBanner';
import {
  ArrowRightIcon,
  CanopyIcon,
  CheckIcon,
  ChevronDownIcon,
  CosmosIcon,
  GuardianIcon,
  JournalIcon,
  LockIcon,
  PlanetEmblem,
  PollenIcon,
  PulseIcon,
  ResonanceIcon,
  RootIcon,
  SaveIcon,
  SettingsIcon,
  SmartphoneIcon,
  SparkleIcon,
  TreeIcon,
  TrunkIcon,
} from '../icons/GameIcons';
import { GuardiansPanel } from './GuardiansPanel';
import { JournalAchievementsPanel } from './JournalAchievementsPanel';
import { MutationsPanel } from './MutationsPanel';
import { PlanetsPanel } from './PlanetsPanel';

function ToggleSwitch({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border transition-colors ${
        checked ? 'bg-sap border-[#1E523A]' : 'bg-well border-line-strong'
      }`}
    >
      <span
        className={`pointer-events-none inline-block h-4.5 w-4.5 transform rounded-full bg-card shadow-xs transition-transform mt-[2px] ${
          checked ? 'translate-x-[21px]' : 'translate-x-[2px]'
        }`}
      />
    </button>
  );
}

function ActivePlanetStrip() {
  const game = useGameStore((s) => s.game);
  const setActiveTab = useGameStore((s) => s.setActiveTab);
  const planet = getPlanetDefinition(game.meta.activePlanetId);
  const theme = getPlanetVisualTheme(game);
  const eterPhase = game.meta.activePlanetId === 'eter' ? getEterPhase(game) : null;
  const chips = getPlanetQuickTraitChips(planet.id, eterPhase?.phase);

  return (
    <button
      type="button"
      onClick={() => setActiveTab('planets')}
      className="w-full rounded-xl border px-3 py-2 text-left flex items-center justify-between gap-2 transition hover:brightness-97 cursor-pointer"
      style={{
        backgroundColor: theme.badgeBg,
        borderColor: `${theme.badgeBorder}55`,
      }}
      title="Abrir Mapa Galáctico e Planetas"
    >
      <div className="flex items-center gap-2 min-w-0">
        <span
          className="w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 bg-card/85"
          style={{ borderColor: `${theme.badgeBorder}55`, color: theme.badgeText }}
        >
          <PlanetEmblem id={planet.id} size={15} />
        </span>
        <div className="min-w-0">
          <div className="text-[11px] font-extrabold truncate" style={{ color: theme.badgeText }}>
            {t(planet.nameKey as TranslationKey)} · Planeta {planet.order}/5
          </div>
          <div className="text-[10px] font-semibold text-ink-muted truncate">
            {chips.join(' · ')}
          </div>
        </div>
      </div>
      <span
        className="text-[10px] font-extrabold shrink-0 px-2 py-0.5 rounded-md bg-card/80 border"
        style={{ borderColor: `${theme.badgeBorder}44`, color: theme.badgeText }}
      >
        Mapa →
      </span>
    </button>
  );
}

/** Ultra-clean single-strip 3-step summary with live Harmony proximity feedback */
function CompactFlowStrip() {
  const game = useGameStore((s) => s.game);
  const flow = useGameStore((s) => s.flow);
  const notation = game.settings.notation;
  const requestCameraJump = useGameStore((s) => s.requestCameraJump);
  const bonusPct = Math.round(flow.harmonicMultiplier.sub(1).mul(100).toNumber());
  const tolerancePct = Math.round(getActivePlanetModifiers(game).harmonicTolerance * 100);
  const spreadPct = Math.round(flow.delta * 100);

  const pillTone = (sector: 'roots' | 'trunk' | 'canopy') => {
    if (flow.isHarmonicResonance) return 'border-lumen/45 bg-lumen-soft/80 text-ink';
    if (flow.bottleneck === sector) {
      if (sector === 'trunk') return 'border-alert bg-alert-soft text-ink';
      if (sector === 'canopy') return 'border-dew bg-dew-soft text-ink';
      return 'border-sap bg-sap-soft text-ink';
    }
    return 'border-line bg-card text-ink-muted hover:text-ink';
  };

  return (
    <div className="space-y-1.5">
      <div className="grid grid-cols-[1fr_auto_1fr_auto_1fr] items-center gap-1 text-center tabular-nums">
        <button
          type="button"
          onClick={() => requestCameraJump('roots')}
          className={`rounded-lg border px-1.5 py-1.5 transition cursor-pointer ${pillTone('roots')}`}
          title="Ver Raízes"
        >
          <div className="text-[9.5px] font-bold uppercase text-sap">Raízes</div>
          <div className="text-[11px] font-extrabold text-ink">
            {formatDecimal(flow.rootRate, notation)}/s
          </div>
        </button>

        <ArrowRightIcon size={11} className="text-ink-soft shrink-0" />

        <button
          type="button"
          onClick={() => requestCameraJump('trunk')}
          className={`rounded-lg border px-1.5 py-1.5 transition cursor-pointer ${pillTone('trunk')}`}
          title="Ver Tronco"
        >
          <div className="text-[9.5px] font-bold uppercase text-dew">Tronco</div>
          <div className="text-[11px] font-extrabold text-ink">
            {formatDecimal(flow.trunkRate, notation)}/s
          </div>
        </button>

        <ArrowRightIcon size={11} className="text-ink-soft shrink-0" />

        <button
          type="button"
          onClick={() => requestCameraJump('canopy')}
          className={`rounded-lg border px-1.5 py-1.5 transition cursor-pointer ${pillTone('canopy')}`}
          title="Ver Copa"
        >
          <div className="text-[9.5px] font-bold uppercase text-lumen">Copa</div>
          <div className="text-[11px] font-extrabold text-ink">
            {formatDecimal(flow.canopyRate, notation)}/s
          </div>
        </button>
      </div>

      {flow.isHarmonicResonance ? (
        <div className="rounded-lg bg-lumen-soft/80 border border-lumen/30 px-2.5 py-1 text-[11px] font-bold text-lumen flex items-center justify-center gap-1.5">
          <ResonanceIcon size={13} />
          <span>Harmonia ativa · +{bonusPct}% Luz</span>
        </div>
      ) : (
        <div className="rounded-lg bg-well/65 border border-line/70 px-2.5 py-1 text-[10.5px] font-semibold text-ink-muted flex items-center justify-between gap-2 tabular-nums">
          <span>
            Diferença atual: <strong className="text-ink">{spreadPct}%</strong>
          </span>
          <span>Meta Harmonia: ≤{tolerancePct}%</span>
        </div>
      )}
    </div>
  );
}

function TrunkUpgradeCard() {
  const game = useGameStore((s) => s.game);
  const flow = useGameStore((s) => s.flow);
  const buyMode = useGameStore((s) => s.buyMode);
  const shiftHeld = useGameStore((s) => s.shiftHeld);
  const upgradeTrunk = useGameStore((s) => s.upgradeTrunk);
  const pulseTrunk = useGameStore((s) => s.pulseTrunk);
  const requestCameraJump = useGameStore((s) => s.requestCameraJump);

  const effectiveMode: BuyMode = shiftHeld ? 'max' : buyMode;
  const preview = previewTrunkUpgrade(game, effectiveMode);
  const isBottleneck = !flow.isHarmonicResonance && flow.bottleneck === 'trunk';
  const notation = game.settings.notation;
  const canPulse = game.run.rawSapBuffer.gt(0);
  const buyDelta = preview.count > 0 ? preview.count : 1;
  const gainDelta = previewTrunkRateGain(game, buyDelta);

  return (
    <div
      className={`game-card rounded-xl p-3 space-y-2 transition ${
        isBottleneck ? 'border-alert ring-1 ring-alert/30 bg-[#FFFBF5]' : ''
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => requestCameraJump('trunk')}
          className="flex items-center gap-1.5 min-w-0 cursor-pointer group"
        >
          <span className="w-6 h-6 rounded-md bg-dew-soft text-dew flex items-center justify-center shrink-0">
            <TrunkIcon size={13} />
          </span>
          <span className="text-xs font-extrabold text-ink group-hover:text-sap transition">
            Tronco
          </span>
          <span className="rounded bg-well border border-line px-1.5 py-0.5 text-[10px] font-bold text-ink tabular-nums">
            Nv {game.run.trunkLevel}
          </span>
          {isBottleneck && (
            <span className="rounded bg-alert-soft border border-alert/40 px-1.5 py-0.5 text-[9.5px] font-extrabold text-alert uppercase">
              Melhorar
            </span>
          )}
        </button>

        <span className="text-xs font-extrabold text-dew tabular-nums shrink-0">
          {formatDecimal(flow.trunkRate, notation)}/s
        </span>
      </div>

      <MilestoneBar level={game.run.trunkLevel} accentClass={isBottleneck ? 'bg-alert' : 'bg-dew'} />

      <div className="flex gap-1.5">
        <button
          type="button"
          onClick={pulseTrunk}
          disabled={!canPulse}
          title={canPulse ? 'Subir seiva agora' : 'Sem seiva acumulada no solo'}
          className={`min-h-[40px] px-2.5 rounded-xl text-xs font-bold flex items-center gap-1 shrink-0 ${
            canPulse ? 'game-btn-secondary cursor-pointer' : 'game-btn-disabled'
          }`}
        >
          <PulseIcon size={13} />
        </button>

        <button
          type="button"
          onClick={upgradeTrunk}
          disabled={!preview.canAfford}
          className={`flex-1 min-h-[40px] rounded-xl px-3 text-left flex items-center justify-between gap-2 tabular-nums ${
            preview.canAfford ? 'game-btn-primary cursor-pointer' : 'game-btn-disabled'
          }`}
        >
          <div className="leading-tight">
            <span className="text-xs font-bold">Evoluir +{buyDelta}</span>
            {gainDelta.gt(0) && (
              <span className="text-[10px] font-semibold opacity-90 ml-1.5">
                +{formatDecimal(gainDelta, notation)}/s
              </span>
            )}
          </div>
          <span className="text-xs font-extrabold shrink-0">
            {formatDecimal(preview.count > 0 ? preview.totalCost : preview.nextSingleCost, notation)}{' '}
            LM
          </span>
        </button>
      </div>
    </div>
  );
}

function CanopyUpgradeCard({ showTierUpgrade }: { showTierUpgrade: boolean }) {
  const game = useGameStore((s) => s.game);
  const flow = useGameStore((s) => s.flow);
  const buyMode = useGameStore((s) => s.buyMode);
  const shiftHeld = useGameStore((s) => s.shiftHeld);
  const upgradeCanopy = useGameStore((s) => s.upgradeCanopy);
  const pulseCanopy = useGameStore((s) => s.pulseCanopy);
  const requestCameraJump = useGameStore((s) => s.requestCameraJump);

  const effectiveMode: BuyMode = shiftHeld ? 'max' : buyMode;
  const preview = previewCanopyUpgrade(game, effectiveMode);
  const isBottleneck = !flow.isHarmonicResonance && flow.bottleneck === 'canopy';
  const notation = game.settings.notation;
  const currentTierMeta = getCanopyTierMeta(game.run.canopyTier);
  const canPulse = game.run.canopySapBuffer.gt(0);
  const buyDelta = preview.count > 0 ? preview.count : 1;
  const gainDelta = previewCanopyRateGain(game, buyDelta);

  const nextSkyBarrier =
    game.run.canopyTier < MAX_CANOPY_TIER
      ? SKY_BARRIERS.find((b) => b.gatesCanopyTier === game.run.canopyTier + 1)
      : undefined;

  return (
    <div className="space-y-2.5">
      <div
        className={`game-card rounded-xl p-3 space-y-2 transition ${
          isBottleneck ? 'border-dew ring-1 ring-dew/30 bg-[#F7FBFE]' : ''
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => requestCameraJump('canopy')}
            className="flex items-center gap-1.5 min-w-0 cursor-pointer group"
          >
            <span className="w-6 h-6 rounded-md bg-lumen-soft text-lumen flex items-center justify-center shrink-0">
              <CanopyIcon size={13} />
            </span>
            <div className="text-left min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-xs font-extrabold text-ink group-hover:text-lumen transition">
                  Copa · {t(currentTierMeta.nameKey)}
                </span>
                <span className="rounded bg-well border border-line px-1.5 py-0.5 text-[10px] font-bold text-ink tabular-nums">
                  Nv {game.run.canopyLevel}
                </span>
                {isBottleneck && (
                  <span className="rounded bg-dew-soft border border-dew/40 px-1.5 py-0.5 text-[9.5px] font-extrabold text-dew uppercase">
                    Melhorar
                  </span>
                )}
              </div>
            </div>
          </button>

          <span className="text-xs font-extrabold text-lumen tabular-nums shrink-0">
            {formatDecimal(flow.canopyRate, notation)}/s
          </span>
        </div>

        <MilestoneBar
          level={game.run.canopyLevel}
          accentClass={isBottleneck ? 'bg-dew' : 'bg-lumen-bright'}
        />

        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={pulseCanopy}
            disabled={!canPulse}
            title={canPulse ? 'Colher Luz agora' : 'Sem seiva acumulada na copa'}
            className={`min-h-[40px] px-2.5 rounded-xl text-xs font-bold flex items-center gap-1 shrink-0 ${
              canPulse ? 'game-btn-secondary cursor-pointer' : 'game-btn-disabled'
            }`}
          >
            <PulseIcon size={13} />
          </button>

          <button
            type="button"
            onClick={upgradeCanopy}
            disabled={!preview.canAfford}
            className={`flex-1 min-h-[40px] rounded-xl px-3 text-left flex items-center justify-between gap-2 tabular-nums ${
              preview.canAfford ? 'game-btn-gold cursor-pointer' : 'game-btn-disabled'
            }`}
          >
            <div className="leading-tight">
              <span className="text-xs font-bold">Evoluir +{buyDelta}</span>
              {gainDelta.gt(0) && (
                <span className="text-[10px] font-semibold opacity-95 ml-1.5">
                  +{formatDecimal(gainDelta, notation)}/s
                </span>
              )}
            </div>
            <span className="text-xs font-extrabold shrink-0">
              {formatDecimal(preview.count > 0 ? preview.totalCost : preview.nextSingleCost, notation)}{' '}
              LM
            </span>
          </button>
        </div>
      </div>

      {showTierUpgrade && nextSkyBarrier && <BarrierCard kind="sky" id={nextSkyBarrier.id} />}

      {showTierUpgrade && game.run.canopyTier >= MAX_CANOPY_TIER && (
        <div className="rounded-xl border border-lumen/35 bg-lumen-soft px-3 py-2 text-xs font-semibold text-lumen">
          {t('panel.allCanopyComplete')}
        </div>
      )}
    </div>
  );
}

function RootNodeCard({
  rootId,
  highlightRecommended = false,
}: {
  rootId: number;
  highlightRecommended?: boolean;
}) {
  const game = useGameStore((s) => s.game);
  const flow = useGameStore((s) => s.flow);
  const buyMode = useGameStore((s) => s.buyMode);
  const shiftHeld = useGameStore((s) => s.shiftHeld);
  const unlockRoot = useGameStore((s) => s.unlockRoot);
  const upgradeRoot = useGameStore((s) => s.upgradeRoot);
  const pulseRoot = useGameStore((s) => s.pulseRoot);
  const requestCameraJump = useGameStore((s) => s.requestCameraJump);

  const meta = ROOT_NODES_META.find((n) => n.id === rootId);
  const node = game.run.roots[rootId];
  if (!meta || !node) {
    return null;
  }

  const prevUnlocked = rootId === 1 || Boolean(game.run.roots[rootId - 1]?.unlocked);
  const biome = getBiomeById(meta.biomeId);
  const notation = game.settings.notation;
  const effectiveMode: BuyMode = shiftHeld ? 'max' : buyMode;
  const isRootsBottleneck = !flow.isHarmonicResonance && flow.bottleneck === 'roots';
  const showHighlight = isRootsBottleneck && highlightRecommended;
  const soilBarrier = getSoilBarrierForRoot(rootId);
  const barrierBlocked =
    soilBarrier !== undefined && !game.run.brokenSoilBarriers.includes(soilBarrier.id);

  if (!node.unlocked) {
    const unlockCost = getEffectiveRootUnlockCost(game, rootId);
    const canAfford = prevUnlocked && !barrierBlocked && game.run.lumen.gte(unlockCost);

    return (
      <div className="rounded-xl border border-dashed border-line-strong bg-parchment/80 p-2.5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="text-xs font-bold text-ink flex items-center gap-1.5 min-w-0">
            <LockIcon size={12} className="text-ink-soft shrink-0" />
            <span className="truncate">
              Raiz #{rootId} · {t(meta.nameKey)}
            </span>
          </div>
          <span className="text-[10px] font-semibold text-ink-soft shrink-0">
            {meta.depthMeters}m
          </span>
        </div>

        <button
          type="button"
          onClick={() => unlockRoot(rootId)}
          disabled={!canAfford}
          className={`w-full min-h-[38px] rounded-xl px-3 flex items-center justify-between text-xs font-bold tabular-nums ${
            canAfford ? 'game-btn-primary cursor-pointer' : 'game-btn-disabled'
          }`}
        >
          <span className="truncate pr-2">
            {barrierBlocked && soilBarrier
              ? t('barriers.soilLockedHint', { name: t(soilBarrier.nameKey) })
              : prevUnlocked
                ? 'Desbloquear raiz'
                : 'Bloqueada'}
          </span>
          <span className="shrink-0 font-extrabold">{formatDecimal(unlockCost, notation)} LM</span>
        </button>
      </div>
    );
  }

  const preview = previewRootUpgrade(game, rootId, effectiveMode);
  const nodeProd = getEffectiveRootProduction(game, rootId, true);
  const sharePct = flow.rootRate.gt(0)
    ? Math.min(100, Math.round(nodeProd.div(flow.rootRate).mul(100).toNumber()))
    : 0;
  const buyDelta = preview.count > 0 ? preview.count : 1;
  const gainDelta = previewRootRateGain(game, rootId, buyDelta);

  return (
    <div
      className={`game-card rounded-xl p-3 space-y-2 transition ${
        showHighlight ? 'border-sap ring-1 ring-sap/30 bg-[#F7FBF8]' : ''
      }`}
      style={{ borderLeftWidth: 3.5, borderLeftColor: biome.accent }}
    >
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => requestCameraJump({ rootId })}
          className="flex items-center gap-1.5 min-w-0 cursor-pointer group"
        >
          <span className="text-xs font-extrabold text-ink group-hover:text-sap transition truncate">
            Raiz #{rootId} · {t(meta.nameKey)}
          </span>
          <span className="rounded bg-well border border-line px-1.5 py-0.5 text-[10px] font-bold text-ink tabular-nums shrink-0">
            Nv {node.level}
          </span>
          {showHighlight && (
            <span className="rounded bg-sap-soft border border-sap/35 px-1.5 py-0.5 text-[9.5px] font-extrabold text-sap uppercase shrink-0">
              Melhorar
            </span>
          )}
        </button>

        <div className="text-right shrink-0 tabular-nums">
          <div className="text-xs font-extrabold" style={{ color: biome.accent }}>
            {formatDecimal(nodeProd, notation)}/s
          </div>
          {sharePct > 0 && sharePct < 100 && (
            <div className="text-[9.5px] font-semibold text-ink-soft">{sharePct}%</div>
          )}
        </div>
      </div>

      <MilestoneBar level={node.level} accentClass="bg-sap" />

      <div className="flex gap-1.5">
        <button
          type="button"
          onClick={() => pulseRoot(rootId)}
          title="Puxar seiva agora"
          className="min-h-[38px] px-2.5 rounded-xl game-btn-secondary text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0"
        >
          <PulseIcon size={13} />
        </button>

        <button
          type="button"
          onClick={() => upgradeRoot(rootId)}
          disabled={!preview.canAfford}
          className={`flex-1 min-h-[38px] rounded-xl px-3 text-left flex items-center justify-between gap-2 text-xs font-bold tabular-nums ${
            preview.canAfford ? 'game-btn-primary cursor-pointer' : 'game-btn-disabled'
          }`}
        >
          <div className="leading-tight">
            <span>Evoluir +{buyDelta}</span>
            {gainDelta.gt(0) && (
              <span className="text-[10px] font-semibold opacity-90 ml-1.5">
                +{formatDecimal(gainDelta, notation)}/s
              </span>
            )}
          </div>
          <span className="font-extrabold shrink-0">
            {formatDecimal(preview.count > 0 ? preview.totalCost : preview.nextSingleCost, notation)}{' '}
            LM
          </span>
        </button>
      </div>
    </div>
  );
}

function SettingsPanel({ onResetConfirm }: { onResetConfirm: () => void }) {
  const settings = useGameStore((s) => s.game.settings);
  const lastSavedAt = useGameStore((s) => s.lastSavedAt);
  const updateSettings = useGameStore((s) => s.updateSettings);
  const saveNow = useGameStore((s) => s.saveNow);
  const setRankModalOpen = useGameStore((s) => s.setRankModalOpen);
  const debugPrepareEnding = useGameStore((s) => s.debugPrepareEnding);
  const debugUnlockEndless = useGameStore((s) => s.debugUnlockEndless);
  const debugSwitchPlanet = useGameStore((s) => s.debugSwitchPlanet);
  const openEndingRitual = useGameStore((s) => s.openEndingRitual);
  const pwa = usePwaInstall();
  const [justSaved, setJustSaved] = useState(false);
  const debugEnabled = isDebugModeEnabled();

  const handleSaveNow = async () => {
    await saveNow();
    setJustSaved(true);
    setTimeout(() => setJustSaved(false), 1800);
  };

  return (
    <div className="space-y-3">
      <div className="game-card rounded-xl p-3.5 space-y-2.5 border-l-4 border-l-dew">
        <div className="flex items-center gap-2">
          <SaveIcon size={15} className="text-dew" />
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-ink">
            {t('save.sectionTitle')}
          </h3>
        </div>
        <div className="text-xs font-medium text-ink-muted tabular-nums">
          {lastSavedAt
            ? t('save.lastSaved', {
                time: new Date(lastSavedAt).toLocaleTimeString('pt-BR'),
              })
            : t('save.notSavedYet')}
        </div>
        <div className="grid grid-cols-[auto_1fr] gap-2">
          <button
            type="button"
            onClick={() => void handleSaveNow()}
            className="min-h-[40px] px-3.5 rounded-xl game-btn-secondary text-xs font-bold cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap"
          >
            {justSaved ? (
              <>
                <CheckIcon size={14} className="text-sap" />
                <span>{t('save.savedToast')}</span>
              </>
            ) : (
              t('save.saveNow')
            )}
          </button>
          <button
            type="button"
            onClick={() => setRankModalOpen(true)}
            className="min-h-[40px] px-3 rounded-xl game-btn-primary text-[11px] font-bold cursor-pointer whitespace-nowrap"
          >
            Conta &amp; Rank Global
          </button>
        </div>
      </div>

      <div className="game-card rounded-xl p-3.5 space-y-2.5 border-l-4 border-l-sap">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <SmartphoneIcon size={15} className="text-sap" />
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-ink">
              {t('pwa.title')}
            </h3>
          </div>
          <span
            className={`rounded-md border px-2 py-0.5 text-[10px] font-bold ${
              pwa.isOnline
                ? 'border-sap/35 bg-sap-soft text-sap'
                : 'border-alert/35 bg-alert-soft text-alert'
            }`}
          >
            {pwa.isOnline ? t('pwa.statusOnline') : t('pwa.statusOffline')}
          </span>
        </div>

        {pwa.isInstalled ? (
          <div className="rounded-lg border border-sap/30 bg-sap-soft px-3 py-2 text-xs font-bold text-sap text-center flex items-center justify-center gap-1.5">
            <CheckIcon size={14} />
            <span>{t('pwa.installedBadge')}</span>
          </div>
        ) : pwa.canPromptInstall ? (
          <button
            type="button"
            onClick={() => void pwa.promptInstall()}
            className="w-full min-h-[40px] rounded-xl game-btn-primary text-xs font-bold cursor-pointer"
          >
            {t('pwa.installBtn')}
          </button>
        ) : (
          <p className="text-[11px] text-ink-soft leading-relaxed">
            {pwa.isIos ? t('pwa.iosHint') : t('pwa.browserHint')}
          </p>
        )}
      </div>

      <div className="game-card rounded-xl p-3.5 space-y-2.5">
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-ink-muted">
          Formato dos Números
        </h3>
        <div className="grid grid-cols-3 gap-1.5">
          {(['short', 'scientific', 'engineering'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => updateSettings({ notation: mode })}
              className={`min-h-[36px] rounded-lg border px-2 text-[11px] font-bold cursor-pointer transition ${
                settings.notation === mode
                  ? 'border-sap bg-sap-soft text-sap'
                  : 'border-line bg-parchment text-ink-muted hover:text-ink'
              }`}
            >
              {mode === 'short'
                ? t('settings.notationShort')
                : mode === 'scientific'
                  ? t('settings.notationScientific')
                  : t('settings.notationEngineering')}
            </button>
          ))}
        </div>
      </div>

      <div className="game-card rounded-xl p-3.5 space-y-3">
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-ink-muted">Som</h3>
        <div className="flex items-center justify-between text-xs font-medium text-ink">
          <span>{t('settings.muted')}</span>
          <ToggleSwitch
            checked={settings.muted}
            onChange={(next) => updateSettings({ muted: next })}
          />
        </div>
        <div className="space-y-1">
          <div className="flex justify-between text-xs text-ink-muted tabular-nums">
            <span className="font-medium">{t('settings.sfxVolume')}</span>
            <span className="font-bold text-ink">{Math.round(settings.sfxVolume * 100)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={settings.sfxVolume}
            onChange={(e) => updateSettings({ sfxVolume: Number(e.target.value) })}
            className="w-full accent-[#296D4C] cursor-pointer"
          />
        </div>
        <div className="space-y-1">
          <div className="flex justify-between text-xs text-ink-muted tabular-nums">
            <span className="font-medium">{t('settings.ambientVolume')}</span>
            <span className="font-bold text-ink">{Math.round(settings.ambientVolume * 100)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={settings.ambientVolume}
            onChange={(e) => updateSettings({ ambientVolume: Number(e.target.value) })}
            className="w-full accent-[#1E6E9E] cursor-pointer"
          />
        </div>
      </div>

      <div className="game-card rounded-xl p-3.5 space-y-3">
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-ink-muted">
          {t('settings.accessibility')}
        </h3>
        <div className="flex items-center justify-between gap-2 text-xs font-medium text-ink">
          <span>{t('settings.reducedMotion')}</span>
          <ToggleSwitch
            checked={settings.reducedMotion}
            onChange={(next) => updateSettings({ reducedMotion: next })}
          />
        </div>
        <div className="flex items-center justify-between gap-2 text-xs font-medium text-ink">
          <span>{t('settings.batterySaver')}</span>
          <ToggleSwitch
            checked={settings.batterySaver}
            onChange={(next) => updateSettings({ batterySaver: next })}
          />
        </div>
      </div>

      <div className="hidden min-[900px]:block game-card rounded-xl p-3.5 space-y-1.5 text-xs text-ink-muted">
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-ink-muted mb-1">
          {t('settings.shortcutsTitle')}
        </h3>
        <div className="flex justify-between">
          <span className="font-mono font-bold text-ink">W / S · ↑ / ↓</span>
          <span>Mover a câmera</span>
        </div>
        <div className="flex justify-between">
          <span className="font-mono font-bold text-ink">Espaço</span>
          <span>Acelerar árvore</span>
        </div>
        <div className="flex justify-between">
          <span className="font-mono font-bold text-ink">M / Esc</span>
          <span>Abrir / fechar menu</span>
        </div>
        <div className="flex justify-between">
          <span className="font-mono font-bold text-ink">Shift</span>
          <span>Segurar para Máx</span>
        </div>
      </div>

      {debugEnabled && (
        <div className="game-card rounded-xl border-l-4 border-l-lumen p-3.5 space-y-2">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-lumen">
            {t('debug.title')}
          </h3>
          <div className="grid grid-cols-1 gap-1.5">
            <button
              type="button"
              onClick={debugPrepareEnding}
              className="min-h-[36px] rounded-lg game-btn-secondary text-xs font-bold cursor-pointer"
            >
              {t('debug.prepareEnding')}
            </button>
            <button
              type="button"
              onClick={() => {
                debugPrepareEnding();
                openEndingRitual();
              }}
              className="min-h-[36px] rounded-lg game-btn-gold text-xs font-bold cursor-pointer"
            >
              {t('debug.openRitual')}
            </button>
            <button
              type="button"
              onClick={debugUnlockEndless}
              className="min-h-[36px] rounded-lg game-btn-cosmic text-xs font-bold cursor-pointer"
            >
              {t('debug.unlockEndless')}
            </button>
          </div>
          <div className="pt-1 space-y-1">
            <div className="text-[10px] font-bold uppercase text-ink-muted">Testar Planetas</div>
            <div className="grid grid-cols-5 gap-1">
              {PLANETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => debugSwitchPlanet(p.id as PlanetId)}
                  className="min-h-[32px] rounded-lg border border-line bg-parchment hover:bg-well text-[10px] font-bold text-ink cursor-pointer"
                >
                  {p.order}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      <ResetButton onConfirm={onResetConfirm} />
    </div>
  );
}

function ResetButton({ onConfirm }: { onConfirm: () => void }) {
  const [confirming, setConfirming] = useState(false);

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="w-full min-h-[40px] rounded-xl border border-danger/35 bg-danger-soft hover:bg-[#F7DCD9] text-xs font-bold text-danger cursor-pointer transition"
      >
        {t('settings.resetRun')}
      </button>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-2">
      <button
        type="button"
        onClick={() => setConfirming(false)}
        className="min-h-[40px] rounded-xl game-btn-secondary text-xs font-bold cursor-pointer"
      >
        {t('settings.cancel')}
      </button>
      <button
        type="button"
        onClick={() => {
          onConfirm();
          setConfirming(false);
        }}
        className="min-h-[40px] rounded-xl border border-[#8E2520] border-b-[3px] bg-danger hover:bg-[#C6423C] text-xs font-bold text-white cursor-pointer"
      >
        {t('settings.resetConfirm')}
      </button>
    </div>
  );
}

function CanopyBranchesAccordion({ canopyTier }: { canopyTier: number }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="game-card rounded-xl overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="w-full px-3 py-2 flex items-center justify-between text-[11px] font-bold text-ink-muted hover:bg-well/50 cursor-pointer transition"
      >
        <span className="flex items-center gap-1.5">
          <SparkleIcon size={13} className="text-lumen" />
          <span>
            Camadas do Céu ({canopyTier}/{MAX_CANOPY_TIER})
          </span>
        </span>
        <ChevronDownIcon
          size={14}
          className={`text-ink-soft transition-transform ${expanded ? 'rotate-180' : ''}`}
        />
      </button>
      {expanded && (
        <div className="p-2.5 pt-2 space-y-2 border-t border-line bg-parchment/50">
          {CANOPY_TIERS.map((tier) => {
            const unlocked = canopyTier >= tier.id;
            return (
              <div
                key={tier.id}
                className={`rounded-lg border p-2 space-y-1 ${
                  unlocked
                    ? 'border-line bg-card'
                    : 'border-dashed border-line-strong bg-parchment opacity-70'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-bold">
                  <span style={{ color: tier.glowColor }}>
                    {tier.id}. {t(tier.nameKey)}
                  </span>
                  <span className="text-[10px] font-semibold text-ink-soft">
                    {tier.altitudeLabel}
                  </span>
                </div>
                <p className="text-[11px] text-ink-muted">{t(tier.bonusKey)}</p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function UpgradePanel() {
  const activeTab = useGameStore((s) => s.activeTab);
  const setActiveTab = useGameStore((s) => s.setActiveTab);
  const game = useGameStore((s) => s.game);
  const unreadJournalCount = useGameStore((s) => s.unreadJournalCount);
  const buyMode = useGameStore((s) => s.buyMode);
  const shiftHeld = useGameStore((s) => s.shiftHeld);
  const canopyTier = game.run.canopyTier;
  const resetGame = useGameStore((s) => s.resetGame);
  const effectiveMode: BuyMode = shiftHeld ? 'max' : buyMode;
  const smartRootId = pickSmartRootId(game, effectiveMode);
  const unlockedRootsCount = countUnlockedRoots(game);
  const nextLockedRootId = findNextLockedRootId(game);
  const nextLockedBarrier = nextLockedRootId ? getSoilBarrierForRoot(nextLockedRootId) : undefined;

  const canPollinate = previewPollination(game).canPollinate;
  const planetReady =
    previewPlanetaryAwakening(game).canAwaken || canTriggerTrueEnding(game);

  const tabs: Array<{
    id: typeof activeTab;
    label: string;
    icon: ReactNode;
    badge?: string | number;
    badgeTone?: string;
  }> = [
    { id: 'tree', label: 'Árvore', icon: <TreeIcon size={14} /> },
    { id: 'roots', label: 'Raízes', icon: <RootIcon size={14} /> },
    { id: 'guardians', label: 'Guardiões', icon: <GuardianIcon size={14} /> },
    {
      id: 'mutations',
      label: 'Mutações',
      icon: <PollenIcon size={14} />,
      badge: canPollinate ? '!' : undefined,
      badgeTone: 'bg-pollen text-white',
    },
    {
      id: 'planets',
      label: 'Planetas',
      icon: <CosmosIcon size={14} />,
      badge: planetReady ? '!' : undefined,
      badgeTone: 'bg-cosmic text-white',
    },
    {
      id: 'journal',
      label: 'Diário',
      icon: <JournalIcon size={14} />,
      badge: unreadJournalCount > 0 ? unreadJournalCount : undefined,
      badgeTone: 'bg-sap text-white',
    },
    { id: 'settings', label: 'Opções', icon: <SettingsIcon size={14} /> },
  ];

  return (
    <div className="flex flex-col h-full min-h-0 min-w-0 max-w-full">
      {/* Clean wrapped pill tabs: ALL sections visible in 2 compact rows, zero horizontal scroll/overflow */}
      <nav
        className="flex flex-wrap items-center gap-1 px-3 pt-0.5 pb-2.5 border-b border-line shrink-0"
        aria-label="Seções do menu"
      >
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`relative min-h-[30px] rounded-xl px-2 py-1 text-[11px] font-bold flex items-center gap-1 border transition cursor-pointer whitespace-nowrap ${
                active
                  ? 'border-sap/55 bg-card text-sap shadow-xs'
                  : 'border-transparent bg-well/65 text-ink-muted hover:text-ink hover:bg-well'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
              {tab.badge !== undefined && (
                <span
                  className={`min-w-[16px] h-[16px] px-1 rounded-full text-[9px] font-extrabold flex items-center justify-center ${
                    tab.badgeTone ?? 'bg-lumen text-white'
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {(activeTab === 'tree' || activeTab === 'roots') && (
        <div className="px-3 pt-2.5 pb-1.5 shrink-0">
          <BuyModeToggle />
        </div>
      )}

      <div className="flex-1 min-h-0 overflow-y-auto astra-scroll px-3 pt-2 pb-safe space-y-3">
        {activeTab === 'tree' && (
          <>
            <ActivePlanetStrip />

            <CompactFlowStrip />

            {/* Focused Roots Section: always shows Smart Active Root + Next Locked Root (never buries Trunk & Canopy!) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between px-0.5">
                <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-sap flex items-center gap-1">
                  <RootIcon size={12} />
                  <span>Raiz em Foco ({unlockedRootsCount}/{MAX_ROOT_NODE})</span>
                </span>
                <button
                  type="button"
                  onClick={() => setActiveTab('roots')}
                  className="text-[10.5px] font-bold text-sap hover:underline cursor-pointer"
                >
                  Ver todas ({unlockedRootsCount}/{MAX_ROOT_NODE}) →
                </button>
              </div>

              <RootNodeCard rootId={smartRootId} highlightRecommended />

              {nextLockedBarrier && !game.run.brokenSoilBarriers.includes(nextLockedBarrier.id) && (
                <BarrierCard kind="soil" id={nextLockedBarrier.id} />
              )}

              {nextLockedRootId !== null && <RootNodeCard rootId={nextLockedRootId} />}
            </div>

            <TrunkUpgradeCard />

            <CanopyUpgradeCard showTierUpgrade />
            <CanopyBranchesAccordion canopyTier={canopyTier} />
          </>
        )}

        {activeTab === 'roots' && (
          <>
            {BIOMES.map((biome) => {
              const biomeNodes = ROOT_NODES_META.filter((n) => n.biomeId === biome.id);
              const barrierBefore =
                biome.id >= 2 ? getSoilBarrierForRoot(biome.startNodeId) : undefined;
              return (
                <div key={biome.id} className="space-y-2 pt-1">
                  {barrierBefore && <BarrierCard kind="soil" id={barrierBefore.id} />}
                  <div
                    className="px-1 text-[11px] font-extrabold uppercase tracking-wider"
                    style={{ color: biome.accent }}
                  >
                    {biome.id}. {t(biome.nameKey)}
                  </div>
                  {biomeNodes.map((n) => (
                    <RootNodeCard
                      key={n.id}
                      rootId={n.id}
                      highlightRecommended={n.id === smartRootId}
                    />
                  ))}
                </div>
              );
            })}
            <div className="rounded-xl border border-sap/25 bg-sap-soft px-3 py-2 text-xs font-semibold text-sap">
              {t('panel.allRootsComplete')}
            </div>
          </>
        )}

        {activeTab === 'guardians' && <GuardiansPanel />}

        {activeTab === 'mutations' && <MutationsPanel />}

        {activeTab === 'planets' && <PlanetsPanel />}

        {activeTab === 'journal' && <JournalAchievementsPanel />}

        {activeTab === 'settings' && <SettingsPanel onResetConfirm={resetGame} />}
      </div>
    </div>
  );
}

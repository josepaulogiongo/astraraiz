import { useState, type ReactNode } from 'react';
import {
  canTriggerTrueEnding,
  formatDecimal,
  getRootProduction,
  getRootUnlockCost,
  previewCanopyUpgrade,
  previewPlanetaryAwakening,
  previewPollination,
  previewRootUpgrade,
  previewTrunkUpgrade,
  type BuyMode,
} from '../../core';
import { getSoilBarrierForRoot, SKY_BARRIERS } from '../../data/barriers';
import { BIOMES, getBiomeById, MAX_ROOT_NODE, ROOT_NODES_META } from '../../data/biomes';
import { CANOPY_TIERS, getCanopyTierMeta, MAX_CANOPY_TIER } from '../../data/canopy';
import { t } from '../../i18n';
import { isDebugModeEnabled, useGameStore } from '../../store/useGameStore';
import { BarrierCard } from '../components/BarrierCard';
import { BuyModeToggle } from '../components/BuyModeToggle';
import { MilestoneBar } from '../components/MilestoneBar';
import { usePwaInstall } from '../hooks/usePwaInstall';
import {
  ArrowRightIcon,
  CanopyIcon,
  CheckIcon,
  ChevronDownIcon,
  CosmosIcon,
  GuardianIcon,
  JournalIcon,
  LockIcon,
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

function FlowDiagnosticBar() {
  const flow = useGameStore((s) => s.flow);
  const rawSapBuffer = useGameStore((s) => s.game.run.rawSapBuffer);
  const canopySapBuffer = useGameStore((s) => s.game.run.canopySapBuffer);
  const notation = useGameStore((s) => s.game.settings.notation);
  const requestCameraJump = useGameStore((s) => s.requestCameraJump);

  const subPct = flow.subBufferCap.gt(0)
    ? Math.min(100, Math.round(rawSapBuffer.div(flow.subBufferCap).toNumber() * 100))
    : 0;
  const canopyPct = flow.canopyBufferCap.gt(0)
    ? Math.min(100, Math.round(canopySapBuffer.div(flow.canopyBufferCap).toNumber() * 100))
    : 0;
  const harmonicBonusPct = Math.round(flow.harmonicMultiplier.sub(1).mul(100).toNumber());

  const stepStyle = (sector: 'roots' | 'trunk' | 'canopy') => {
    const isBottleneck = !flow.isHarmonicResonance && flow.bottleneck === sector;
    if (flow.isHarmonicResonance) {
      return 'border-lumen/55 bg-lumen-soft text-ink';
    }
    if (isBottleneck) {
      if (sector === 'trunk') return 'border-alert bg-alert-soft text-ink ring-1 ring-alert/35';
      if (sector === 'canopy') return 'border-dew bg-dew-soft text-ink ring-1 ring-dew/35';
      return 'border-sap bg-sap-soft text-ink ring-1 ring-sap/35';
    }
    return 'border-line bg-parchment/70 text-ink hover:bg-well/70';
  };

  return (
    <div className="game-card rounded-xl p-3 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-extrabold uppercase tracking-wider text-ink-muted">
          {t('panel.flowChain')}
        </span>
        {flow.isHarmonicResonance ? (
          <span className="inline-flex items-center gap-1 rounded-md bg-lumen-soft border border-lumen/35 px-2 py-0.5 text-[10px] font-extrabold text-lumen">
            <ResonanceIcon size={12} />
            {t('bottleneck.harmonicBonus', { bonus: harmonicBonusPct })}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 rounded-md bg-alert-soft border border-alert/35 px-2 py-0.5 text-[10px] font-extrabold text-alert">
            {t('panel.bottleneckBadge')}: {t(`sectors.${flow.bottleneck}`)}
          </span>
        )}
      </div>

      {/* Clear 3-Step Visual Pipeline with connecting arrows */}
      <div className="grid grid-cols-[1fr_auto_1fr_auto_1fr] items-center gap-1 text-center tabular-nums">
        <button
          type="button"
          onClick={() => requestCameraJump('roots')}
          className={`rounded-lg border px-1.5 py-2 transition cursor-pointer ${stepStyle('roots')}`}
          title="1. Raízes extraem Seiva do solo"
        >
          <div className="flex items-center justify-center gap-1 text-[10px] font-bold uppercase text-sap">
            <RootIcon size={11} />
            <span>{t('sectors.roots')}</span>
          </div>
          <div className="text-xs font-extrabold mt-0.5">{formatDecimal(flow.rootRate, notation)}/s</div>
          <div className="text-[9px] text-ink-muted mt-0.5">Extrai Seiva</div>
        </button>

        <ArrowRightIcon size={12} className="text-ink-soft shrink-0" />

        <button
          type="button"
          onClick={() => requestCameraJump('trunk')}
          className={`rounded-lg border px-1.5 py-2 transition cursor-pointer ${stepStyle('trunk')}`}
          title="2. Tronco bombeia Seiva até a Copa"
        >
          <div className="flex items-center justify-center gap-1 text-[10px] font-bold uppercase text-dew">
            <TrunkIcon size={11} />
            <span>{t('sectors.trunk')}</span>
          </div>
          <div className="text-xs font-extrabold mt-0.5">{formatDecimal(flow.trunkRate, notation)}/s</div>
          <div className="text-[9px] text-ink-muted mt-0.5">Bombeia</div>
        </button>

        <ArrowRightIcon size={12} className="text-ink-soft shrink-0" />

        <button
          type="button"
          onClick={() => requestCameraJump('canopy')}
          className={`rounded-lg border px-1.5 py-2 transition cursor-pointer ${stepStyle('canopy')}`}
          title="3. Copa converte Seiva em Lumen"
        >
          <div className="flex items-center justify-center gap-1 text-[10px] font-bold uppercase text-lumen">
            <CanopyIcon size={11} />
            <span>{t('sectors.canopy')}</span>
          </div>
          <div className="text-xs font-extrabold mt-0.5">{formatDecimal(flow.canopyRate, notation)}/s</div>
          <div className="text-[9px] text-ink-muted mt-0.5">Gera Lumen</div>
        </button>
      </div>

      {/* Clear Sap Storage Gauges */}
      <div className="grid grid-cols-2 gap-2.5 text-[11px] tabular-nums pt-0.5">
        <div className="space-y-1">
          <div className="flex justify-between text-ink-muted">
            <span className="font-medium">Seiva no Solo</span>
            <span className="font-bold text-ink">{formatDecimal(rawSapBuffer, notation)}</span>
          </div>
          <div className="h-1.5 rounded-full bg-well border border-line/60 overflow-hidden">
            <div
              className="h-full rounded-full bg-sap transition-[width] duration-150"
              style={{ width: `${subPct}%` }}
            />
          </div>
        </div>
        <div className="space-y-1">
          <div className="flex justify-between text-ink-muted">
            <span className="font-medium">Seiva na Copa</span>
            <span className="font-bold text-ink">{formatDecimal(canopySapBuffer, notation)}</span>
          </div>
          <div className="h-1.5 rounded-full bg-well border border-line/60 overflow-hidden">
            <div
              className="h-full rounded-full bg-dew transition-[width] duration-150"
              style={{ width: `${canopyPct}%` }}
            />
          </div>
        </div>
      </div>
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

  return (
    <div
      className={`game-card rounded-xl p-3.5 space-y-2.5 transition ${
        isBottleneck ? 'border-alert ring-1 ring-alert/35 bg-[#FFFBF5]' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <button
          type="button"
          onClick={() => requestCameraJump('trunk')}
          className="text-left min-w-0 cursor-pointer group"
        >
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="w-6 h-6 rounded-md bg-dew-soft text-dew flex items-center justify-center shrink-0">
              <TrunkIcon size={14} />
            </span>
            <span className="text-sm font-bold text-ink group-hover:text-sap transition">
              {t('panel.trunkTitle')}
            </span>
            <span className="rounded-md bg-well border border-line px-1.5 py-0.5 text-[10px] font-extrabold text-ink tabular-nums">
              {t('actions.level', { level: game.run.trunkLevel })}
            </span>
            {isBottleneck && (
              <span className="rounded-md bg-alert-soft border border-alert/40 px-1.5 py-0.5 text-[10px] font-extrabold text-alert uppercase">
                {t('panel.bottleneckBadge')}
              </span>
            )}
          </div>
          <p className="text-xs text-ink-muted mt-1">{t('panel.trunkDesc')}</p>
        </button>

        <div className="text-right shrink-0 tabular-nums">
          <div className="text-xs font-extrabold text-dew">
            {formatDecimal(flow.trunkRate, notation)}/s
          </div>
          <div className="text-[10px] text-ink-soft">vazão</div>
        </div>
      </div>

      <MilestoneBar level={game.run.trunkLevel} accentClass={isBottleneck ? 'bg-alert' : 'bg-dew'} />

      <div className="flex gap-2">
        <button
          type="button"
          onClick={pulseTrunk}
          disabled={!canPulse}
          title={canPulse ? 'Bombeia Seiva do solo para a Copa agora' : 'Aguardando Seiva no solo'}
          className={`min-h-[44px] px-3 rounded-xl text-xs font-bold flex items-center gap-1.5 shrink-0 ${
            canPulse ? 'game-btn-secondary cursor-pointer' : 'game-btn-disabled'
          }`}
        >
          <PulseIcon size={14} />
          <span>{t('actions.pulse')}</span>
        </button>

        <button
          type="button"
          onClick={upgradeTrunk}
          disabled={!preview.canAfford}
          className={`flex-1 min-h-[44px] rounded-xl px-3.5 text-left flex items-center justify-between gap-2 tabular-nums ${
            preview.canAfford ? 'game-btn-primary cursor-pointer' : 'game-btn-disabled'
          }`}
        >
          <span className="text-xs font-bold">
            {t('actions.upgrade')} +{preview.count > 0 ? preview.count : 1}
          </span>
          <span className="text-xs font-extrabold">
            {formatDecimal(preview.count > 0 ? preview.totalCost : preview.nextSingleCost, notation)} LM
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

  const nextSkyBarrier =
    game.run.canopyTier < MAX_CANOPY_TIER
      ? SKY_BARRIERS.find((b) => b.gatesCanopyTier === game.run.canopyTier + 1)
      : undefined;

  return (
    <div className="space-y-2.5">
      <div
        className={`game-card rounded-xl p-3.5 space-y-2.5 transition ${
          isBottleneck ? 'border-dew ring-1 ring-dew/35 bg-[#F7FBFE]' : ''
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <button
            type="button"
            onClick={() => requestCameraJump('canopy')}
            className="text-left min-w-0 cursor-pointer group"
          >
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="w-6 h-6 rounded-md bg-lumen-soft text-lumen flex items-center justify-center shrink-0">
                <CanopyIcon size={14} />
              </span>
              <span className="text-sm font-bold text-ink group-hover:text-lumen transition">
                {t('panel.canopyTitle')}
              </span>
              <span className="rounded-md bg-well border border-line px-1.5 py-0.5 text-[10px] font-extrabold text-ink tabular-nums">
                {t('actions.level', { level: game.run.canopyLevel })}
              </span>
              {isBottleneck && (
                <span className="rounded-md bg-dew-soft border border-dew/40 px-1.5 py-0.5 text-[10px] font-extrabold text-dew uppercase">
                  {t('panel.bottleneckBadge')}
                </span>
              )}
            </div>
            <p className="text-xs text-ink-muted mt-1">
              {t('panel.canopyTierUnlocked', {
                tier: t(currentTierMeta.nameKey),
                altitude: currentTierMeta.altitudeLabel,
              })}
            </p>
            <p className="text-[11px] font-semibold text-lumen mt-0.5">
              {t(currentTierMeta.bonusKey)}
            </p>
          </button>

          <div className="text-right shrink-0 tabular-nums">
            <div className="text-xs font-extrabold text-lumen">
              {formatDecimal(flow.canopyRate, notation)}/s
            </div>
            <div className="text-[10px] text-ink-soft">conversão</div>
          </div>
        </div>

        <MilestoneBar
          level={game.run.canopyLevel}
          accentClass={isBottleneck ? 'bg-dew' : 'bg-lumen-bright'}
        />

        <div className="flex gap-2">
          <button
            type="button"
            onClick={pulseCanopy}
            disabled={!canPulse}
            title={canPulse ? 'Converte Seiva da Copa em Lumen agora' : 'Aguardando Seiva na Copa'}
            className={`min-h-[44px] px-3 rounded-xl text-xs font-bold flex items-center gap-1.5 shrink-0 ${
              canPulse ? 'game-btn-secondary cursor-pointer' : 'game-btn-disabled'
            }`}
          >
            <PulseIcon size={14} />
            <span>{t('actions.pulse')}</span>
          </button>

          <button
            type="button"
            onClick={upgradeCanopy}
            disabled={!preview.canAfford}
            className={`flex-1 min-h-[44px] rounded-xl px-3.5 text-left flex items-center justify-between gap-2 tabular-nums ${
              preview.canAfford ? 'game-btn-gold cursor-pointer' : 'game-btn-disabled'
            }`}
          >
            <span className="text-xs font-bold">
              {t('actions.upgrade')} +{preview.count > 0 ? preview.count : 1}
            </span>
            <span className="text-xs font-extrabold">
              {formatDecimal(preview.count > 0 ? preview.totalCost : preview.nextSingleCost, notation)} LM
            </span>
          </button>
        </div>
      </div>

      {showTierUpgrade && nextSkyBarrier && <BarrierCard kind="sky" id={nextSkyBarrier.id} />}

      {showTierUpgrade && game.run.canopyTier >= MAX_CANOPY_TIER && (
        <div className="rounded-xl border border-lumen/35 bg-lumen-soft px-3 py-2.5 text-xs font-semibold text-lumen">
          {t('panel.allCanopyComplete')}
        </div>
      )}
    </div>
  );
}

function RootNodeCard({ rootId }: { rootId: number }) {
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
  const soilBarrier = getSoilBarrierForRoot(rootId);
  const barrierBlocked =
    soilBarrier !== undefined && !game.run.brokenSoilBarriers.includes(soilBarrier.id);

  if (!node.unlocked) {
    const unlockCost = getRootUnlockCost(rootId);
    const canAfford = prevUnlocked && !barrierBlocked && game.run.lumen.gte(unlockCost);

    return (
      <div className="rounded-xl border border-dashed border-line-strong bg-parchment/80 p-3 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs font-bold text-ink flex items-center gap-1.5">
              <LockIcon size={12} className="text-ink-soft shrink-0" />
              <span className="truncate">
                #{rootId} · {t(meta.nameKey)}
              </span>
            </div>
            <div className="text-[11px] text-ink-muted mt-0.5">
              {t(biome.nameKey)} · {meta.depthMeters}m de profundidade
            </div>
          </div>
          <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-well text-ink-muted shrink-0">
            Nova Raiz
          </span>
        </div>

        <button
          type="button"
          onClick={() => unlockRoot(rootId)}
          disabled={!canAfford}
          className={`w-full min-h-[42px] rounded-xl px-3.5 flex items-center justify-between text-xs font-bold tabular-nums ${
            canAfford ? 'game-btn-primary cursor-pointer' : 'game-btn-disabled'
          }`}
        >
          <span className="truncate pr-2">
            {barrierBlocked && soilBarrier
              ? t('barriers.soilLockedHint', { name: t(soilBarrier.nameKey) })
              : prevUnlocked
                ? t('actions.unlock')
                : t('panel.nextNodeLocked')}
          </span>
          <span className="shrink-0 font-extrabold">{formatDecimal(unlockCost, notation)} LM</span>
        </button>
      </div>
    );
  }

  const preview = previewRootUpgrade(game, rootId, effectiveMode);
  const nodeProd = getRootProduction(rootId, node.level);
  const pct = flow.rootRate.gt(0)
    ? Math.min(100, Math.round(nodeProd.div(flow.rootRate).toNumber() * 100))
    : 0;

  return (
    <div
      className={`game-card rounded-xl p-3 space-y-2 transition ${
        isRootsBottleneck && rootId === 1 ? 'border-sap ring-1 ring-sap/30 bg-[#F7FBF8]' : ''
      }`}
      style={{ borderLeftWidth: 4, borderLeftColor: biome.accent }}
    >
      <div className="flex items-start justify-between gap-2">
        <button
          type="button"
          onClick={() => requestCameraJump({ rootId })}
          className="text-left min-w-0 cursor-pointer group"
        >
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs font-bold text-ink group-hover:text-sap transition truncate">
              #{rootId} · {t(meta.nameKey)}
            </span>
            <span className="rounded bg-well border border-line px-1.5 py-0.5 text-[10px] font-extrabold text-ink tabular-nums">
              {t('actions.level', { level: node.level })}
            </span>
            {isRootsBottleneck && rootId === 1 && (
              <span className="rounded bg-sap-soft border border-sap/35 px-1.5 py-0.5 text-[9px] font-extrabold text-sap uppercase">
                {t('panel.bottleneckBadge')}
              </span>
            )}
          </div>
          <div className="text-[11px] text-ink-muted mt-0.5 tabular-nums">
            {meta.depthMeters}m · {t('panel.contribution', { pct })}
          </div>
        </button>

        <div className="text-right shrink-0 tabular-nums">
          <div className="text-xs font-extrabold" style={{ color: biome.accent }}>
            {formatDecimal(nodeProd, notation)}/s
          </div>
          <div className="text-[10px] text-ink-soft">seiva</div>
        </div>
      </div>

      <MilestoneBar level={node.level} accentClass="bg-sap" />

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => pulseRoot(rootId)}
          title="Extrai Seiva desta raiz imediatamente"
          className="min-h-[42px] px-3 rounded-xl game-btn-secondary text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
        >
          <PulseIcon size={13} />
          <span>{t('actions.pulse')}</span>
        </button>

        <button
          type="button"
          onClick={() => upgradeRoot(rootId)}
          disabled={!preview.canAfford}
          className={`flex-1 min-h-[42px] rounded-xl px-3.5 flex items-center justify-between gap-2 text-xs font-bold tabular-nums ${
            preview.canAfford ? 'game-btn-primary cursor-pointer' : 'game-btn-disabled'
          }`}
        >
          <span>
            {t('actions.upgrade')} +{preview.count > 0 ? preview.count : 1}
          </span>
          <span className="font-extrabold">
            {formatDecimal(preview.count > 0 ? preview.totalCost : preview.nextSingleCost, notation)} LM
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
  const setSaveTransferModalOpen = useGameStore((s) => s.setSaveTransferModalOpen);
  const debugPrepareEnding = useGameStore((s) => s.debugPrepareEnding);
  const debugUnlockEndless = useGameStore((s) => s.debugUnlockEndless);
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
        <p className="text-[11px] text-ink-soft">{t('save.autosaveHint')}</p>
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
            onClick={() => setSaveTransferModalOpen(true)}
            className="min-h-[40px] px-3 rounded-xl game-btn-primary text-[11px] font-bold cursor-pointer whitespace-nowrap"
          >
            {t('save.openTransfer')}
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

        <p className="text-[11px] text-ink-muted">
          {pwa.swControlling ? t('pwa.offlineReady') : t('pwa.offlinePending')}
        </p>

        {pwa.isInstalled ? (
          <div className="rounded-lg border border-sap/30 bg-sap-soft px-3 py-2 text-xs font-bold text-sap text-center flex items-center justify-center gap-1.5">
            <CheckIcon size={14} />
            <span>{t('pwa.installedBadge')}</span>
          </div>
        ) : pwa.canPromptInstall ? (
          <button
            type="button"
            onClick={() => void pwa.promptInstall()}
            className="w-full min-h-[42px] rounded-xl game-btn-primary text-xs font-bold cursor-pointer"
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
          {t('settings.notation')}
        </h3>
        <div className="grid grid-cols-3 gap-1.5">
          {(['short', 'scientific', 'engineering'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => updateSettings({ notation: mode })}
              className={`min-h-[38px] rounded-lg border px-2 text-[11px] font-bold cursor-pointer transition ${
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
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-ink-muted">
          {t('settings.audio')}
        </h3>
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
          <p className="text-[11px] text-ink-soft">{t('settings.ambientHint')}</p>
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

      <div className="hidden min-[900px]:block game-card rounded-xl p-3.5 space-y-2 text-xs text-ink-muted">
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-ink-muted">
          {t('settings.shortcutsTitle')}
        </h3>
        <div className="flex justify-between">
          <span className="font-mono font-bold text-ink">W / S · ↑ / ↓</span>
          <span>{t('settings.shortcutMove')}</span>
        </div>
        <div className="flex justify-between">
          <span className="font-mono font-bold text-ink">Espaço</span>
          <span>{t('settings.shortcutPulse')}</span>
        </div>
        <div className="flex justify-between">
          <span className="font-mono font-bold text-ink">B</span>
          <span>{t('settings.shortcutBottleneck')}</span>
        </div>
        <div className="flex justify-between">
          <span className="font-mono font-bold text-ink">1–7</span>
          <span>{t('settings.shortcutTabs')}</span>
        </div>
        <div className="flex justify-between">
          <span className="font-mono font-bold text-ink">Shift</span>
          <span>{t('settings.shortcutShift')}</span>
        </div>
      </div>

      {debugEnabled && (
        <div className="game-card rounded-xl border-l-4 border-l-lumen p-3.5 space-y-2">
          <div>
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-lumen">
              {t('debug.title')}
            </h3>
            <p className="text-[11px] text-ink-muted mt-0.5">{t('debug.subtitle')}</p>
          </div>
          <div className="grid grid-cols-1 gap-1.5">
            <button
              type="button"
              onClick={debugPrepareEnding}
              className="min-h-[38px] rounded-lg game-btn-secondary text-xs font-bold cursor-pointer"
            >
              {t('debug.prepareEnding')}
            </button>
            <button
              type="button"
              onClick={() => {
                debugPrepareEnding();
                openEndingRitual();
              }}
              className="min-h-[38px] rounded-lg game-btn-gold text-xs font-bold cursor-pointer"
            >
              {t('debug.openRitual')}
            </button>
            <button
              type="button"
              onClick={debugUnlockEndless}
              className="min-h-[38px] rounded-lg game-btn-cosmic text-xs font-bold cursor-pointer"
            >
              {t('debug.unlockEndless')}
            </button>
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
        className="w-full min-h-[42px] rounded-xl border border-danger/35 bg-danger-soft hover:bg-[#F7DCD9] text-xs font-bold text-danger cursor-pointer transition"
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
        className="min-h-[42px] rounded-xl game-btn-secondary text-xs font-bold cursor-pointer"
      >
        {t('settings.cancel')}
      </button>
      <button
        type="button"
        onClick={() => {
          onConfirm();
          setConfirming(false);
        }}
        className="min-h-[42px] rounded-xl border border-[#8E2520] border-b-[3px] bg-danger hover:bg-[#C6423C] text-xs font-bold text-white cursor-pointer"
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
        className="w-full px-3.5 py-2.5 flex items-center justify-between text-[11px] font-extrabold uppercase tracking-wider text-ink-muted hover:bg-well/50 cursor-pointer transition"
      >
        <span className="flex items-center gap-1.5">
          <SparkleIcon size={13} className="text-lumen" />
          <span>
            {t('panel.canopyBranchesTitle')} ({canopyTier}/{MAX_CANOPY_TIER})
          </span>
        </span>
        <ChevronDownIcon
          size={15}
          className={`text-ink-soft transition-transform ${expanded ? 'rotate-180' : ''}`}
        />
      </button>
      {expanded && (
        <div className="p-3 pt-2 space-y-2 border-t border-line bg-parchment/50">
          {CANOPY_TIERS.map((tier) => {
            const unlocked = canopyTier >= tier.id;
            return (
              <div
                key={tier.id}
                className={`rounded-lg border p-2.5 space-y-1.5 ${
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
                <div className="flex flex-wrap gap-1 pt-0.5">
                  {tier.branchKeys.map((bKey) => (
                    <span
                      key={bKey}
                      className="rounded bg-well border border-line/70 px-2 py-0.5 text-[10px] font-medium text-ink"
                    >
                      {t(bKey)}
                    </span>
                  ))}
                </div>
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
  const sheetSnap = useGameStore((s) => s.sheetSnap);
  const setSheetSnap = useGameStore((s) => s.setSheetSnap);
  const game = useGameStore((s) => s.game);
  const unreadJournalCount = useGameStore((s) => s.unreadJournalCount);
  const roots = game.run.roots;
  const canopyTier = game.run.canopyTier;
  const resetGame = useGameStore((s) => s.resetGame);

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
    { id: 'tree', label: t('tabs.tree'), icon: <TreeIcon size={15} /> },
    { id: 'roots', label: t('tabs.roots'), icon: <RootIcon size={15} /> },
    { id: 'guardians', label: t('tabs.guardians'), icon: <GuardianIcon size={15} /> },
    {
      id: 'mutations',
      label: t('tabs.mutations'),
      icon: <PollenIcon size={15} />,
      badge: canPollinate ? '!' : undefined,
      badgeTone: 'bg-pollen text-white',
    },
    {
      id: 'planets',
      label: t('tabs.planets'),
      icon: <CosmosIcon size={15} />,
      badge: planetReady ? '!' : undefined,
      badgeTone: 'bg-cosmic text-white',
    },
    {
      id: 'journal',
      label: t('tabs.journal'),
      icon: <JournalIcon size={15} />,
      badge: unreadJournalCount > 0 ? unreadJournalCount : undefined,
      badgeTone: 'bg-sap text-white',
    },
    { id: 'settings', label: t('tabs.settings'), icon: <SettingsIcon size={15} /> },
  ];

  let nextUnlockableId = MAX_ROOT_NODE;
  for (let i = 1; i <= MAX_ROOT_NODE; i += 1) {
    if (!roots[i]?.unlocked) {
      nextUnlockableId = i;
      break;
    }
  }

  return (
    <div className="flex flex-col h-full min-h-0">
      <nav
        className="grid grid-cols-7 gap-0.5 sm:gap-1 px-1.5 sm:px-2 pt-0.5 pb-2 border-b border-line shrink-0"
        aria-label="Seções do painel"
      >
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id);
                if (sheetSnap === 'collapsed') {
                  setSheetSnap('medium');
                }
              }}
              className={`relative min-h-[44px] rounded-lg px-0 text-[8.5px] sm:text-[9.5px] tracking-tight font-bold flex flex-col items-center justify-center gap-0.5 border transition cursor-pointer ${
                active
                  ? 'border-sap/50 bg-card text-sap shadow-xs'
                  : 'border-transparent bg-transparent text-ink-muted hover:text-ink hover:bg-well/70'
              }`}
            >
              {tab.icon}
              <span className="truncate max-w-full leading-tight">{tab.label}</span>
              {tab.badge !== undefined && (
                <span
                  className={`absolute -top-1 -right-0.5 min-w-[16px] h-[16px] px-1 rounded-full text-[9px] font-extrabold flex items-center justify-center shadow-xs ${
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
        <div className="px-3 pt-2.5 pb-2 shrink-0">
          <BuyModeToggle />
        </div>
      )}

      <div className="flex-1 min-h-0 overflow-y-auto astra-scroll px-3 pt-2 pb-safe space-y-3">
        {activeTab === 'tree' && (
          <>
            <FlowDiagnosticBar />

            {/* Natural Bottom-Up / Cause-Effect Order: 1. Roots -> 2. Trunk -> 3. Canopy */}
            <div className="space-y-2">
              <div className="flex items-center justify-between px-0.5">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-sap flex items-center gap-1.5">
                  <RootIcon size={13} />
                  <span>
                    1. {t('sectors.roots')} (1–{nextUnlockableId}/{MAX_ROOT_NODE})
                  </span>
                </span>
                <span className="text-[10px] font-medium text-ink-soft">Extração de Seiva</span>
              </div>
              {ROOT_NODES_META.filter((n) => n.id <= nextUnlockableId).map((n) => {
                const barrier = getSoilBarrierForRoot(n.id);
                return (
                  <div key={n.id} className="space-y-2">
                    {barrier && <BarrierCard kind="soil" id={barrier.id} />}
                    <RootNodeCard rootId={n.id} />
                  </div>
                );
              })}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between px-0.5">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-dew flex items-center gap-1.5">
                  <TrunkIcon size={13} />
                  <span>2. {t('sectors.trunk')}</span>
                </span>
                <span className="text-[10px] font-medium text-ink-soft">Bombeamento</span>
              </div>
              <TrunkUpgradeCard />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between px-0.5">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-lumen flex items-center gap-1.5">
                  <CanopyIcon size={13} />
                  <span>3. {t('sectors.canopy')}</span>
                </span>
                <span className="text-[10px] font-medium text-ink-soft">Síntese de Lumen</span>
              </div>
              <CanopyUpgradeCard showTierUpgrade />
              <CanopyBranchesAccordion canopyTier={canopyTier} />
            </div>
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
                    <RootNodeCard key={n.id} rootId={n.id} />
                  ))}
                </div>
              );
            })}
            <div className="rounded-xl border border-sap/25 bg-sap-soft px-3 py-2.5 text-xs font-semibold text-sap">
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

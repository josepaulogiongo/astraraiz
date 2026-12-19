import { useState } from 'react';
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
import { GuardiansPanel } from './GuardiansPanel';
import { JournalAchievementsPanel } from './JournalAchievementsPanel';
import { MutationsPanel } from './MutationsPanel';
import { PlanetsPanel } from './PlanetsPanel';

function FlowDiagnosticBar() {
  const flow = useGameStore((s) => s.flow);
  const rawSapBuffer = useGameStore((s) => s.game.run.rawSapBuffer);
  const canopySapBuffer = useGameStore((s) => s.game.run.canopySapBuffer);
  const notation = useGameStore((s) => s.game.settings.notation);

  const subPct = flow.subBufferCap.gt(0)
    ? Math.min(100, Math.round(rawSapBuffer.div(flow.subBufferCap).toNumber() * 100))
    : 0;
  const canopyPct = flow.canopyBufferCap.gt(0)
    ? Math.min(100, Math.round(canopySapBuffer.div(flow.canopyBufferCap).toNumber() * 100))
    : 0;
  const harmonicBonusPct = Math.round(flow.harmonicMultiplier.sub(1).mul(100).toNumber());

  const boxClass = (sector: 'roots' | 'trunk' | 'canopy') => {
    const isBottleneck = !flow.isHarmonicResonance && flow.bottleneck === sector;
    if (flow.isHarmonicResonance) {
      return 'border-lumen/45 bg-lumen/10 text-lumen';
    }
    if (isBottleneck) {
      if (sector === 'trunk') return 'border-alert/65 bg-alert/15 text-amber-200';
      if (sector === 'canopy') return 'border-dew/65 bg-dew/15 text-sky-200';
      return 'border-sap/65 bg-sap/15 text-emerald-200';
    }
    return 'border-white/10 bg-white/5 text-slate-200';
  };

  return (
    <div className="rounded-2xl border border-white/10 bg-slate-950/60 p-3 space-y-2.5">
      <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
        <span>{t('panel.flowChain')}</span>
        {flow.isHarmonicResonance ? (
          <span className="text-lumen normal-case tracking-normal">
            ✨ {t('bottleneck.harmonicBonus', { bonus: harmonicBonusPct })}
          </span>
        ) : (
          <span className="text-alert normal-case tracking-normal">
            {t('panel.bottleneckBadge')}: {t(`sectors.${flow.bottleneck}`)}
          </span>
        )}
      </div>

      <div className="grid grid-cols-3 gap-1.5 text-center tabular-nums">
        <div className={`rounded-xl border px-2 py-2 ${boxClass('roots')}`}>
          <div className="text-[10px] uppercase opacity-80">{t('sectors.roots')}</div>
          <div className="text-xs font-bold mt-0.5">{formatDecimal(flow.rootRate, notation)}/s</div>
        </div>
        <div className={`rounded-xl border px-2 py-2 ${boxClass('trunk')}`}>
          <div className="text-[10px] uppercase opacity-80">{t('sectors.trunk')}</div>
          <div className="text-xs font-bold mt-0.5">{formatDecimal(flow.trunkRate, notation)}/s</div>
        </div>
        <div className={`rounded-xl border px-2 py-2 ${boxClass('canopy')}`}>
          <div className="text-[10px] uppercase opacity-80">{t('sectors.canopy')}</div>
          <div className="text-xs font-bold mt-0.5">{formatDecimal(flow.canopyRate, notation)}/s</div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 text-[11px] tabular-nums">
        <div className="space-y-1">
          <div className="flex justify-between text-slate-300">
            <span>{t('hud.sapBuffer')}</span>
            <span>{formatDecimal(rawSapBuffer, notation)}</span>
          </div>
          <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-emerald-400 transition-[width] duration-150"
              style={{ width: `${subPct}%` }}
            />
          </div>
        </div>
        <div className="space-y-1">
          <div className="flex justify-between text-slate-300">
            <span>{t('hud.canopyBuffer')}</span>
            <span>{formatDecimal(canopySapBuffer, notation)}</span>
          </div>
          <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-sky-400 transition-[width] duration-150"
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
      className={`rounded-2xl border p-3.5 space-y-2.5 transition ${
        isBottleneck
          ? 'border-alert/65 bg-alert/10 shadow-[0_0_18px_rgba(245,158,11,0.16)]'
          : 'border-white/10 bg-white/[0.04]'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <button
          type="button"
          onClick={() => requestCameraJump('trunk')}
          className="text-left min-w-0 cursor-pointer"
        >
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold text-slate-100">{t('panel.trunkTitle')}</span>
            <span className="rounded-md bg-sap/15 px-1.5 py-0.5 text-[11px] font-semibold text-sap tabular-nums">
              {t('actions.level', { level: game.run.trunkLevel })}
            </span>
            {isBottleneck && (
              <span className="rounded-md bg-alert/25 px-1.5 py-0.5 text-[10px] font-bold text-amber-200 uppercase">
                {t('panel.bottleneckBadge')}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-400 mt-0.5">{t('panel.trunkDesc')}</p>
        </button>

        <div className="text-right shrink-0 tabular-nums">
          <div className="text-xs font-bold text-dew">
            {formatDecimal(flow.trunkRate, notation)}/s
          </div>
        </div>
      </div>

      <MilestoneBar level={game.run.trunkLevel} accentClass={isBottleneck ? 'bg-alert' : 'bg-sap'} />

      <div className="flex gap-2">
        <button
          type="button"
          onClick={pulseTrunk}
          disabled={!canPulse}
          className={`min-h-[48px] px-3 rounded-xl border text-xs font-semibold transition shrink-0 ${
            canPulse
              ? 'border-dew/40 bg-dew/15 text-dew hover:bg-dew/25 cursor-pointer'
              : 'border-white/10 bg-white/5 text-slate-500 cursor-not-allowed'
          }`}
        >
          {t('actions.pulse')}
        </button>

        <button
          type="button"
          onClick={upgradeTrunk}
          disabled={!preview.canAfford}
          className={`flex-1 min-h-[48px] rounded-xl px-3.5 text-left flex items-center justify-between gap-2 border transition tabular-nums ${
            preview.canAfford
              ? 'border-sap/55 bg-sap/20 hover:bg-sap/30 text-white cursor-pointer'
              : 'border-white/10 bg-white/5 text-slate-400 cursor-not-allowed'
          }`}
        >
          <span className="text-xs font-bold">
            {t('actions.upgrade')} +{preview.count > 0 ? preview.count : 1}
          </span>
          <span className={`text-xs font-bold ${preview.canAfford ? 'text-lumen' : 'text-slate-400'}`}>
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
        className={`rounded-2xl border p-3.5 space-y-2.5 transition ${
          isBottleneck
            ? 'border-dew/65 bg-dew/12 shadow-[0_0_18px_rgba(56,189,248,0.16)]'
            : 'border-white/10 bg-white/[0.04]'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <button
            type="button"
            onClick={() => requestCameraJump('canopy')}
            className="text-left min-w-0 cursor-pointer"
          >
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-bold text-slate-100">{t('panel.canopyTitle')}</span>
              <span className="rounded-md bg-lumen/15 px-1.5 py-0.5 text-[11px] font-semibold text-lumen tabular-nums">
                {t('actions.level', { level: game.run.canopyLevel })}
              </span>
              {isBottleneck && (
                <span className="rounded-md bg-dew/25 px-1.5 py-0.5 text-[10px] font-bold text-sky-200 uppercase">
                  {t('panel.bottleneckBadge')}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              {t('panel.canopyTierUnlocked', {
                tier: t(currentTierMeta.nameKey),
                altitude: currentTierMeta.altitudeLabel,
              })}
            </p>
            <p className="text-[11px] text-amber-200/80 mt-0.5">
              {t(currentTierMeta.bonusKey)}
            </p>
          </button>

          <div className="text-right shrink-0 tabular-nums">
            <div className="text-xs font-bold text-lumen">
              {formatDecimal(flow.canopyRate, notation)}/s
            </div>
          </div>
        </div>

        <MilestoneBar level={game.run.canopyLevel} accentClass={isBottleneck ? 'bg-dew' : 'bg-lumen'} />

        <div className="flex gap-2">
          <button
            type="button"
            onClick={pulseCanopy}
            disabled={!canPulse}
            className={`min-h-[48px] px-3 rounded-xl border text-xs font-semibold transition shrink-0 ${
              canPulse
                ? 'border-lumen/45 bg-lumen/15 text-lumen hover:bg-lumen/25 cursor-pointer'
                : 'border-white/10 bg-white/5 text-slate-500 cursor-not-allowed'
            }`}
          >
            {t('actions.pulse')}
          </button>

          <button
            type="button"
            onClick={upgradeCanopy}
            disabled={!preview.canAfford}
            className={`flex-1 min-h-[48px] rounded-xl px-3.5 text-left flex items-center justify-between gap-2 border transition tabular-nums ${
              preview.canAfford
                ? 'border-lumen/55 bg-lumen/20 hover:bg-lumen/30 text-white cursor-pointer'
                : 'border-white/10 bg-white/5 text-slate-400 cursor-not-allowed'
            }`}
          >
            <span className="text-xs font-bold">
              {t('actions.upgrade')} +{preview.count > 0 ? preview.count : 1}
            </span>
            <span className={`text-xs font-bold ${preview.canAfford ? 'text-lumen' : 'text-slate-400'}`}>
              {formatDecimal(preview.count > 0 ? preview.totalCost : preview.nextSingleCost, notation)} LM
            </span>
          </button>
        </div>
      </div>

      {showTierUpgrade && nextSkyBarrier && (
        <BarrierCard kind="sky" id={nextSkyBarrier.id} />
      )}

      {showTierUpgrade && game.run.canopyTier >= MAX_CANOPY_TIER && (
        <div className="rounded-xl border border-amber-300/35 bg-purple-950/35 px-3 py-2.5 text-xs text-amber-200">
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
      <div className="rounded-2xl border border-dashed border-white/15 bg-slate-950/45 p-3 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-xs font-semibold text-slate-300">
              #{rootId} · {t(meta.nameKey)}
            </div>
            <div className="text-[11px] text-slate-500">
              {t(biome.nameKey)} · {meta.depthMeters}m
            </div>
          </div>
          <span className="text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-white/5 text-slate-400">
            {t('actions.unlock')}
          </span>
        </div>

        <button
          type="button"
          onClick={() => unlockRoot(rootId)}
          disabled={!canAfford}
          className={`w-full min-h-[48px] rounded-xl px-3.5 border flex items-center justify-between text-xs font-bold tabular-nums transition ${
            canAfford
              ? 'border-emerald-400/60 bg-emerald-500/20 hover:bg-emerald-500/30 text-white cursor-pointer'
              : 'border-white/10 bg-white/5 text-slate-500 cursor-not-allowed'
          }`}
        >
          <span className="truncate pr-2">
            {barrierBlocked && soilBarrier
              ? t('barriers.soilLockedHint', { name: t(soilBarrier.nameKey) })
              : prevUnlocked
                ? t('actions.unlock')
                : t('panel.nextNodeLocked')}
          </span>
          <span className="shrink-0">{formatDecimal(unlockCost, notation)} LM</span>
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
      className="rounded-2xl border p-3 space-y-2 transition"
      style={{
        borderColor: isRootsBottleneck && rootId === 1 ? biome.accent : `${biome.accent}40`,
        backgroundColor: `${biome.bgBottom}66`,
      }}
    >
      <div className="flex items-start justify-between gap-2">
        <button
          type="button"
          onClick={() => requestCameraJump({ rootId })}
          className="text-left min-w-0 cursor-pointer"
        >
          <div className="flex items-center gap-1.5 flex-wrap">
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: biome.accent }}
            />
            <span className="text-xs font-bold text-slate-100 truncate">
              #{rootId} · {t(meta.nameKey)}
            </span>
            <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold text-slate-200 tabular-nums">
              {t('actions.level', { level: node.level })}
            </span>
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
            {meta.depthMeters}m · {t('panel.contribution', { pct })}
          </div>
        </button>

        <div className="text-xs font-bold tabular-nums shrink-0" style={{ color: biome.accent }}>
          {formatDecimal(nodeProd, notation)}/s
        </div>
      </div>

      <MilestoneBar level={node.level} accentClass="bg-emerald-400" />

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => pulseRoot(rootId)}
          className="min-h-[48px] px-3 rounded-xl border border-white/20 bg-white/10 hover:bg-white/15 text-xs font-semibold text-slate-100 transition cursor-pointer shrink-0"
        >
          {t('actions.pulse')}
        </button>

        <button
          type="button"
          onClick={() => upgradeRoot(rootId)}
          disabled={!preview.canAfford}
          className={`flex-1 min-h-[48px] rounded-xl px-3.5 border flex items-center justify-between gap-2 text-xs font-bold tabular-nums transition ${
            preview.canAfford
              ? 'border-emerald-400/55 bg-emerald-500/20 hover:bg-emerald-500/30 text-white cursor-pointer'
              : 'border-white/10 bg-white/5 text-slate-400 cursor-not-allowed'
          }`}
        >
          <span>
            {t('actions.upgrade')} +{preview.count > 0 ? preview.count : 1}
          </span>
          <span className={preview.canAfford ? 'text-lumen' : 'text-slate-400'}>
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
    <div className="space-y-4">
      <div className="rounded-2xl border border-cyan-400/35 bg-cyan-950/20 p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-cyan-200">
            💾 {t('save.sectionTitle')}
          </h3>
        </div>
        <div className="text-[11px] text-slate-300 tabular-nums">
          {lastSavedAt
            ? t('save.lastSaved', {
                time: new Date(lastSavedAt).toLocaleTimeString('pt-BR'),
              })
            : t('save.notSavedYet')}
        </div>
        <p className="text-[10px] text-slate-400">{t('save.autosaveHint')}</p>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => void handleSaveNow()}
            className="min-h-[42px] rounded-xl border border-white/15 bg-white/8 hover:bg-white/14 text-xs font-semibold text-white cursor-pointer transition"
          >
            {justSaved ? `✓ ${t('save.savedToast')}` : t('save.saveNow')}
          </button>
          <button
            type="button"
            onClick={() => setSaveTransferModalOpen(true)}
            className="min-h-[42px] rounded-xl border border-cyan-400/55 bg-cyan-500/20 hover:bg-cyan-500/30 text-[11px] font-bold text-cyan-100 cursor-pointer transition"
          >
            {t('save.openTransfer')}
          </button>
        </div>
      </div>

      <div className="rounded-2xl border border-emerald-400/30 bg-emerald-950/20 p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-200">
            📲 {t('pwa.title')}
          </h3>
          <span
            className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
              pwa.isOnline
                ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                : 'border-amber-400/40 bg-amber-500/15 text-amber-200'
            }`}
          >
            {pwa.isOnline ? t('pwa.statusOnline') : t('pwa.statusOffline')}
          </span>
        </div>

        <p className="text-[11px] text-slate-300">
          {pwa.swControlling ? `✓ ${t('pwa.offlineReady')}` : t('pwa.offlinePending')}
        </p>

        {pwa.isInstalled ? (
          <div className="rounded-xl border border-emerald-400/45 bg-emerald-500/15 px-3 py-2 text-xs font-bold text-emerald-200 text-center">
            ✓ {t('pwa.installedBadge')}
          </div>
        ) : pwa.canPromptInstall ? (
          <button
            type="button"
            onClick={() => void pwa.promptInstall()}
            className="w-full min-h-[44px] rounded-xl border border-emerald-400/60 bg-emerald-500/25 hover:bg-emerald-500/35 text-xs font-bold text-white cursor-pointer transition"
          >
            📲 {t('pwa.installBtn')}
          </button>
        ) : (
          <p className="text-[10px] text-slate-400 leading-relaxed">
            {pwa.isIos ? t('pwa.iosHint') : t('pwa.browserHint')}
          </p>
        )}
      </div>

      <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3.5 space-y-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
          {t('settings.notation')}
        </h3>
        <div className="grid grid-cols-3 gap-1.5">
          {(['short', 'scientific', 'engineering'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => updateSettings({ notation: mode })}
              className={`min-h-[40px] rounded-xl border px-2 text-[11px] font-semibold cursor-pointer transition ${
                settings.notation === mode
                  ? 'border-sap/55 bg-sap/20 text-sap'
                  : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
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

      <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3.5 space-y-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
          {t('settings.audio')}
        </h3>
        <label className="flex items-center justify-between text-xs text-slate-200 cursor-pointer">
          <span>{t('settings.muted')}</span>
          <input
            type="checkbox"
            checked={settings.muted}
            onChange={(e) => updateSettings({ muted: e.target.checked })}
            className="w-5 h-5 accent-emerald-400 cursor-pointer"
          />
        </label>
        <div className="space-y-1">
          <div className="flex justify-between text-xs text-slate-300 tabular-nums">
            <span>{t('settings.sfxVolume')}</span>
            <span>{Math.round(settings.sfxVolume * 100)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={settings.sfxVolume}
            onChange={(e) => updateSettings({ sfxVolume: Number(e.target.value) })}
            className="w-full accent-emerald-400 cursor-pointer"
          />
        </div>
        <div className="space-y-1">
          <div className="flex justify-between text-xs text-slate-300 tabular-nums">
            <span>{t('settings.ambientVolume')}</span>
            <span>{Math.round(settings.ambientVolume * 100)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={settings.ambientVolume}
            onChange={(e) => updateSettings({ ambientVolume: Number(e.target.value) })}
            className="w-full accent-cyan-400 cursor-pointer"
          />
          <p className="text-[10px] text-slate-400">{t('settings.ambientHint')}</p>
        </div>
      </div>

      <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3.5 space-y-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
          {t('settings.accessibility')}
        </h3>
        <label className="flex items-center justify-between gap-2 text-xs text-slate-200 cursor-pointer">
          <span>{t('settings.reducedMotion')}</span>
          <input
            type="checkbox"
            checked={settings.reducedMotion}
            onChange={(e) => updateSettings({ reducedMotion: e.target.checked })}
            className="w-5 h-5 accent-emerald-400 cursor-pointer shrink-0"
          />
        </label>
        <label className="flex items-center justify-between gap-2 text-xs text-slate-200 cursor-pointer">
          <span>{t('settings.batterySaver')}</span>
          <input
            type="checkbox"
            checked={settings.batterySaver}
            onChange={(e) => updateSettings({ batterySaver: e.target.checked })}
            className="w-5 h-5 accent-emerald-400 cursor-pointer shrink-0"
          />
        </label>
      </div>

      <div className="hidden min-[900px]:block rounded-2xl border border-white/10 bg-white/[0.04] p-3.5 space-y-2 text-xs text-slate-300">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
          {t('settings.shortcutsTitle')}
        </h3>
        <div className="flex justify-between"><span className="text-slate-400">W / S · ↑ / ↓</span><span>{t('settings.shortcutMove')}</span></div>
        <div className="flex justify-between"><span className="text-slate-400">Espaço</span><span>{t('settings.shortcutPulse')}</span></div>
        <div className="flex justify-between"><span className="text-slate-400">B</span><span>{t('settings.shortcutBottleneck')}</span></div>
        <div className="flex justify-between"><span className="text-slate-400">1–7</span><span>{t('settings.shortcutTabs')}</span></div>
        <div className="flex justify-between"><span className="text-slate-400">Shift</span><span>{t('settings.shortcutShift')}</span></div>
      </div>

      {debugEnabled && (
        <div className="rounded-2xl border border-amber-400/45 bg-amber-950/25 p-3.5 space-y-2">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-amber-200">
              🧪 {t('debug.title')}
            </h3>
            <p className="text-[10px] text-amber-100/75 mt-0.5">{t('debug.subtitle')}</p>
          </div>
          <div className="grid grid-cols-1 gap-1.5">
            <button
              type="button"
              onClick={debugPrepareEnding}
              className="min-h-[40px] rounded-xl border border-amber-300/50 bg-amber-500/20 hover:bg-amber-500/30 text-[11px] font-bold text-amber-100 cursor-pointer"
            >
              {t('debug.prepareEnding')}
            </button>
            <button
              type="button"
              onClick={() => {
                debugPrepareEnding();
                openEndingRitual();
              }}
              className="min-h-[40px] rounded-xl border border-pink-300/55 bg-pink-500/25 hover:bg-pink-500/35 text-[11px] font-bold text-white cursor-pointer"
            >
              {t('debug.openRitual')}
            </button>
            <button
              type="button"
              onClick={debugUnlockEndless}
              className="min-h-[40px] rounded-xl border border-purple-300/55 bg-purple-500/25 hover:bg-purple-500/35 text-[11px] font-bold text-white cursor-pointer"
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
        className="w-full min-h-[44px] rounded-xl border border-red-400/30 bg-red-500/10 hover:bg-red-500/20 text-xs font-semibold text-red-200 cursor-pointer transition"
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
        className="min-h-[44px] rounded-xl border border-white/15 bg-white/5 text-xs font-semibold text-slate-200 cursor-pointer"
      >
        {t('settings.cancel')}
      </button>
      <button
        type="button"
        onClick={() => {
          onConfirm();
          setConfirming(false);
        }}
        className="min-h-[44px] rounded-xl border border-red-400/60 bg-red-500/30 text-xs font-bold text-white cursor-pointer"
      >
        {t('settings.resetConfirm')}
      </button>
    </div>
  );
}

function CanopyBranchesAccordion({ canopyTier }: { canopyTier: number }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="rounded-2xl border border-white/10 bg-slate-950/45 overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="w-full px-3.5 py-2.5 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-amber-200/90 hover:bg-white/[0.04] cursor-pointer"
      >
        <span>✨ {t('panel.canopyBranchesTitle')} ({canopyTier}/{MAX_CANOPY_TIER})</span>
        <span className="text-slate-400">{expanded ? '▲' : '▼'}</span>
      </button>
      {expanded && (
        <div className="p-3 pt-1 space-y-2 border-t border-white/8">
          {CANOPY_TIERS.map((tier) => {
            const unlocked = canopyTier >= tier.id;
            return (
              <div
                key={tier.id}
                className={`rounded-xl border p-3 space-y-1.5 ${
                  unlocked
                    ? 'border-white/15 bg-white/[0.04]'
                    : 'border-dashed border-white/10 bg-slate-950/40 opacity-65'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-bold">
                  <span style={{ color: tier.glowColor }}>
                    {tier.id}. {t(tier.nameKey)}
                  </span>
                  <span className="text-[10px] text-slate-400">{tier.altitudeLabel}</span>
                </div>
                <p className="text-[11px] text-slate-300">{t(tier.bonusKey)}</p>
                <div className="flex flex-wrap gap-1 pt-0.5">
                  {tier.branchKeys.map((bKey) => (
                    <span
                      key={bKey}
                      className="rounded-md bg-white/8 px-2 py-0.5 text-[10px] text-slate-200"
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
    icon: string;
    badge?: string | number;
    badgeTone?: string;
  }> = [
    { id: 'tree', label: t('tabs.tree'), icon: '🌳' },
    { id: 'roots', label: t('tabs.roots'), icon: '🌱' },
    { id: 'guardians', label: t('tabs.guardians'), icon: '🦋' },
    {
      id: 'mutations',
      label: t('tabs.mutations'),
      icon: '🍂',
      badge: canPollinate ? '!' : undefined,
      badgeTone: 'bg-pollen text-slate-950',
    },
    {
      id: 'planets',
      label: t('tabs.planets'),
      icon: '🪐',
      badge: planetReady ? '!' : undefined,
      badgeTone: 'bg-cosmic text-slate-950',
    },
    {
      id: 'journal',
      label: t('tabs.journal'),
      icon: '📖',
      badge: unreadJournalCount > 0 ? unreadJournalCount : undefined,
      badgeTone: 'bg-emerald-400 text-slate-950',
    },
    { id: 'settings', label: t('tabs.settings'), icon: '⚙️' },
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
        className="grid grid-cols-7 gap-0.5 px-1.5 pt-1 pb-2 shrink-0"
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
              className={`relative min-h-[44px] rounded-xl px-0.5 text-[9px] font-semibold flex flex-col items-center justify-center gap-0.5 border transition cursor-pointer ${
                active
                  ? 'border-sap/50 bg-sap/18 text-white'
                  : 'border-white/8 bg-white/[0.03] text-slate-400 hover:text-slate-200 hover:bg-white/[0.07]'
              }`}
            >
              <span className="text-xs leading-none" aria-hidden="true">
                {tab.icon}
              </span>
              <span className="truncate max-w-full">{tab.label}</span>
              {tab.badge !== undefined && (
                <span
                  className={`absolute -top-1 -right-0.5 min-w-[16px] h-[16px] px-1 rounded-full text-[9px] font-extrabold flex items-center justify-center ${
                    tab.badgeTone ?? 'bg-amber-400 text-slate-950'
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
        <div className="px-3 pb-2.5 shrink-0">
          <BuyModeToggle />
        </div>
      )}

      <div className="flex-1 min-h-0 overflow-y-auto astra-scroll px-3 pb-safe space-y-3">
        {activeTab === 'tree' && (
          <>
            <FlowDiagnosticBar />
            <TrunkUpgradeCard />
            <CanopyUpgradeCard showTierUpgrade />
            <CanopyBranchesAccordion canopyTier={canopyTier} />
            <div className="space-y-2">
              <div className="flex items-center justify-between px-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-300/90">
                  {t('sectors.roots')} (1–{nextUnlockableId}/{MAX_ROOT_NODE})
                </span>
                <span className="text-[10px] text-slate-400">{t('panel.tapToPulse')}</span>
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
                    className="px-1 text-[11px] font-bold uppercase tracking-wider"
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
            <div className="rounded-xl border border-emerald-400/20 bg-emerald-950/30 px-3 py-2.5 text-xs text-emerald-200/90">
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

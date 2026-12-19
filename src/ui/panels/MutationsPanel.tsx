import { useState } from 'react';
import {
  areMutationPrerequisitesMet,
  canBuyMutation,
  formatDecimal,
  getMutationCost,
  getMutationLevel,
  getUnlockedMutationCountInBranch,
  hasAutoBreakBarriersMutation,
  previewPollination,
  type AutoBuyerMode,
} from '../../core';
import {
  getMutationDefinition,
  getMutationsByBranch,
  MUTATION_BRANCHES,
  type MutationBranch,
  type MutationDefinition,
} from '../../data/mutations';
import { t, type TranslationKey } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';

function MutationNodeCard({
  def,
  accent,
}: {
  def: MutationDefinition;
  accent: string;
}) {
  const game = useGameStore((s) => s.game);
  const buyMutation = useGameStore((s) => s.buyMutation);
  const notation = game.settings.notation;

  const level = getMutationLevel(game, def.id);
  const maxed = level >= def.maxLevel;
  const prereqsMet = areMutationPrerequisitesMet(game, def.id);
  const canBuy = canBuyMutation(game, def.id);
  const cost = getMutationCost(def.id, level);

  const reqNames = def.requires
    .map((reqId) => {
      const reqDef = getMutationDefinition(reqId);
      return reqDef ? t(reqDef.nameKey as TranslationKey) : reqId;
    })
    .join(', ');

  return (
    <div
      className={`rounded-2xl border p-3 space-y-2 transition ${
        maxed
          ? 'bg-white/[0.06]'
          : prereqsMet
            ? 'border-white/12 bg-white/[0.035]'
            : 'border-dashed border-white/10 bg-slate-950/50 opacity-65'
      }`}
      style={{
        borderColor: maxed
          ? `${accent}80`
          : canBuy
            ? `${accent}66`
            : undefined,
      }}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2.5 min-w-0">
          <span className="text-lg leading-none mt-0.5 shrink-0" aria-hidden="true">
            {def.icon}
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-xs font-bold text-slate-100">
                {t(def.nameKey as TranslationKey)}
              </span>
              <span
                className="rounded px-1.5 py-0.5 text-[10px] font-bold tabular-nums"
                style={{ backgroundColor: `${accent}22`, color: accent }}
              >
                {level}/{def.maxLevel}
              </span>
            </div>
            <p className="text-[11px] text-slate-300 mt-0.5 leading-snug">
              {t(def.descKey as TranslationKey)}
            </p>
            {!prereqsMet && reqNames && (
              <p className="text-[10px] text-amber-300/85 mt-1">
                🔒 {t('mutations.lockedReq', { names: reqNames })}
              </p>
            )}
          </div>
        </div>
      </div>

      {maxed ? (
        <div
          className="w-full min-h-[38px] rounded-xl border px-3 flex items-center justify-center text-[11px] font-bold tracking-wider"
          style={{ borderColor: `${accent}55`, backgroundColor: `${accent}18`, color: accent }}
        >
          ✓ {t('mutations.maxed')}
        </div>
      ) : (
        <button
          type="button"
          onClick={() => buyMutation(def.id)}
          disabled={!canBuy}
          className={`w-full min-h-[46px] rounded-xl px-3.5 border flex items-center justify-between text-xs font-bold tabular-nums transition ${
            canBuy
              ? 'border-pollen/65 bg-pollen/20 hover:bg-pollen/30 text-white cursor-pointer'
              : 'border-white/10 bg-white/5 text-slate-500 cursor-not-allowed'
          }`}
        >
          <span>{t('mutations.buy')}</span>
          <span className={canBuy ? 'text-amber-200' : 'text-slate-500'}>
            🍂 {formatDecimal(cost, notation)} {t('resources.pollenShort')}
          </span>
        </button>
      )}
    </div>
  );
}

export function MutationsPanel() {
  const game = useGameStore((s) => s.game);
  const setPollinateModalOpen = useGameStore((s) => s.setPollinateModalOpen);
  const setAutoBuyerMode = useGameStore((s) => s.setAutoBuyerMode);
  const setAutoBreakBarriersEnabled = useGameStore((s) => s.setAutoBreakBarriersEnabled);
  const setAutoPollinateConfig = useGameStore((s) => s.setAutoPollinateConfig);
  const [branch, setBranch] = useState<MutationBranch>('roots');

  const notation = game.settings.notation;
  const preview = previewPollination(game);
  const passiveBonusPct = Math.round(preview.currentPassiveMult.sub(1).mul(100).toNumber());
  const progressPct = Math.round(preview.progressToNextPollen * 100);

  const hasAutoBuyer = getMutationLevel(game, 'auto_buyer') >= 1;
  const hasAutoBreak = hasAutoBreakBarriersMutation(game);
  const hasAutoPollinate = game.meta.completedPlanets.includes('vespera');
  const branchMeta = MUTATION_BRANCHES.find((b) => b.id === branch)!;
  const branchNodes = getMutationsByBranch(branch);
  const tiers: readonly (1 | 2 | 3 | 4)[] = [1, 2, 3, 4];

  return (
    <div className="space-y-3">
      {/* Pollination Hero Card */}
      <div
        className={`rounded-2xl border p-3.5 space-y-2.5 transition ${
          preview.canPollinate
            ? 'border-pollen/70 bg-gradient-to-br from-amber-950/60 to-orange-950/40 shadow-[0_0_24px_rgba(251,146,60,0.18)]'
            : 'border-white/12 bg-slate-950/65'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-pollen">
              🍂 {t('pollination.title')}
            </h3>
            <p className="text-[11px] text-slate-300 mt-0.5 leading-snug">
              {t('pollination.subtitle')}
            </p>
          </div>
          <div className="text-right shrink-0 tabular-nums">
            <div className="text-sm font-bold text-amber-200">
              {formatDecimal(game.meta.pollen, notation)} POL
            </div>
            <div className="text-[10px] text-amber-300/80">
              {t('pollination.lifetimeBonus', { pct: passiveBonusPct })}
            </div>
          </div>
        </div>

        <div className="space-y-1 tabular-nums">
          <div className="flex items-center justify-between text-[11px]">
            <span className={preview.canPollinate ? 'font-bold text-amber-200' : 'text-slate-400'}>
              {preview.canPollinate
                ? t('pollination.pendingGain', {
                    amount: formatDecimal(preview.pollenGain, notation),
                  })
                : t('pollination.minRequirement')}
            </span>
            <span className="text-slate-400 shrink-0 ml-2">{progressPct}%</span>
          </div>
          <div className="h-2 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-orange-400 to-yellow-300 transition-[width] duration-200"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <div className="text-[10px] text-slate-400">
            {t('pollination.nextPollenAt', {
              amount: formatDecimal(preview.nextPollenLumenTarget, notation),
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setPollinateModalOpen(true)}
          disabled={!preview.canPollinate}
          className={`w-full min-h-[48px] rounded-xl border text-xs font-bold transition ${
            preview.canPollinate
              ? 'border-amber-300/70 bg-pollen/30 hover:bg-pollen/40 text-white cursor-pointer'
              : 'border-white/10 bg-white/5 text-slate-500 cursor-not-allowed'
          }`}
        >
          🍂 {t('pollination.action')}
          {preview.canPollinate ? ` (+${formatDecimal(preview.pollenGain, notation)} POL)` : ''}
        </button>
      </div>

      {/* Automation QoL Controls */}
      {(hasAutoBuyer || hasAutoBreak || hasAutoPollinate) && (
        <div className="rounded-2xl border border-cosmic/40 bg-purple-950/30 p-3 space-y-2.5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-purple-200">
            🤖 {t('mutations.automationTitle')}
          </div>

          {hasAutoBuyer && (
            <div className="space-y-1.5">
              <div className="text-[11px] text-slate-300">{t('mutations.autoBuyerLabel')}</div>
              <div className="grid grid-cols-3 gap-1.5">
                {(['off', 'bottleneck', 'cheapest'] as AutoBuyerMode[]).map((mode) => {
                  const active = game.meta.autoBuyerMode === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setAutoBuyerMode(mode)}
                      className={`min-h-[40px] rounded-xl border px-1.5 text-[10px] font-semibold transition cursor-pointer ${
                        active
                          ? 'border-cosmic/70 bg-cosmic/25 text-white'
                          : 'border-white/10 bg-white/5 text-slate-400 hover:bg-white/10'
                      }`}
                    >
                      {t(`mutations.autoBuyerModes.${mode}` as TranslationKey)}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {hasAutoBreak && (
            <label className="flex items-start justify-between gap-2 text-xs text-slate-200 cursor-pointer pt-1">
              <div>
                <div className="font-semibold">{t('mutations.autoBreakLabel')}</div>
                <div className="text-[10px] text-slate-400">{t('mutations.autoBreakHint')}</div>
              </div>
              <input
                type="checkbox"
                checked={game.meta.autoBreakBarriersEnabled}
                onChange={(e) => setAutoBreakBarriersEnabled(e.target.checked)}
                className="w-5 h-5 mt-0.5 accent-purple-400 cursor-pointer shrink-0"
              />
            </label>
          )}

          {hasAutoPollinate && (
            <div className="space-y-1.5 pt-1 border-t border-white/10">
              <label className="flex items-start justify-between gap-2 text-xs text-slate-200 cursor-pointer">
                <div>
                  <div className="font-semibold">{t('planets.autoPollinateLabel')}</div>
                  <div className="text-[10px] text-slate-400">
                    {t('planets.autoPollinateHint', { mult: game.meta.autoPollinateMultiplier })}
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={game.meta.autoPollinateEnabled}
                  onChange={(e) => setAutoPollinateConfig(e.target.checked)}
                  className="w-5 h-5 mt-0.5 accent-amber-400 cursor-pointer shrink-0"
                />
              </label>
              <div className="grid grid-cols-4 gap-1">
                {[1, 2, 5, 10].map((mult) => (
                  <button
                    key={mult}
                    type="button"
                    onClick={() => setAutoPollinateConfig(game.meta.autoPollinateEnabled, mult)}
                    className={`min-h-[32px] rounded-lg border text-[10px] font-bold cursor-pointer ${
                      game.meta.autoPollinateMultiplier === mult
                        ? 'border-amber-300/70 bg-amber-500/25 text-amber-100'
                        : 'border-white/10 bg-white/5 text-slate-400'
                    }`}
                  >
                    {mult}×
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 4 Branches Selector */}
      <div className="grid grid-cols-4 gap-1.5">
        {MUTATION_BRANCHES.map((b) => {
          const active = branch === b.id;
          const unlockedCount = getUnlockedMutationCountInBranch(game, b.id);
          return (
            <button
              key={b.id}
              type="button"
              onClick={() => setBranch(b.id)}
              className={`min-h-[54px] rounded-xl border px-1.5 py-1 flex flex-col items-center justify-center gap-0.5 transition cursor-pointer ${
                active
                  ? 'bg-white/12 text-white'
                  : 'border-white/10 bg-white/[0.03] text-slate-400 hover:bg-white/[0.07]'
              }`}
              style={{ borderColor: active ? `${b.accent}88` : undefined }}
            >
              <span className="text-sm leading-none" aria-hidden="true">
                {b.icon}
              </span>
              <span className="text-[10px] font-bold truncate max-w-full">
                {t(b.nameKey as TranslationKey)}
              </span>
              <span className="text-[9px] tabular-nums opacity-80">{unlockedCount}/7</span>
            </button>
          );
        })}
      </div>

      {/* Selected Branch Header */}
      <div className="px-1">
        <div className="text-xs font-bold" style={{ color: branchMeta.accent }}>
          {branchMeta.icon} {t(branchMeta.nameKey as TranslationKey)}
        </div>
        <p className="text-[11px] text-slate-400">
          {t(branchMeta.descKey as TranslationKey)}
        </p>
      </div>

      {/* Tier 1 -> Tier 4 Tree Nodes */}
      <div className="space-y-3">
        {tiers.map((tier) => {
          const tierNodes = branchNodes.filter((n) => n.tier === tier);
          if (tierNodes.length === 0) return null;
          return (
            <div key={tier} className="space-y-2">
              <div className="flex items-center gap-2 px-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  {t('mutations.tier', { tier })}
                </span>
                <span className="h-px flex-1 bg-white/10" />
              </div>
              {tierNodes.map((node) => (
                <MutationNodeCard key={node.id} def={node} accent={branchMeta.accent} />
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}

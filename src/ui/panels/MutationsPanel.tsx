import { useState, type ReactNode } from 'react';
import {
  areMutationPrerequisitesMet,
  canBuyMutation,
  formatDecimal,
  formatMultiplierBonus,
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
import {
  AutomationIcon,
  CanopyIcon,
  CheckIcon,
  GuardianIcon,
  LockIcon,
  PollenIcon,
  RootIcon,
  TrunkIcon,
} from '../icons/GameIcons';

function branchIcon(branch: MutationBranch, size = 15): ReactNode {
  if (branch === 'roots') return <RootIcon size={size} />;
  if (branch === 'xylem') return <TrunkIcon size={size} />;
  if (branch === 'canopy') return <CanopyIcon size={size} />;
  return <GuardianIcon size={size} />;
}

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
      className={`rounded-xl border p-3 space-y-2 transition ${
        maxed
          ? 'bg-card border-line shadow-xs'
          : prereqsMet
            ? 'game-card'
            : 'border-dashed border-line-strong bg-parchment/80 opacity-75'
      }`}
      style={{
        borderLeftWidth: 4,
        borderLeftColor: maxed || canBuy ? accent : '#C7BAA4',
      }}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs font-bold text-ink">
              {t(def.nameKey as TranslationKey)}
            </span>
            <span
              className="rounded px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums"
              style={{ backgroundColor: `${accent}1A`, color: accent }}
            >
              {level}/{def.maxLevel}
            </span>
          </div>
          <p className="text-[11px] text-ink-muted mt-0.5 leading-snug">
            {t(def.descKey as TranslationKey)}
          </p>
          {!prereqsMet && reqNames && (
            <p className="text-[10.5px] font-semibold text-alert mt-1 flex items-center gap-1">
              <LockIcon size={11} className="shrink-0" />
              <span>{t('mutations.lockedReq', { names: reqNames })}</span>
            </p>
          )}
        </div>
      </div>

      {maxed ? (
        <div
          className="w-full min-h-[36px] rounded-lg border px-3 flex items-center justify-center gap-1.5 text-[11px] font-extrabold tracking-wider"
          style={{ borderColor: `${accent}45`, backgroundColor: `${accent}14`, color: accent }}
        >
          <CheckIcon size={13} />
          <span>{t('mutations.maxed')}</span>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => buyMutation(def.id)}
          disabled={!canBuy}
          className={`w-full min-h-[42px] rounded-xl px-3.5 flex items-center justify-between text-xs font-bold tabular-nums transition ${
            canBuy ? 'game-btn-pollen cursor-pointer' : 'game-btn-disabled'
          }`}
        >
          <span>{t('mutations.buy')}</span>
          <span className="inline-flex items-center gap-1 font-extrabold">
            <PollenIcon size={13} />
            {formatDecimal(cost, notation)} {t('resources.pollenShort')}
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
  const passiveBonusLabel = formatMultiplierBonus(preview.currentPassiveMult, notation);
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
        className={`game-card rounded-xl p-3.5 space-y-2.5 border-l-4 border-l-pollen ${
          preview.canPollinate ? 'bg-pollen-soft/60' : ''
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-pollen flex items-center gap-1.5">
              <PollenIcon size={14} />
              <span>Polinização (Renascimento)</span>
            </h3>
            <p className="text-[11px] text-ink-muted mt-0.5 leading-snug">
              Reinicie a árvore para ganhar Pólen e desbloquear bônus permanentes.
            </p>
          </div>
          <div className="text-right shrink-0 tabular-nums">
            <div className="text-sm font-extrabold text-pollen">
              {formatDecimal(game.meta.pollen, notation)} POL
            </div>
            <div className="text-[10px] font-semibold text-ink-muted">
              {t('pollination.lifetimeBonus', { bonus: passiveBonusLabel })}
            </div>
          </div>
        </div>

        <div className="space-y-1 tabular-nums">
          <div className="flex items-center justify-between text-[11px]">
            <span className={preview.canPollinate ? 'font-bold text-pollen' : 'text-ink-muted'}>
              {preview.canPollinate
                ? t('pollination.pendingGain', {
                    amount: formatDecimal(preview.pollenGain, notation),
                  })
                : t('pollination.minRequirement', {
                    minReward: formatDecimal(preview.minRewardAtThreshold, notation),
                  })}
            </span>
            <span className="font-bold text-ink-muted shrink-0 ml-2">{progressPct}%</span>
          </div>
          <div className="h-2 rounded-full bg-well border border-line/60 overflow-hidden">
            <div
              className="h-full rounded-full bg-pollen-bright transition-[width] duration-200"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <div className="text-[10.5px] text-ink-soft">
            {t('pollination.nextPollenAt', {
              amount: formatDecimal(preview.nextPollenLumenTarget, notation),
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setPollinateModalOpen(true)}
          disabled={!preview.canPollinate}
          className={`w-full min-h-[44px] rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
            preview.canPollinate ? 'game-btn-pollen cursor-pointer' : 'game-btn-disabled'
          }`}
        >
          <PollenIcon size={14} />
          <span>
            {t('pollination.action')}
            {preview.canPollinate ? ` (+${formatDecimal(preview.pollenGain, notation)} POL)` : ''}
          </span>
        </button>
      </div>

      {/* Automation QoL Controls */}
      {(hasAutoBuyer || hasAutoBreak || hasAutoPollinate) && (
        <div className="game-card rounded-xl p-3 space-y-2.5 border-l-4 border-l-cosmic">
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-cosmic flex items-center gap-1.5">
            <AutomationIcon size={14} />
            <span>{t('mutations.automationTitle')}</span>
          </div>

          {hasAutoBuyer && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold text-ink-muted">
                {t('mutations.autoBuyerLabel')}
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(['off', 'bottleneck', 'cheapest'] as AutoBuyerMode[]).map((mode) => {
                  const active = game.meta.autoBuyerMode === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setAutoBuyerMode(mode)}
                      className={`min-h-[36px] rounded-lg border px-1.5 text-[10.5px] font-bold transition cursor-pointer ${
                        active
                          ? 'border-cosmic bg-cosmic-soft text-cosmic'
                          : 'border-line bg-parchment text-ink-muted hover:text-ink'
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
            <label className="flex items-start justify-between gap-2 text-xs text-ink cursor-pointer pt-1">
              <div>
                <div className="font-bold">{t('mutations.autoBreakLabel')}</div>
                <div className="text-[10.5px] text-ink-muted">{t('mutations.autoBreakHint')}</div>
              </div>
              <input
                type="checkbox"
                checked={game.meta.autoBreakBarriersEnabled}
                onChange={(e) => setAutoBreakBarriersEnabled(e.target.checked)}
                className="w-5 h-5 mt-0.5 accent-[#54418C] cursor-pointer shrink-0"
              />
            </label>
          )}

          {hasAutoPollinate && (
            <div className="space-y-1.5 pt-2 border-t border-line">
              <label className="flex items-start justify-between gap-2 text-xs text-ink cursor-pointer">
                <div>
                  <div className="font-bold">{t('planets.autoPollinateLabel')}</div>
                  <div className="text-[10.5px] text-ink-muted">
                    {t('planets.autoPollinateHint', { mult: game.meta.autoPollinateMultiplier })}
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={game.meta.autoPollinateEnabled}
                  onChange={(e) => setAutoPollinateConfig(e.target.checked)}
                  className="w-5 h-5 mt-0.5 accent-[#B85020] cursor-pointer shrink-0"
                />
              </label>
              <div className="grid grid-cols-4 gap-1">
                {[1, 2, 5, 10].map((mult) => (
                  <button
                    key={mult}
                    type="button"
                    onClick={() => setAutoPollinateConfig(game.meta.autoPollinateEnabled, mult)}
                    className={`min-h-[32px] rounded-lg border text-[10.5px] font-bold cursor-pointer ${
                      game.meta.autoPollinateMultiplier === mult
                        ? 'border-pollen bg-pollen-soft text-pollen'
                        : 'border-line bg-parchment text-ink-muted'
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

      {/* 4 Branches Selector with live affordable indicator */}
      <div className="grid grid-cols-4 gap-1.5">
        {MUTATION_BRANCHES.map((b) => {
          const active = branch === b.id;
          const unlockedCount = getUnlockedMutationCountInBranch(game, b.id);
          const hasAffordable = getMutationsByBranch(b.id).some((m) => canBuyMutation(game, m.id));
          return (
            <button
              key={b.id}
              type="button"
              onClick={() => setBranch(b.id)}
              className={`relative min-h-[54px] rounded-xl border px-1.5 py-1.5 flex flex-col items-center justify-center gap-0.5 transition cursor-pointer ${
                active
                  ? 'bg-card text-ink shadow-xs'
                  : 'border-line bg-well/60 text-ink-muted hover:bg-card/70'
              }`}
              style={{
                borderColor: active ? b.accent : undefined,
                color: active ? b.accent : undefined,
              }}
            >
              {hasAffordable && (
                <span
                  className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-pollen ring-2 ring-card"
                  aria-hidden="true"
                />
              )}
              {branchIcon(b.id, 15)}
              <span className="text-[10px] font-bold truncate max-w-full">
                {t(b.nameKey as TranslationKey)}
              </span>
              <span className="text-[9px] font-bold tabular-nums opacity-75">
                {unlockedCount}/7
              </span>
            </button>
          );
        })}
      </div>

      {/* Selected Branch Header */}
      <div className="px-1">
        <div
          className="text-xs font-extrabold flex items-center gap-1.5"
          style={{ color: branchMeta.accent }}
        >
          {branchIcon(branchMeta.id, 14)}
          <span>{t(branchMeta.nameKey as TranslationKey)}</span>
        </div>
        <p className="text-[11px] text-ink-muted">{t(branchMeta.descKey as TranslationKey)}</p>
      </div>

      {/* Tier 1 -> Tier 4 Tree Nodes */}
      <div className="space-y-3">
        {tiers.map((tier) => {
          const tierNodes = branchNodes.filter((n) => n.tier === tier);
          if (tierNodes.length === 0) return null;
          return (
            <div key={tier} className="space-y-2">
              <div className="flex items-center gap-2 px-1">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-ink-soft">
                  {t('mutations.tier', { tier })}
                </span>
                <span className="h-px flex-1 bg-line" />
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

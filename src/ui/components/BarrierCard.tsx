import {
  evaluateSkyBarrier,
  evaluateSoilBarrier,
  formatDecimal,
} from '../../core';
import { getSkyBarrierById, getSoilBarrierById } from '../../data/barriers';
import { t, type TranslationKey } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import { BarrierIcon, CheckIcon, DewIcon, LumenIcon, SparkleIcon } from '../icons/GameIcons';

interface BarrierCardProps {
  kind: 'soil' | 'sky';
  id: number;
}

export function BarrierCard({ kind, id }: BarrierCardProps) {
  const game = useGameStore((s) => s.game);
  const breakSoilBarrier = useGameStore((s) => s.breakSoilBarrier);
  const breakSkyBarrier = useGameStore((s) => s.breakSkyBarrier);

  const def = kind === 'soil' ? getSoilBarrierById(id) : getSkyBarrierById(id);
  if (!def) {
    return null;
  }

  const nowMs = game.lastTickAt || Date.now();
  const evaluation =
    kind === 'soil'
      ? evaluateSoilBarrier(game, id, nowMs)
      : evaluateSkyBarrier(game, id, nowMs);
  const notation = game.settings.notation;

  if (evaluation.broken) {
    return (
      <div className="rounded-xl border border-sap/28 bg-sap-soft px-3 py-2 flex items-center justify-between text-xs">
        <div className="flex items-center gap-2 text-sap font-semibold">
          <CheckIcon size={14} className="shrink-0" />
          <span>{t(def.nameKey)}</span>
        </div>
        <span className="text-[10px] font-bold uppercase tracking-wider text-sap">
          {t('barriers.broken')}
        </span>
      </div>
    );
  }

  const onBreak = () => {
    if (kind === 'soil') {
      breakSoilBarrier(id);
    } else {
      breakSkyBarrier(id);
    }
  };

  return (
    <div
      className="game-card rounded-xl p-3.5 space-y-2.5"
      style={{ borderLeftWidth: 4, borderLeftColor: def.accentColor }}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <BarrierIcon size={14} style={{ color: def.accentColor }} />
            <span
              className="text-[10px] font-extrabold uppercase tracking-wider"
              style={{ color: def.accentColor }}
            >
              {kind === 'soil' ? t('barriers.soilTitle') : t('barriers.skyTitle')}
            </span>
          </div>
          <h2 className="text-sm font-bold text-ink mt-0.5">{t(def.nameKey)}</h2>
          <p className="text-[11px] text-ink-muted leading-snug mt-0.5">{t(def.descKey)}</p>
        </div>
      </div>

      {evaluation.discountApplied && (
        <div className="rounded-lg border border-dew/35 bg-dew-soft px-2.5 py-1.5 text-[11px] font-bold text-dew flex items-center gap-1.5">
          <SparkleIcon size={13} className="shrink-0" />
          <span>{t('barriers.tatuDiscount')}</span>
        </div>
      )}

      <ul className="space-y-1.5 rounded-lg bg-parchment border border-line/70 px-2.5 py-2">
        {evaluation.requirements.map((req) => (
          <li
            key={req.id}
            className={`text-[11px] flex items-center gap-2 font-medium ${
              req.met ? 'text-sap' : 'text-ink-muted'
            }`}
          >
            <span
              className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 border ${
                req.met
                  ? 'border-sap bg-sap text-white'
                  : 'border-line-strong bg-card text-transparent'
              }`}
              aria-hidden="true"
            >
              <CheckIcon size={10} strokeWidth={3} />
            </span>
            <span>{t(req.labelKey as TranslationKey, req.params)}</span>
          </li>
        ))}
      </ul>

      <div className="flex items-center justify-between text-[11px] tabular-nums pt-0.5 text-ink-muted">
        <span className="font-semibold">{t('barriers.costLabel')}:</span>
        <div className="flex items-center gap-2.5 font-bold">
          <span
            className={`inline-flex items-center gap-1 ${
              evaluation.canAffordLumen ? 'text-lumen' : 'text-ink-soft'
            }`}
          >
            <LumenIcon size={12} />
            {formatDecimal(evaluation.lumenCost, notation)} LM
          </span>
          {evaluation.starDewCost.gt(0) && (
            <span
              className={`inline-flex items-center gap-1 ${
                evaluation.canAffordStarDew ? 'text-dew' : 'text-ink-soft'
              }`}
            >
              <DewIcon size={12} />
              {formatDecimal(evaluation.starDewCost, notation)} ORV
            </span>
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={onBreak}
        disabled={!evaluation.canBreak}
        className={`w-full min-h-[44px] rounded-xl px-4 text-xs font-bold transition ${
          evaluation.canBreak
            ? 'game-btn-gold cursor-pointer'
            : 'game-btn-disabled'
        }`}
      >
        {evaluation.canBreak ? t('barriers.break') : t('barriers.locked')}
      </button>
    </div>
  );
}

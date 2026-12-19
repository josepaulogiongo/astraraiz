import {
  evaluateSkyBarrier,
  evaluateSoilBarrier,
  formatDecimal,
} from '../../core';
import { getSkyBarrierById, getSoilBarrierById } from '../../data/barriers';
import { t, type TranslationKey } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';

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
      <div className="rounded-xl border border-emerald-400/20 bg-emerald-950/20 px-3 py-2 flex items-center justify-between text-xs">
        <div className="flex items-center gap-2 text-emerald-200">
          <span aria-hidden="true">✓</span>
          <span className="font-semibold">{t(def.nameKey)}</span>
        </div>
        <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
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
      className="rounded-2xl border p-3.5 space-y-2.5 bg-slate-950/70"
      style={{ borderColor: `${def.accentColor}66` }}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span aria-hidden="true">🧱</span>
            <span
              className="text-[10px] font-bold uppercase tracking-wider"
              style={{ color: def.accentColor }}
            >
              {kind === 'soil' ? t('barriers.soilTitle') : t('barriers.skyTitle')}
            </span>
          </div>
          <h4 className="text-sm font-bold text-white mt-0.5">{t(def.nameKey)}</h4>
          <p className="text-[11px] text-slate-400 leading-snug mt-0.5">
            {t(def.descKey)}
          </p>
        </div>
      </div>

      {evaluation.discountApplied && (
        <div className="rounded-lg border border-cyan-400/40 bg-cyan-500/15 px-2.5 py-1 text-[11px] font-semibold text-cyan-200">
          💎 {t('barriers.tatuDiscount')}
        </div>
      )}

      <ul className="space-y-1">
        {evaluation.requirements.map((req) => (
          <li
            key={req.id}
            className={`text-[11px] flex items-center gap-1.5 ${
              req.met ? 'text-emerald-300' : 'text-slate-300'
            }`}
          >
            <span aria-hidden="true" className="font-bold">
              {req.met ? '✓' : '○'}
            </span>
            <span>{t(req.labelKey as TranslationKey, req.params)}</span>
          </li>
        ))}
      </ul>

      <div className="flex items-center justify-between text-[11px] tabular-nums pt-0.5 text-slate-300">
        <span>{t('barriers.costLabel')}:</span>
        <div className="flex items-center gap-2 font-bold">
          <span className={evaluation.canAffordLumen ? 'text-lumen' : 'text-slate-500'}>
            {formatDecimal(evaluation.lumenCost, notation)} LM
          </span>
          {evaluation.starDewCost.gt(0) && (
            <span className={evaluation.canAffordStarDew ? 'text-dew' : 'text-slate-500'}>
              {formatDecimal(evaluation.starDewCost, notation)} ORV
            </span>
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={onBreak}
        disabled={!evaluation.canBreak}
        className={`w-full min-h-[48px] rounded-xl px-4 border text-xs font-bold transition ${
          evaluation.canBreak
            ? 'border-amber-300/75 bg-amber-300/20 hover:bg-amber-300/30 text-amber-100 cursor-pointer shadow-[0_0_20px_rgba(250,204,21,0.2)]'
            : 'border-white/10 bg-white/5 text-slate-500 cursor-not-allowed'
        }`}
      >
        {evaluation.canBreak ? `⚡ ${t('barriers.break')}` : t('barriers.locked')}
      </button>
    </div>
  );
}

import { formatDecimal, previewPollination } from '../../core';
import { t } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';

export function PollinateModal() {
  const open = useGameStore((s) => s.pollinateModalOpen);
  const game = useGameStore((s) => s.game);
  const pollinate = useGameStore((s) => s.pollinate);
  const setOpen = useGameStore((s) => s.setPollinateModalOpen);

  if (!open) {
    return null;
  }

  const notation = game.settings.notation;
  const preview = previewPollination(game);
  const projectedPct = Math.round(preview.projectedPassiveMult.sub(1).mul(100).toNumber());

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 pt-safe pb-safe pl-safe pr-safe overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={t('pollination.modalTitle')}
    >
      <div className="w-full max-w-md my-auto max-h-[90dvh] overflow-y-auto astra-scroll rounded-3xl border border-pollen/55 bg-[#120d1a] shadow-2xl p-5 space-y-4">
        <div className="text-center space-y-1">
          <div className="text-3xl" aria-hidden="true">
            🍂
          </div>
          <h2 className="text-lg font-bold text-amber-200">
            {t('pollination.modalTitle')}
          </h2>
          <p className="text-xs text-slate-300">
            {t('pollination.modalSubtitle', {
              amount: formatDecimal(preview.pollenGain, notation),
            })}
          </p>
          <div className="inline-flex items-center gap-2 rounded-full border border-pollen/45 bg-pollen/15 px-3 py-1 text-xs font-bold text-amber-100 tabular-nums mt-1">
            {t('pollination.projectedBonus', { pct: projectedPct })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
          <div className="rounded-2xl border border-red-400/25 bg-red-950/20 p-3 space-y-1">
            <div className="font-bold text-red-200">{t('pollination.resetsTitle')}</div>
            <p className="text-[11px] text-slate-300 leading-snug">
              {t('pollination.resetsList')}
            </p>
          </div>
          <div className="rounded-2xl border border-emerald-400/25 bg-emerald-950/20 p-3 space-y-1">
            <div className="font-bold text-emerald-200">{t('pollination.keepsTitle')}</div>
            <p className="text-[11px] text-slate-300 leading-snug">
              {t('pollination.keepsList')}
            </p>
          </div>
        </div>

        {(preview.startingRoots > 1 || preview.startingLumen.gt(0)) && (
          <div className="rounded-xl border border-amber-300/30 bg-amber-950/30 px-3 py-2 text-[11px] text-amber-100 text-center tabular-nums">
            {t('pollination.headstartNote', {
              roots: preview.startingRoots,
              lumen: formatDecimal(preview.startingLumen, notation),
            })}
          </div>
        )}

        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="min-h-[48px] rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-semibold text-slate-200 cursor-pointer"
          >
            {t('pollination.cancel')}
          </button>
          <button
            type="button"
            disabled={!preview.canPollinate}
            onClick={() => {
              pollinate();
            }}
            className="min-h-[48px] rounded-xl border border-amber-300/75 bg-pollen/35 hover:bg-pollen/45 text-xs font-bold text-white cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed tabular-nums"
          >
            {t('pollination.confirm', {
              amount: formatDecimal(preview.pollenGain, notation),
            })}
          </button>
        </div>
      </div>
    </div>
  );
}

import { formatDecimal, formatMultiplierBonus, previewPollination } from '../../core';
import { t } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import { PollenIcon } from '../icons/GameIcons';

export function PollinateModal() {
  const open = useGameStore((s) => s.pollinateModalOpen);
  if (!open) {
    return null;
  }
  return <PollinateModalBody />;
}

function PollinateModalBody() {
  const game = useGameStore((s) => s.game);
  const pollinate = useGameStore((s) => s.pollinate);
  const setOpen = useGameStore((s) => s.setPollinateModalOpen);

  const notation = game.settings.notation;
  const preview = previewPollination(game);
  const projectedBonusLabel = formatMultiplierBonus(preview.projectedPassiveMult, notation);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#181410]/65 p-4 pt-safe pb-safe pl-safe pr-safe overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={t('pollination.modalTitle')}
    >
      <div className="w-full max-w-md my-auto max-h-[90dvh] overflow-y-auto astra-scroll game-card-elevated rounded-2xl p-5 space-y-4">
        <div className="text-center space-y-1.5">
          <div className="w-11 h-11 rounded-xl bg-pollen-soft border border-pollen/35 text-pollen flex items-center justify-center mx-auto">
            <PollenIcon size={22} />
          </div>
          <h2 className="font-display text-lg font-bold text-ink">{t('pollination.modalTitle')}</h2>
          <p className="text-xs text-ink-muted">
            {t('pollination.modalSubtitle', {
              amount: formatDecimal(preview.pollenGain, notation),
            })}
          </p>
          <div className="inline-flex items-center gap-2 rounded-md border border-pollen/35 bg-pollen-soft px-3 py-1 text-xs font-extrabold text-pollen tabular-nums mt-1">
            {t('pollination.projectedBonus', { bonus: projectedBonusLabel })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
          <div className="rounded-xl border border-danger/25 bg-danger-soft p-3 space-y-1">
            <div className="font-extrabold text-danger">{t('pollination.resetsTitle')}</div>
            <p className="text-[11px] text-ink-muted leading-snug">{t('pollination.resetsList')}</p>
          </div>
          <div className="rounded-xl border border-sap/25 bg-sap-soft p-3 space-y-1">
            <div className="font-extrabold text-sap">{t('pollination.keepsTitle')}</div>
            <p className="text-[11px] text-ink-muted leading-snug">{t('pollination.keepsList')}</p>
          </div>
        </div>

        {(preview.startingRoots > 1 || preview.startingLumen.gt(0)) && (
          <div className="rounded-lg border border-lumen/30 bg-lumen-soft px-3 py-2 text-[11px] font-semibold text-lumen text-center tabular-nums">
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
            className="min-h-[44px] rounded-xl game-btn-secondary text-xs font-bold cursor-pointer"
          >
            {t('pollination.cancel')}
          </button>
          <button
            type="button"
            disabled={!preview.canPollinate}
            onClick={() => {
              pollinate();
            }}
            className={`min-h-[44px] rounded-xl text-xs font-bold tabular-nums ${
              preview.canPollinate ? 'game-btn-pollen cursor-pointer' : 'game-btn-disabled'
            }`}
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

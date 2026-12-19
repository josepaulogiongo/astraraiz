import { formatDecimal } from '../../core';
import { t } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import { DewIcon, LumenIcon, MoonIcon, ResonanceIcon } from '../icons/GameIcons';

function formatAwayDuration(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const remSec = safe % 60;
  if (hours > 0) {
    return `${hours}h ${mins}m`;
  }
  if (mins > 0) {
    return `${mins}m ${remSec}s`;
  }
  return `${remSec}s`;
}

export function OfflineModal() {
  const report = useGameStore((s) => s.pendingOfflineReport);
  const notation = useGameStore((s) => s.game.settings.notation);
  const dismissOfflineModal = useGameStore((s) => s.dismissOfflineModal);

  if (!report) {
    return null;
  }

  const effPct = Math.round(report.offlineEfficiency * 100);
  const hitCap = report.elapsedSec > report.maxOfflineSec + 1;
  const maxHours = Math.round(report.maxOfflineSec / 3600);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#181410]/65 p-4 pt-safe pb-safe pl-safe pr-safe overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={t('offline.welcomeBack')}
    >
      <div className="w-full max-w-sm my-auto max-h-[90dvh] overflow-y-auto astra-scroll game-card-elevated rounded-2xl p-5 space-y-4">
        <div className="text-center space-y-1.5">
          <div className="w-11 h-11 rounded-xl bg-sap-soft border border-sap/30 text-sap flex items-center justify-center mx-auto">
            <MoonIcon size={22} />
          </div>
          <h2 className="font-display text-lg font-bold text-ink">{t('offline.welcomeBack')}</h2>
          <div className="inline-flex items-center rounded-md border border-sap/30 bg-sap-soft px-2.5 py-0.5 text-[10px] font-bold text-sap">
            {t('offline.noAdsBadge')}
          </div>
        </div>

        <div className="rounded-xl border border-line bg-parchment p-3.5 space-y-2.5 tabular-nums">
          <div className="flex items-center justify-between text-xs text-ink-muted">
            <span>{t('offline.awayFor', { duration: formatAwayDuration(report.clampedSec) })}</span>
            <span className="text-sap font-extrabold">
              {t('offline.efficiency', { pct: effPct })}
            </span>
          </div>

          {hitCap && (
            <div className="text-[11px] font-semibold text-alert bg-alert-soft border border-alert/30 rounded-lg px-2.5 py-1.5">
              {t('offline.capReached', { hours: maxHours })}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2 pt-1">
            <div className="rounded-lg border border-lumen/30 bg-lumen-soft p-2.5 text-center">
              <div className="text-[10px] font-bold uppercase text-lumen flex items-center justify-center gap-1">
                <LumenIcon size={12} />
                <span>{t('offline.lumenEarned')}</span>
              </div>
              <div className="text-sm font-extrabold text-ink mt-0.5">
                +{formatDecimal(report.lumenGained, notation)} LM
              </div>
            </div>
            <div className="rounded-lg border border-dew/30 bg-dew-soft p-2.5 text-center">
              <div className="text-[10px] font-bold uppercase text-dew flex items-center justify-center gap-1">
                <DewIcon size={12} />
                <span>{t('offline.dewEarned')}</span>
              </div>
              <div className="text-sm font-extrabold text-ink mt-0.5">
                +{formatDecimal(report.starDewGained, notation)} ORV
              </div>
            </div>
          </div>

          {report.wasHarmonicResonance ? (
            <div className="text-[11px] text-lumen text-center font-bold flex items-center justify-center gap-1">
              <ResonanceIcon size={13} />
              <span>{t('offline.harmonicActive')}</span>
            </div>
          ) : (
            <div className="text-[11px] text-ink-muted text-center">
              {t('offline.bottleneckLabel', { sector: t(`sectors.${report.bottleneck}`) })}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={dismissOfflineModal}
          className="w-full min-h-[46px] rounded-xl game-btn-primary text-sm font-bold cursor-pointer"
        >
          {t('offline.collect')}
        </button>
      </div>
    </div>
  );
}

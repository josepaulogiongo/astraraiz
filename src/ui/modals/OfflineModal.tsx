import { formatDecimal } from '../../core';
import { t } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';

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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 pt-safe pb-safe pl-safe pr-safe overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={t('offline.welcomeBack')}
    >
      <div className="w-full max-w-sm my-auto max-h-[90dvh] overflow-y-auto astra-scroll rounded-3xl border border-emerald-400/45 bg-[#0c131d] shadow-2xl p-5 space-y-4">
        <div className="text-center space-y-1">
          <div className="text-3xl" aria-hidden="true">
            🌙
          </div>
          <h2 className="text-lg font-bold text-white">{t('offline.welcomeBack')}</h2>
          <div className="inline-flex items-center rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-200">
            {t('offline.noAdsBadge')}
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3.5 space-y-2.5 tabular-nums">
          <div className="flex items-center justify-between text-xs text-slate-300">
            <span>{t('offline.awayFor', { duration: formatAwayDuration(report.clampedSec) })}</span>
            <span className="text-emerald-300 font-semibold">
              {t('offline.efficiency', { pct: effPct })}
            </span>
          </div>

          {hitCap && (
            <div className="text-[11px] text-amber-300 bg-amber-500/10 border border-amber-400/25 rounded-lg px-2.5 py-1">
              {t('offline.capReached', { hours: maxHours })}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2 pt-1">
            <div className="rounded-xl border border-lumen/35 bg-lumen/10 p-2.5 text-center">
              <div className="text-[10px] uppercase text-amber-200/85">
                {t('offline.lumenEarned')}
              </div>
              <div className="text-sm font-bold text-lumen mt-0.5">
                +{formatDecimal(report.lumenGained, notation)} LM
              </div>
            </div>
            <div className="rounded-xl border border-dew/35 bg-dew/10 p-2.5 text-center">
              <div className="text-[10px] uppercase text-sky-200/85">
                {t('offline.dewEarned')}
              </div>
              <div className="text-sm font-bold text-dew mt-0.5">
                +{formatDecimal(report.starDewGained, notation)} ORV
              </div>
            </div>
          </div>

          {report.wasHarmonicResonance ? (
            <div className="text-[11px] text-lumen text-center font-semibold">
              ✨ {t('offline.harmonicActive')}
            </div>
          ) : (
            <div className="text-[11px] text-slate-400 text-center">
              {t('offline.bottleneckLabel', { sector: t(`sectors.${report.bottleneck}`) })}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={dismissOfflineModal}
          className="w-full min-h-[50px] rounded-xl border border-emerald-400/65 bg-emerald-500/25 hover:bg-emerald-500/35 text-sm font-bold text-white cursor-pointer transition"
        >
          {t('offline.collect')}
        </button>
      </div>
    </div>
  );
}

import { canTriggerTrueEnding, formatDecimal, previewPollination } from '../../core';
import { getPlanetDefinition } from '../../data/planets';
import { t, type TranslationKey } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';

export function TopHud() {
  const game = useGameStore((s) => s.game);
  const lumen = game.run.lumen;
  const starDew = game.run.starDew;
  const pollen = game.meta.pollen;
  const cos = game.meta.cosmicEssence;
  const notation = game.settings.notation;
  const muted = game.settings.muted;
  const flow = useGameStore((s) => s.flow);
  const requestCameraJump = useGameStore((s) => s.requestCameraJump);
  const setActiveTab = useGameStore((s) => s.setActiveTab);
  const openEndingRitual = useGameStore((s) => s.openEndingRitual);
  const toggleMute = useGameStore((s) => s.toggleMute);

  const pollPreview = previewPollination(game);
  const showPollenPill = game.meta.pollenLifetime.gt(0) || pollPreview.canPollinate;
  const showCosmosPill = game.meta.completedPlanets.length > 0 || cos.gt(0);
  const activePlanet = getPlanetDefinition(game.meta.activePlanetId);
  const endingReady = canTriggerTrueEnding(game);

  const lumenPerSec = flow.effectiveRate.mul(flow.lumenValue);

  const statusTone = flow.isHarmonicResonance
    ? 'border-lumen/55 bg-lumen/15 text-lumen'
    : flow.bottleneck === 'trunk'
      ? 'border-alert/60 bg-alert/15 text-amber-300'
      : flow.bottleneck === 'canopy'
        ? 'border-dew/60 bg-dew/15 text-sky-300'
        : 'border-sap/55 bg-sap/15 text-emerald-300';

  const statusLabel = flow.isHarmonicResonance
    ? t('hud.resonanceShort', {
        bonus: Math.round(flow.harmonicMultiplier.sub(1).mul(100).toNumber()),
      })
    : flow.bottleneck === 'roots'
      ? t('bottleneck.rootsHungry')
      : flow.bottleneck === 'trunk'
        ? t('bottleneck.trunkOverloaded')
        : t('bottleneck.canopySaturated');

  return (
    <header className="pt-safe px-2.5 sm:px-3.5 pb-2 pointer-events-none select-none">
      <div className="pointer-events-auto rounded-2xl border border-white/12 bg-slate-950/72 backdrop-blur-md shadow-xl px-2.5 sm:px-3 py-2 flex flex-col gap-1.5 min-[900px]:flex-row min-[900px]:items-center min-[900px]:justify-between">
        {/* Resources + Audio Toggle (wraps cleanly on narrow mobile viewports) */}
        <div className="flex flex-col gap-1.5 min-[900px]:flex-row min-[900px]:items-center min-[900px]:gap-4 min-w-0">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-base leading-none shrink-0" aria-hidden="true">
                ✨
              </span>
              <div className="flex items-baseline gap-1.5 min-w-0 flex-wrap">
                <span className="text-sm sm:text-base font-bold text-lumen tabular-nums truncate">
                  {formatDecimal(lumen, notation)} {t('resources.lumenShort')}
                </span>
                <span className="text-[11px] font-medium text-emerald-300/95 tabular-nums whitespace-nowrap">
                  {t('hud.lumenRate', { rate: formatDecimal(lumenPerSec, notation) })}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={toggleMute}
              aria-label={muted ? t('hud.unmute') : t('hud.mute')}
              title={muted ? t('hud.unmute') : t('hud.mute')}
              className="min-[900px]:hidden min-w-[32px] min-h-[32px] rounded-full border border-white/12 bg-white/5 hover:bg-white/12 text-sm flex items-center justify-center transition cursor-pointer shrink-0"
            >
              {muted ? '🔇' : '🔊'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            {showCosmosPill && (
              <button
                type="button"
                onClick={() => setActiveTab('planets')}
                className="flex items-center gap-1 rounded-full border border-cosmic/45 bg-cosmic/15 px-2 py-0.5 text-[11px] font-semibold text-purple-100 tabular-nums cursor-pointer transition hover:bg-cosmic/25"
                title={t(activePlanet.nameKey as TranslationKey)}
              >
                <span aria-hidden="true">{activePlanet.icon}</span>
                <span>{formatDecimal(cos, notation)}</span>
              </button>
            )}

            {endingReady && (
              <button
                type="button"
                onClick={openEndingRitual}
                className="flex items-center gap-1 rounded-full border border-amber-200 bg-gradient-to-r from-purple-500/40 to-amber-500/40 px-2 py-0.5 text-[11px] font-extrabold text-amber-100 cursor-pointer animate-pulse"
              >
                <span>✨ {t('ending.hudReady')}</span>
              </button>
            )}

            {showPollenPill && (
              <button
                type="button"
                onClick={() => setActiveTab('mutations')}
                className={`flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold tabular-nums cursor-pointer transition ${
                  pollPreview.canPollinate
                    ? 'border-pollen/75 bg-pollen/25 text-amber-100 animate-pulse'
                    : 'border-pollen/35 bg-pollen/10 text-pollen'
                }`}
                title={t('pollination.title')}
              >
                <span aria-hidden="true">🍂</span>
                <span>{formatDecimal(pollen, notation)}</span>
                {pollPreview.canPollinate && (
                  <span className="text-[10px] font-bold text-amber-200">
                    +{formatDecimal(pollPreview.pollenGain, notation)}
                  </span>
                )}
              </button>
            )}

            <div className="flex items-center gap-1 rounded-full border border-dew/30 bg-dew/10 px-2 py-0.5 text-[11px] font-semibold text-dew tabular-nums">
              <span aria-hidden="true">💧</span>
              <span>{formatDecimal(starDew, notation)}</span>
              <span className="hidden sm:inline text-[10px] opacity-80">
                {t('resources.starDewShort')}
              </span>
            </div>

            <button
              type="button"
              onClick={toggleMute}
              aria-label={muted ? t('hud.unmute') : t('hud.mute')}
              title={muted ? t('hud.unmute') : t('hud.mute')}
              className="hidden min-[900px]:flex min-w-[34px] min-h-[34px] rounded-full border border-white/12 bg-white/5 hover:bg-white/12 text-sm items-center justify-center transition cursor-pointer shrink-0"
            >
              {muted ? '🔇' : '🔊'}
            </button>
          </div>
        </div>

        {/* Line 2 (mobile) / Inline badge (desktop): Bottleneck or Harmonic Resonance */}
        <button
          type="button"
          onClick={() => requestCameraJump('bottleneck')}
          className={`w-full min-[900px]:w-auto min-[900px]:max-w-[360px] rounded-full border px-2.5 py-1 text-[11px] font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer hover:brightness-110 ${statusTone}`}
        >
          <span aria-hidden="true">{flow.isHarmonicResonance ? '✨' : '⚡'}</span>
          <span className="truncate">{statusLabel}</span>
        </button>
      </div>
    </header>
  );
}

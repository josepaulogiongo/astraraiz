import { useState } from 'react';
import { canTriggerTrueEnding, formatDecimal, previewPollination } from '../../core';
import { getPlanetDefinition } from '../../data/planets';
import { t, type TranslationKey } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import {
  BottleneckIcon,
  CloseIcon,
  DewIcon,
  HelpIcon,
  LumenIcon,
  PlanetEmblem,
  PollenIcon,
  ResonanceIcon,
  SoundOffIcon,
  SoundOnIcon,
  SparkleIcon,
} from '../icons/GameIcons';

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
  const [helpOpen, setHelpOpen] = useState(false);

  const pollPreview = previewPollination(game);
  const showPollenPill = game.meta.pollenLifetime.gt(0) || pollPreview.canPollinate;
  const showCosmosPill = game.meta.completedPlanets.length > 0 || cos.gt(0);
  const activePlanet = getPlanetDefinition(game.meta.activePlanetId);
  const endingReady = canTriggerTrueEnding(game);
  const lumenPerSec = flow.effectiveRate.mul(flow.lumenValue);

  const statusTone = flow.isHarmonicResonance
    ? 'border-lumen/45 bg-lumen-soft text-lumen hover:bg-[#F7E7C0]'
    : flow.bottleneck === 'trunk'
      ? 'border-alert/45 bg-alert-soft text-alert hover:bg-[#FBE4CA]'
      : flow.bottleneck === 'canopy'
        ? 'border-dew/45 bg-dew-soft text-dew hover:bg-[#D5E9F5]'
        : 'border-sap/45 bg-sap-soft text-sap hover:bg-[#D5EADF]';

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
    <header className="relative z-30 bg-card border-b border-line shadow-[0_2px_8px_rgba(36,30,24,0.08)] pt-safe select-none shrink-0">
      <div className="px-2.5 sm:px-4 py-1.5 sm:py-2 flex flex-col gap-1.5 min-[900px]:flex-row min-[900px]:items-center min-[900px]:justify-between">
        {/* Row 1: Resources + Utility Buttons */}
        <div className="flex items-center justify-between gap-2 min-w-0">
          <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap min-w-0">
            {/* Primary Resource: Lumen */}
            <div
              className="flex items-center gap-1.5 rounded-lg border border-lumen/30 bg-lumen-soft px-2.5 py-1 min-w-0"
              title="Lumen (LM) — moeda principal sintetizada pela Copa a partir da Seiva"
            >
              <LumenIcon size={16} className="text-lumen shrink-0" />
              <div className="flex items-baseline gap-1.5 min-w-0">
                <span className="text-sm sm:text-[15px] font-extrabold text-ink tabular-nums truncate">
                  {formatDecimal(lumen, notation)}
                  <span className="text-[11px] font-bold text-lumen ml-1">
                    {t('resources.lumenShort')}
                  </span>
                </span>
                <span className="rounded bg-sap/12 px-1.5 py-0.5 text-[11px] font-bold text-sap tabular-nums whitespace-nowrap">
                  {t('hud.lumenRate', { rate: formatDecimal(lumenPerSec, notation) })}
                </span>
              </div>
            </div>

            {/* Star Dew */}
            <div
              className="flex items-center gap-1 rounded-lg border border-dew/28 bg-dew-soft px-2 py-1 text-xs font-bold text-dew tabular-nums"
              title="Orvalho Estelar (ORV) — condensado nas camadas altas da Copa para romper barreiras"
            >
              <DewIcon size={14} className="shrink-0" />
              <span>{formatDecimal(starDew, notation)}</span>
              <span className="hidden sm:inline text-[10px] font-semibold opacity-80">
                {t('resources.starDewShort')}
              </span>
            </div>

            {/* Ancestral Pollen */}
            {showPollenPill && (
              <button
                type="button"
                onClick={() => setActiveTab('mutations')}
                className={`flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-bold tabular-nums cursor-pointer transition ${
                  pollPreview.canPollinate
                    ? 'border-pollen bg-pollen text-white shadow-sm'
                    : 'border-pollen/30 bg-pollen-soft text-pollen hover:bg-[#F5DFCE]'
                }`}
                title={t('pollination.title')}
              >
                <PollenIcon size={14} className="shrink-0" />
                <span>{formatDecimal(pollen, notation)}</span>
                {pollPreview.canPollinate && (
                  <span className="text-[10px] font-extrabold opacity-95">
                    +{formatDecimal(pollPreview.pollenGain, notation)}
                  </span>
                )}
              </button>
            )}

            {/* Cosmic Essence & Active Planet */}
            {showCosmosPill && (
              <button
                type="button"
                onClick={() => setActiveTab('planets')}
                className="flex items-center gap-1 rounded-lg border border-cosmic/30 bg-cosmic-soft px-2 py-1 text-xs font-bold text-cosmic tabular-nums cursor-pointer transition hover:bg-[#E2DBF4]"
                title={t(activePlanet.nameKey as TranslationKey)}
              >
                <PlanetEmblem id={activePlanet.id} size={14} className="shrink-0" />
                <span>{formatDecimal(cos, notation)}</span>
              </button>
            )}

            {/* True Ending Ready CTA */}
            {endingReady && (
              <button
                type="button"
                onClick={openEndingRitual}
                className="flex items-center gap-1 rounded-lg game-btn-gold px-2.5 py-1 text-[11px] font-extrabold cursor-pointer"
              >
                <SparkleIcon size={13} />
                <span>{t('ending.hudReady')}</span>
              </button>
            )}
          </div>

          {/* Mobile utility buttons */}
          <div className="flex items-center gap-1 min-[900px]:hidden shrink-0">
            <button
              type="button"
              onClick={() => setHelpOpen((v) => !v)}
              aria-label="Como jogar"
              title="Como jogar"
              className={`min-w-[34px] min-h-[34px] rounded-lg border flex items-center justify-center transition cursor-pointer ${
                helpOpen
                  ? 'border-sap bg-sap-soft text-sap'
                  : 'border-line bg-parchment text-ink-muted hover:text-ink'
              }`}
            >
              <HelpIcon size={16} />
            </button>
            <button
              type="button"
              onClick={toggleMute}
              aria-label={muted ? t('hud.unmute') : t('hud.mute')}
              title={muted ? t('hud.unmute') : t('hud.mute')}
              className="min-w-[34px] min-h-[34px] rounded-lg border border-line bg-parchment text-ink-muted hover:text-ink flex items-center justify-center transition cursor-pointer"
            >
              {muted ? <SoundOffIcon size={16} /> : <SoundOnIcon size={16} />}
            </button>
          </div>
        </div>

        {/* Row 2 (mobile) / Right side (desktop): Bottleneck Status + Help + Sound */}
        <div className="flex items-center gap-1.5 min-w-0">
          <button
            type="button"
            onClick={() => {
              requestCameraJump('bottleneck');
              if (flow.bottleneck === 'roots') {
                setActiveTab('tree');
              }
            }}
            className={`flex-1 min-[900px]:flex-initial min-[900px]:max-w-[340px] rounded-lg border px-2.5 py-1 text-[11px] font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${statusTone}`}
            title="Clique para focar a câmera no setor indicado"
          >
            {flow.isHarmonicResonance ? (
              <ResonanceIcon size={14} className="shrink-0" />
            ) : (
              <BottleneckIcon size={14} className="shrink-0" />
            )}
            <span className="truncate">{statusLabel}</span>
          </button>

          <button
            type="button"
            onClick={() => setHelpOpen((v) => !v)}
            aria-label="Como jogar"
            title="Como jogar"
            className={`hidden min-[900px]:flex min-w-[34px] min-h-[34px] rounded-lg border items-center justify-center transition cursor-pointer shrink-0 ${
              helpOpen
                ? 'border-sap bg-sap-soft text-sap'
                : 'border-line bg-parchment text-ink-muted hover:text-ink hover:bg-well'
            }`}
          >
            <HelpIcon size={16} />
          </button>

          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? t('hud.unmute') : t('hud.mute')}
            title={muted ? t('hud.unmute') : t('hud.mute')}
            className="hidden min-[900px]:flex min-w-[34px] min-h-[34px] rounded-lg border border-line bg-parchment text-ink-muted hover:text-ink hover:bg-well items-center justify-center transition cursor-pointer shrink-0"
          >
            {muted ? <SoundOffIcon size={16} /> : <SoundOnIcon size={16} />}
          </button>
        </div>
      </div>

      {/* Crisp inline "Como Jogar" Quick Guide Popover */}
      {helpOpen && (
        <div className="absolute right-3 top-full mt-2 z-50 w-[min(360px,calc(100vw-24px))] game-card-elevated rounded-xl p-4 space-y-2.5 text-ink">
          <div className="flex items-center justify-between gap-2 border-b border-line pb-2">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-sap">
              Guia Rápido — Como Funciona
            </h2>
            <button
              type="button"
              onClick={() => setHelpOpen(false)}
              className="w-7 h-7 rounded-md border border-line bg-parchment hover:bg-well flex items-center justify-center text-ink-muted cursor-pointer"
              aria-label="Fechar guia"
            >
              <CloseIcon size={14} />
            </button>
          </div>
          <ol className="space-y-2 text-xs text-ink-muted leading-relaxed">
            <li>
              <strong className="text-ink">1. Cadeia Viva:</strong> As{' '}
              <strong className="text-sap">Raízes</strong> extraem Seiva do solo, o{' '}
              <strong className="text-dew">Tronco</strong> bombeia para cima e a{' '}
              <strong className="text-lumen">Copa</strong> converte em <strong>Lumen (LM)</strong>.
            </li>
            <li>
              <strong className="text-ink">2. Elimine o Gargalo:</strong> O setor com menor taxa/s
              limita toda a árvore. Equilibrar as 3 taxas ativa a{' '}
              <strong className="text-lumen">Ressonância Harmônica (+20% LM)</strong>.
            </li>
            <li>
              <strong className="text-ink">3. Interaja com o Mundo:</strong> Clique nas Raízes,
              Tronco ou Copa (ou aperte <kbd className="px-1 py-0.5 rounded bg-well text-ink font-mono text-[10px]">Espaço</kbd>)
              para pulsar manualmente. Arraste ou use o scroll para subir aos céus e cavar fundo!
            </li>
          </ol>
        </div>
      )}
    </header>
  );
}

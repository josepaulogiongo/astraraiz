import { useState } from 'react';
import {
  canTriggerTrueEnding,
  formatDecimal,
  getEterPhase,
  previewPollination,
} from '../../core';
import { getPlanetDefinition } from '../../data/planets';
import { t, type TranslationKey } from '../../i18n';
import { getPlanetVisualTheme } from '../../render/PlanetThemes';
import { useGameStore } from '../../store/useGameStore';
import { getPlanetQuickTraitChips } from './PlanetArrivalBanner';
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
  TrophyIcon,
} from '../icons/GameIcons';

function getShortPlanetName(id: 'gaia' | 'cristalia' | 'ignis' | 'vespera' | 'eter'): string {
  if (id === 'gaia') return 'Gaia';
  if (id === 'cristalia') return 'Cristália';
  if (id === 'ignis') return 'Ignis-IV';
  if (id === 'vespera') return 'Vespera';
  return 'Éter';
}

function getShortPhaseLabel(phase: 'lunar' | 'solar' | 'ethereal'): string {
  if (phase === 'lunar') return 'Lunar';
  if (phase === 'solar') return 'Solar';
  return 'Etérea';
}

function formatPhaseTimerShort(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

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
  const openMenuTab = useGameStore((s) => s.openMenuTab);
  const openEndingRitual = useGameStore((s) => s.openEndingRitual);
  const setRankModalOpen = useGameStore((s) => s.setRankModalOpen);
  const account = useGameStore((s) => s.account);
  const toggleMute = useGameStore((s) => s.toggleMute);
  const [helpOpen, setHelpOpen] = useState(false);

  const pollPreview = previewPollination(game);
  const showDewPill = starDew.gt(0) || game.run.canopyTier >= 2;
  const showPollenPill = game.meta.pollenLifetime.gt(0) || pollPreview.canPollinate;
  const showCosValue = game.meta.completedPlanets.length > 0 || cos.gt(0);
  const activePlanet = getPlanetDefinition(game.meta.activePlanetId);
  const planetTheme = getPlanetVisualTheme(game);
  const eterPhase = game.meta.activePlanetId === 'eter' ? getEterPhase(game) : null;
  const planetQuickChips = getPlanetQuickTraitChips(activePlanet.id, eterPhase?.phase);
  const endingReady = canTriggerTrueEnding(game);
  const lumenPerSec = flow.effectiveRate.mul(flow.lumenValue);

  const statusTone = flow.isHarmonicResonance
    ? 'border-lumen/45 bg-lumen-soft text-lumen hover:bg-[#F7E7C0]'
    : flow.bottleneck === 'trunk'
      ? 'border-alert/45 bg-alert-soft text-alert hover:bg-[#FBE4CA]'
      : flow.bottleneck === 'canopy'
        ? 'border-dew/45 bg-dew-soft text-dew hover:bg-[#D5E9F5]'
        : 'border-sap/45 bg-sap-soft text-sap hover:bg-[#D5EADF]';

  const bonusPct = Math.round(flow.harmonicMultiplier.sub(1).mul(100).toNumber());
  const statusShortLabel = flow.isHarmonicResonance
    ? `Harmonia +${bonusPct}%`
    : flow.bottleneck === 'roots'
      ? 'Foco: Raízes'
      : flow.bottleneck === 'trunk'
        ? 'Foco: Tronco'
        : 'Foco: Copa';

  const statusMobileLabel = flow.isHarmonicResonance
    ? `+${bonusPct}%`
    : flow.bottleneck === 'roots'
      ? 'Raízes'
      : flow.bottleneck === 'trunk'
        ? 'Tronco'
        : 'Copa';

  return (
    <header className="relative z-30 bg-card/98 border-b border-line shadow-[0_2px_10px_rgba(36,30,24,0.08)] pt-safe select-none shrink-0">
      <div className="px-2.5 sm:px-4 py-1.5 sm:py-2 flex flex-wrap items-center justify-between gap-1.5 sm:gap-2 min-w-0">
        {/* Left: Compact Brand + Primary Luz + Active Planet Badge + Unlocked Resources */}
        <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap min-w-0">
          <div className="hidden lg:flex items-center gap-2 pr-1">
            <img
              src={`${import.meta.env.BASE_URL}favicon.svg`}
              alt={t('app.title')}
              className="w-7 h-7 rounded-lg border border-line shadow-xs shrink-0"
            />
            <span className="font-display text-sm font-bold text-ink tracking-tight">
              {t('app.title')}
            </span>
          </div>

          {/* Primary Resource: Luz (LM) — never truncated on mobile */}
          <div
            className="flex items-center gap-1.5 rounded-lg border border-lumen/32 bg-lumen-soft px-2 sm:px-2.5 py-1 shrink-0"
            title="Luz (LM) — usada para evoluir sua árvore"
          >
            <LumenIcon size={15} className="text-lumen shrink-0" />
            <div className="flex items-baseline gap-1.5">
              <span className="text-[13.5px] sm:text-[15px] font-extrabold text-ink tabular-nums whitespace-nowrap">
                {formatDecimal(lumen, notation)}
                <span className="text-[10px] sm:text-[10.5px] font-bold text-lumen ml-1">LM</span>
              </span>
              <span className="rounded bg-sap/14 px-1.5 py-0.5 text-[10px] sm:text-[10.5px] font-bold text-sap tabular-nums whitespace-nowrap">
                +{formatDecimal(lumenPerSec, notation)}/s
              </span>
            </div>
          </div>

          {/* Always-Visible Active Planet Pill (crystal clear which world you're on!) */}
          <button
            type="button"
            onClick={() => openMenuTab('planets')}
            className="flex items-center gap-1.5 rounded-lg border px-2 py-1 text-xs font-extrabold cursor-pointer transition hover:brightness-95 shrink-0 tabular-nums"
            style={{
              backgroundColor: planetTheme.badgeBg,
              borderColor: `${planetTheme.badgeBorder}66`,
              color: planetTheme.badgeText,
            }}
            title={`Planeta atual: ${t(activePlanet.nameKey as TranslationKey)} (${activePlanet.order}/5) — clique para abrir o Mapa dos Planetas`}
          >
            <PlanetEmblem id={activePlanet.id} size={14} className="shrink-0" />
            <span className="whitespace-nowrap">{getShortPlanetName(activePlanet.id)}</span>
            <span className="hidden sm:inline text-[10px] font-bold opacity-70">
              {activePlanet.order}/5
            </span>
            {eterPhase && (
              <span
                className="rounded px-1 py-[1px] text-[9.5px] font-extrabold"
                style={{
                  backgroundColor: `${planetTheme.badgeBorder}22`,
                }}
              >
                {getShortPhaseLabel(eterPhase.phase)}
              </span>
            )}
            {showCosValue && (
              <span className="border-l pl-1.5 text-[11px] font-extrabold opacity-90" style={{ borderColor: `${planetTheme.badgeBorder}44` }}>
                {formatDecimal(cos, notation)} COS
              </span>
            )}
          </button>

          {showDewPill && (
            <div
              className="flex items-center gap-1 rounded-lg border border-dew/28 bg-dew-soft px-2 py-1 text-xs font-bold text-dew tabular-nums"
              title="Orvalho Estelar (ORV) — usado para romper barreiras avançadas e despertar planetas"
            >
              <DewIcon size={14} className="shrink-0" />
              <span>{formatDecimal(starDew, notation)}</span>
              <span className="hidden sm:inline text-[10px] font-semibold opacity-80">ORV</span>
            </div>
          )}

          {showPollenPill && (
            <button
              type="button"
              onClick={() => openMenuTab('mutations')}
              className={`flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-bold tabular-nums cursor-pointer transition ${
                pollPreview.canPollinate
                  ? 'border-pollen bg-pollen text-white shadow-sm'
                  : 'border-pollen/30 bg-pollen-soft text-pollen hover:bg-[#F5DFCE]'
              }`}
              title="Pólen Ancestral (POL) — melhorias permanentes na Árvore de Mutações"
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

          {endingReady && (
            <button
              type="button"
              onClick={openEndingRitual}
              className="hidden sm:flex items-center gap-1 rounded-lg game-btn-gold px-2.5 py-1 text-[11px] font-extrabold cursor-pointer"
            >
              <SparkleIcon size={13} />
              <span>{t('ending.hudReady')}</span>
            </button>
          )}
        </div>

        {/* Right: Single Calm Status Pill + Rank + Help + Mute */}
        <div className="flex items-center gap-1.5 shrink-0 ml-auto">
          <button
            type="button"
            onClick={() => requestCameraJump('bottleneck')}
            className={`rounded-lg border px-2 sm:px-2.5 py-1 min-h-[32px] text-[11px] font-bold flex items-center gap-1.5 transition cursor-pointer ${statusTone}`}
            title="Clique para focar a câmera nessa parte da árvore"
          >
            {flow.isHarmonicResonance ? (
              <ResonanceIcon size={14} className="shrink-0" />
            ) : (
              <BottleneckIcon size={13} className="shrink-0" />
            )}
            <span className="sm:hidden whitespace-nowrap">{statusMobileLabel}</span>
            <span className="hidden sm:inline whitespace-nowrap">{statusShortLabel}</span>
          </button>

          <button
            type="button"
            onClick={() => setRankModalOpen(true)}
            aria-label="Rank Global e Conta"
            title={
              account
                ? `Rank Global (${account.name})`
                : 'Rank Global e salvar na nuvem'
            }
            className={`relative min-w-[32px] min-h-[32px] rounded-lg border px-1.5 sm:px-2 flex items-center justify-center gap-1 transition cursor-pointer shrink-0 ${
              account
                ? 'border-lumen/45 bg-lumen-soft text-lumen hover:bg-[#F7E7C0]'
                : 'border-line bg-parchment text-ink-muted hover:text-ink hover:bg-well'
            }`}
          >
            <TrophyIcon size={15} />
            <span className="hidden md:inline text-[11px] font-bold">
              {account ? account.name : 'Rank'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setHelpOpen((v) => !v)}
            aria-label="Como jogar"
            title="Como jogar"
            className={`min-w-[32px] min-h-[32px] rounded-lg border flex items-center justify-center transition cursor-pointer shrink-0 ${
              helpOpen
                ? 'border-sap bg-sap-soft text-sap'
                : 'border-line bg-parchment text-ink-muted hover:text-ink hover:bg-well'
            }`}
          >
            <HelpIcon size={15} />
          </button>

          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? t('hud.unmute') : t('hud.mute')}
            title={muted ? t('hud.unmute') : t('hud.mute')}
            className="min-w-[32px] min-h-[32px] rounded-lg border border-line bg-parchment text-ink-muted hover:text-ink hover:bg-well flex items-center justify-center transition cursor-pointer shrink-0"
          >
            {muted ? <SoundOffIcon size={15} /> : <SoundOnIcon size={15} />}
          </button>
        </div>
      </div>

      {/* Mobile-only compact live planet rules strip for non-Gaia worlds (zero overlap with canvas buttons!) */}
      {activePlanet.id !== 'gaia' && (
        <button
          type="button"
          onClick={() => openMenuTab('planets')}
          className="sm:hidden w-full border-t px-2.5 py-1 text-[10.5px] font-bold flex items-center justify-between gap-2 cursor-pointer"
          style={{
            backgroundColor: planetTheme.badgeBg,
            borderColor: `${planetTheme.badgeBorder}44`,
            color: planetTheme.badgeText,
          }}
        >
          <span className="flex items-center gap-1.5 min-w-0 truncate">
            <PlanetEmblem id={activePlanet.id} size={12} className="shrink-0" />
            <span className="font-extrabold shrink-0">
              {t(activePlanet.nameKey as TranslationKey)}
            </span>
            <span className="opacity-45 shrink-0">·</span>
            <span className="truncate">{planetQuickChips.slice(0, 3).join(' · ')}</span>
          </span>
          {eterPhase && (
            <span
              className="rounded-full px-1.5 py-[1px] text-[9.5px] font-extrabold tabular-nums shrink-0"
              style={{ backgroundColor: `${planetTheme.badgeBorder}22` }}
            >
              {formatPhaseTimerShort(eterPhase.remainingSec)}
            </span>
          )}
        </button>
      )}

      {/* Super Clear 4-Step Quick Guide */}
      {helpOpen && (
        <div className="absolute right-3 top-full mt-2 z-50 w-[min(360px,calc(100vw-24px))] game-card-elevated rounded-xl p-4 space-y-2.5 text-ink">
          <div className="flex items-center justify-between gap-2 border-b border-line pb-2">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-sap">
              Como jogar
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
              <strong className="text-ink">1. Equilibre a cadeia na barra abaixo:</strong>{' '}
              <strong className="text-sap">Raiz</strong> puxa seiva,{' '}
              <strong className="text-dew">Tronco</strong> bombeia e{' '}
              <strong className="text-lumen">Copa</strong> transforma em <strong>Luz (LM)</strong>.
            </li>
            <li>
              <strong className="text-ink">2. Siga o selo "Melhorar" e os Marcos:</strong> evoluir
              a parte mais lenta ativa <strong>Harmonia (+20% a +3×)</strong>, e os níveis{' '}
              <strong>10, 25, 50, 100</strong> multiplicam a produção!
            </li>
            <li>
              <strong className="text-ink">3. Polinize para evoluir para sempre:</strong> ao atingir{' '}
              <strong>500 M LM</strong> na run, polinize para colher <strong>+5 ou mais Pólen</strong>{' '}
              e comprar Mutações permanentes.
            </li>
            <li>
              <strong className="text-ink">4. Desperte os 5 Planetas:</strong> cada mundo tem
              visual e regras próprias — clique no selo do planeta no topo para ver o Mapa Galáctico!
            </li>
          </ol>
        </div>
      )}
    </header>
  );
}

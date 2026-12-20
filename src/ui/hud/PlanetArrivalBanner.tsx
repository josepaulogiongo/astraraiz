import { useEffect } from 'react';
import { getActivePlanetModifiers, getEterPhase } from '../../core';
import { getPlanetDefinition } from '../../data/planets';
import { t, type TranslationKey } from '../../i18n';
import { getPlanetVisualTheme } from '../../render/PlanetThemes';
import { useGameStore } from '../../store/useGameStore';
import { CloseIcon, PlanetEmblem } from '../icons/GameIcons';

function formatPhaseTimer(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

export function getPlanetQuickTraitChips(
  planetId: 'gaia' | 'cristalia' | 'ignis' | 'vespera' | 'eter',
  eterPhase?: 'lunar' | 'solar' | 'ethereal' | null,
): string[] {
  if (planetId === 'gaia') {
    return ['Fluxo 1×', 'Harmonia ±15%'];
  }
  if (planetId === 'cristalia') {
    return ['Raízes 3×', 'Tronco ÷2', 'Orvalho 1,5×', '+15% Crítico'];
  }
  if (planetId === 'ignis') {
    return ['Copa 4×', 'Harmonia ≤10% → 3×', 'Toque 2×'];
  }
  if (planetId === 'vespera') {
    return ['Pólen 3×', 'Recarga 1,5×', 'Eventos 1,5×'];
  }
  if (eterPhase === 'lunar') {
    return ['Fase Lunar', 'Raízes 3×', 'Tronco ÷2', 'Orvalho 1,5×'];
  }
  if (eterPhase === 'solar') {
    return ['Fase Solar', 'Copa 4×', 'Harmonia 3×', 'Toque 2×'];
  }
  return ['Fase Etérea', 'Pólen 3×', 'Recarga 2×', 'Eventos 1,5×'];
}

/**
 * Displays:
 * 1. A subtle, non-intrusive planet rules whisper pill on non-Gaia worlds (always clear WHERE you are & WHAT rule is active!).
 * 2. A celebratory 4.2s arrival banner whenever the player arrives at or travels to a planet.
 */
export function PlanetWorldOverlay() {
  const game = useGameStore((s) => s.game);
  const banner = useGameStore((s) => s.planetArrivalBanner);
  const dismiss = useGameStore((s) => s.dismissPlanetArrivalBanner);
  const openMenuTab = useGameStore((s) => s.openMenuTab);

  useEffect(() => {
    if (!banner) return undefined;
    const timer = setTimeout(() => {
      dismiss();
    }, 4200);
    return () => clearTimeout(timer);
  }, [banner, dismiss]);

  const activePlanet = getPlanetDefinition(game.meta.activePlanetId);
  const theme = getPlanetVisualTheme(game);
  const mods = getActivePlanetModifiers(game);
  const eterPhase = game.meta.activePlanetId === 'eter' ? getEterPhase(game) : null;
  const chips = getPlanetQuickTraitChips(activePlanet.id, eterPhase?.phase);

  const bannerPlanet = banner ? getPlanetDefinition(banner.planetId) : null;
  const bannerChips = bannerPlanet
    ? getPlanetQuickTraitChips(
        bannerPlanet.id,
        bannerPlanet.id === 'eter' ? getEterPhase(game).phase : null,
      )
    : [];

  return (
    <>
      {/* Subtle live planet modifier whisper pill on non-Gaia worlds (hidden while arrival banner is up) */}
      {activePlanet.id !== 'gaia' && !banner && (
        <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-10 hidden sm:flex justify-center max-w-[calc(100vw-220px)]">
          <button
            type="button"
            onClick={() => openMenuTab('planets')}
            className="pointer-events-auto rounded-full border px-3 py-1 text-[11px] font-bold flex items-center gap-2 shadow-sm transition hover:brightness-95 cursor-pointer"
            style={{
              backgroundColor: `${theme.badgeBg}EE`,
              borderColor: `${theme.badgeBorder}99`,
              color: theme.badgeText,
            }}
            title="Abrir Mapa dos Planetas"
          >
            <PlanetEmblem id={activePlanet.id} size={13} className="shrink-0" />
            <span className="font-extrabold whitespace-nowrap">
              {t(activePlanet.nameKey as TranslationKey)}
            </span>
            <span className="opacity-45">·</span>
            <span className="truncate">{chips.slice(0, 3).join(' · ')}</span>
            {eterPhase && (
              <span
                className="rounded-full px-1.5 py-[1px] text-[10px] font-extrabold tabular-nums shrink-0"
                style={{
                  backgroundColor: `${theme.badgeBorder}22`,
                  color: theme.badgeText,
                }}
              >
                {formatPhaseTimer(eterPhase.remainingSec)}
              </span>
            )}
          </button>
        </div>
      )}

      {/* Celebratory Arrival Banner on Planet Transition */}
      {banner && bannerPlanet && (
        <div className="pointer-events-none fixed top-16 left-1/2 -translate-x-1/2 z-40 w-[min(420px,calc(100vw-24px))]">
          <div
            className="pointer-events-auto rounded-2xl border-2 p-3.5 shadow-[0_12px_34px_rgba(12,10,18,0.34)] flex items-start gap-3"
            style={{
              backgroundColor: '#FCF9F2',
              borderColor: bannerPlanet.accent,
            }}
            role="status"
            aria-live="polite"
          >
            <span
              className="w-10 h-10 rounded-xl border flex items-center justify-center shrink-0"
              style={{
                backgroundColor: `${bannerPlanet.accent}18`,
                borderColor: `${bannerPlanet.accent}66`,
                color: bannerPlanet.accent,
              }}
            >
              <PlanetEmblem id={bannerPlanet.id} size={22} />
            </span>

            <div className="min-w-0 flex-1 space-y-1">
              <div className="text-[10px] font-extrabold uppercase tracking-wider" style={{ color: bannerPlanet.accent }}>
                Planeta {bannerPlanet.order}/5 · Chegada concluída
              </div>
              <div className="font-display text-sm font-bold text-ink leading-tight">
                {t(bannerPlanet.nameKey as TranslationKey)}
              </div>
              <p className="text-[11px] text-ink-muted leading-snug">
                {t(bannerPlanet.subtitleKey as TranslationKey)}
              </p>
              <div className="flex flex-wrap gap-1 pt-0.5">
                {bannerChips.map((chip) => (
                  <span
                    key={chip}
                    className="rounded-md px-1.5 py-0.5 text-[10px] font-bold"
                    style={{
                      backgroundColor: `${bannerPlanet.accent}18`,
                      color: bannerPlanet.accent,
                    }}
                  >
                    {chip}
                  </span>
                ))}
                {mods.costRatioAdd > 0 && bannerPlanet.id === game.meta.activePlanetId && (
                  <span className="rounded-md bg-well px-1.5 py-0.5 text-[10px] font-semibold text-ink-muted">
                    Custos +{(mods.costRatioAdd * 100).toFixed(1)}%/nv
                  </span>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={dismiss}
              aria-label="Fechar aviso de planeta"
              className="w-7 h-7 rounded-lg border border-line bg-parchment hover:bg-well text-ink-muted flex items-center justify-center cursor-pointer shrink-0"
            >
              <CloseIcon size={13} />
            </button>
          </div>
        </div>
      )}
    </>
  );
}

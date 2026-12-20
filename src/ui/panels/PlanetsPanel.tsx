import { useEffect, useState } from 'react';
import {
  canBuyCosmicUpgrade,
  canTranscend,
  canTriggerTrueEnding,
  formatDecimal,
  getCosmicUpgradeCost,
  getCosmicUpgradeLevel,
  getEterPhase,
  getPassiveStellarFlowMultiplier,
  getPlanetPassiveFlowContribution,
  getStellarBridgeChargeRatePerSec,
  getTranscendenceCosBonus,
  getTranscendenceCost,
  getTranscendenceMultiplier,
  isPlanetUnlocked,
  previewPlanetaryAwakening,
  previewPollination,
  type EndlessChallengeId,
  type PlanetId,
} from '../../core';
import {
  COSMIC_UPGRADES,
  ENDLESS_CHALLENGES,
  getNextPlanetId,
  getPlanetDefinition,
  PLANETS,
} from '../../data/planets';
import { t, type TranslationKey } from '../../i18n';
import { getPlanetVisualTheme } from '../../render/PlanetThemes';
import { useGameStore } from '../../store/useGameStore';
import { getPlanetQuickTraitChips } from '../hud/PlanetArrivalBanner';
import {
  CheckIcon,
  CosmosIcon,
  InfinityIcon,
  LockIcon,
  PlanetEmblem,
  SparkleIcon,
} from '../icons/GameIcons';

function formatDurationShort(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m ${s % 60}s`;
}

function GalacticMapSvg({
  selectedPlanetId,
  onSelect,
}: {
  selectedPlanetId: PlanetId;
  onSelect: (id: PlanetId) => void;
}) {
  const game = useGameStore((s) => s.game);
  const cx = 160;
  const cy = 128;
  const frags = game.meta.coreFragments;
  const bridgeReady = canTriggerTrueEnding(game);

  const positions = PLANETS.map((planet) => {
    const rad = (planet.orbitAngleDeg * Math.PI) / 180;
    const px = cx + Math.cos(rad) * 94;
    const py = cy + Math.sin(rad) * 72;
    // Place Gaia's label cleanly ABOVE its ring (top of orbit), and all others cleanly BELOW their rings.
    const labelY = planet.orbitAngleDeg < -45 ? -26 : 31;
    return {
      planet,
      x: px,
      y: py,
      labelY,
    };
  });

  return (
    <div className="relative rounded-xl border-2 border-[#B89D68] bg-[#101829] shadow-sm overflow-hidden">
      <svg
        viewBox="0 0 320 256"
        className="w-full h-auto block select-none"
        role="img"
        aria-label={t('planets.title')}
      >
        <defs>
          <radialGradient id="orreryBg" cx="50%" cy="50%" r="60%">
            <stop offset="0%" stopColor="#1D2B48" />
            <stop offset="100%" stopColor="#0E1524" />
          </radialGradient>
          <radialGradient id="coreGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FFF7D6" stopOpacity="1" />
            <stop offset="45%" stopColor={bridgeReady ? '#E5B23A' : '#8A78B8'} stopOpacity="0.55" />
            <stop offset="100%" stopColor="#0E1524" stopOpacity="0" />
          </radialGradient>
        </defs>

        <rect width="320" height="256" fill="url(#orreryBg)" />

        {/* Subtle astronomical compass hairlines */}
        <line x1="20" y1={cy} x2="300" y2={cy} stroke="rgba(197,162,93,0.12)" strokeWidth="1" />
        <line x1={cx} y1="16" x2={cx} y2="240" stroke="rgba(197,162,93,0.12)" strokeWidth="1" />

        {/* Brass Orrery Orbit Ring */}
        <ellipse
          cx={cx}
          cy={cy}
          rx={94}
          ry={72}
          fill="none"
          stroke="rgba(197,162,93,0.34)"
          strokeWidth="1.2"
          strokeDasharray="4 4"
        />

        {/* Passive Stellar Flow beams from completed planets */}
        {positions.map(({ planet, x, y }) => {
          const completed = game.meta.completedPlanets.includes(planet.id);
          const unlocked = isPlanetUnlocked(game, planet.id);
          if (!unlocked && !completed) return null;
          return (
            <line
              key={`beam-${planet.id}`}
              x1={x}
              y1={y}
              x2={cx}
              y2={cy}
              stroke={completed ? planet.accentSecondary : 'rgba(197,162,93,0.28)'}
              strokeWidth={completed ? 2.4 : 1.1}
              strokeOpacity={completed ? 0.85 : 0.45}
              strokeDasharray={completed ? '6 5' : '3 5'}
            >
              {completed && !game.settings.reducedMotion && (
                <animate
                  attributeName="stroke-dashoffset"
                  from="22"
                  to="0"
                  dur="1.5s"
                  repeatCount="indefinite"
                />
              )}
            </line>
          );
        })}

        {/* Central Stellar Core */}
        <circle cx={cx} cy={cy} r={bridgeReady ? 34 : 26} fill="url(#coreGlow)" />
        <circle
          cx={cx}
          cy={cy}
          r={15}
          fill={bridgeReady ? '#F5CF6B' : '#1E2540'}
          stroke={bridgeReady ? '#FFF4C2' : '#C5A25D'}
          strokeWidth={2}
        />
        <text
          x={cx}
          y={cy + 3.5}
          textAnchor="middle"
          fontSize="10.5"
          fontWeight="700"
          fill={bridgeReady ? '#241C12' : '#F4EAD5'}
        >
          {frags}/5
        </text>

        {/* 5 Planets — Painted Shaded Orbs + Zero-Overlap Labels */}
        {positions.map(({ planet, x, y, labelY }) => {
          const active = game.meta.activePlanetId === planet.id;
          const completed = game.meta.completedPlanets.includes(planet.id);
          const unlocked = isPlanetUnlocked(game, planet.id);
          const selected = selectedPlanetId === planet.id;
          const shortName =
            planet.id === 'eter' ? 'Éter' : t(planet.nameKey as TranslationKey).split(' ')[0];

          return (
            <g
              key={planet.id}
              transform={`translate(${x}, ${y})`}
              onClick={() => onSelect(planet.id)}
              className="cursor-pointer"
            >
              {(selected || active) && (
                <circle
                  r={20}
                  fill="none"
                  stroke={selected ? '#F5CF6B' : planet.accentSecondary}
                  strokeWidth={selected ? 2 : 1.5}
                  strokeDasharray={active && !selected ? '3 3' : undefined}
                />
              )}
              <circle
                r={14.5}
                fill={unlocked ? planet.accent : '#1D2538'}
                stroke={
                  completed
                    ? '#F5CF6B'
                    : unlocked
                      ? planet.accentSecondary
                      : 'rgba(148,163,184,0.38)'
                }
                strokeWidth={completed ? 2.2 : 1.4}
              />
              {/* Subtle specular highlight on unlocked planet sphere */}
              {unlocked ? (
                <>
                  <circle cx={-4.5} cy={-4.5} r={4.5} fill="rgba(255,255,255,0.22)" />
                  <text
                    y={3.8}
                    textAnchor="middle"
                    fontSize="10"
                    fontWeight="800"
                    fill="#FFFDF8"
                  >
                    {planet.order}
                  </text>
                </>
              ) : (
                <path
                  d="M-3.5 0h7v5h-7z M-2 0v-2a2 2 0 0 1 4 0v2"
                  fill="none"
                  stroke="#94A3B8"
                  strokeWidth="1.3"
                  strokeLinecap="round"
                />
              )}
              <text
                y={labelY}
                textAnchor="middle"
                fontSize="9.5"
                fontWeight="700"
                fill={selected ? '#FCE29B' : unlocked ? '#EFE7D6' : '#8594AD'}
              >
                {shortName}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function PlanetsPanel() {
  const game = useGameStore((s) => s.game);
  const launchStellarSeed = useGameStore((s) => s.launchStellarSeed);
  const travelToPlanet = useGameStore((s) => s.travelToPlanet);
  const buyCosmicUpgrade = useGameStore((s) => s.buyCosmicUpgrade);
  const pulseStellarBridge = useGameStore((s) => s.pulseStellarBridge);
  const openEndingRitual = useGameStore((s) => s.openEndingRitual);
  const transcend = useGameStore((s) => s.transcend);
  const startEndlessChallenge = useGameStore((s) => s.startEndlessChallenge);
  const abandonEndlessChallenge = useGameStore((s) => s.abandonEndlessChallenge);
  const setActiveTab = useGameStore((s) => s.setActiveTab);

  const [selectedId, setSelectedId] = useState<PlanetId>(game.meta.activePlanetId);

  // Always follow planet changes when launching Stellar Seed or travelling
  useEffect(() => {
    setSelectedId(game.meta.activePlanetId);
  }, [game.meta.activePlanetId]);

  const notation = game.settings.notation;
  const activePlanet = getPlanetDefinition(game.meta.activePlanetId);
  const activeTheme = getPlanetVisualTheme(game);
  const selectedPlanet = getPlanetDefinition(selectedId);
  const prevPlanet =
    selectedPlanet.order > 1
      ? PLANETS.find((p) => p.order === selectedPlanet.order - 1)
      : undefined;
  const unlocked = isPlanetUnlocked(game, selectedId);
  const isCurrent = game.meta.activePlanetId === selectedId;
  const isCompleted = game.meta.completedPlanets.includes(selectedId);
  const record = game.meta.planetRecords[selectedId];

  const passiveFlowMult = getPassiveStellarFlowMultiplier(game);
  const selectedFlowMult = getPlanetPassiveFlowContribution(game, selectedId);
  const awakening = previewPlanetaryAwakening(game);
  const pollPreview = previewPollination(game);
  const nextAfterCurrent = getNextPlanetId(game.meta.activePlanetId) ?? game.meta.activePlanetId;
  const nextAfterCurrentMeta = getPlanetDefinition(nextAfterCurrent);

  const eterPhase =
    selectedId === 'eter' || game.meta.activePlanetId === 'eter' ? getEterPhase(game) : null;
  const activeTraitChips = getPlanetQuickTraitChips(activePlanet.id, eterPhase?.phase);
  const selectedTraitChips = getPlanetQuickTraitChips(
    selectedPlanet.id,
    selectedId === 'eter' ? eterPhase?.phase : null,
  );

  const bridgeRate = getStellarBridgeChargeRatePerSec(game);
  const bridgeReady = canTriggerTrueEnding(game);
  const transCost = getTranscendenceCost(game.meta.transcendenceCycle);
  const transMult = getTranscendenceMultiplier(game);
  const canDoTranscend = canTranscend(game);
  const nextCycleCos = getTranscendenceCosBonus(game.meta.transcendenceCycle);

  return (
    <div className="space-y-3">
      {/* Crystal-Clear Active Location Banner */}
      <div
        className="rounded-xl border-2 p-3 space-y-2 shadow-xs"
        style={{
          backgroundColor: activeTheme.badgeBg,
          borderColor: `${activeTheme.badgeBorder}88`,
        }}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="w-9 h-9 rounded-xl border bg-card flex items-center justify-center shrink-0"
              style={{ borderColor: `${activeTheme.badgeBorder}66`, color: activeTheme.badgeText }}
            >
              <PlanetEmblem id={activePlanet.id} size={20} />
            </span>
            <div className="min-w-0">
              <div
                className="text-[10px] font-extrabold uppercase tracking-wider whitespace-nowrap"
                style={{ color: activeTheme.badgeText }}
              >
                Planeta atual · {activePlanet.order}/5
              </div>
              <h3 className="font-display text-sm font-bold text-ink leading-tight truncate">
                {t(activePlanet.nameKey as TranslationKey)}
              </h3>
            </div>
          </div>
          <div className="text-right shrink-0 tabular-nums">
            <div className="text-xs font-extrabold text-cosmic">
              {formatDecimal(game.meta.cosmicEssence, notation)} {t('resources.cosmicEssenceShort')}
            </div>
            <div className="text-[10px] font-bold text-lumen">
              {t('planets.fragmentsLabel', { count: game.meta.coreFragments })}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-1">
          {activeTraitChips.map((chip) => (
            <span
              key={chip}
              className="rounded-md bg-card/85 border px-1.5 py-0.5 text-[10px] font-bold"
              style={{ borderColor: `${activeTheme.badgeBorder}44`, color: activeTheme.badgeText }}
            >
              {chip}
            </span>
          ))}
        </div>

        <div className="rounded-lg bg-card/80 border border-cosmic/25 px-2.5 py-1.5 text-[11px] font-bold text-cosmic tabular-nums flex items-center gap-1.5">
          <SparkleIcon size={13} className="shrink-0" />
          <span>{t('planets.passiveFlowLabel', { mult: formatDecimal(passiveFlowMult, notation) })}</span>
        </div>
      </div>

      {/* Interactive Celestial Orrery Map */}
      <GalacticMapSvg selectedPlanetId={selectedId} onSelect={setSelectedId} />

      {/* Quick 1–5 Planet Selector Strip */}
      <div className="grid grid-cols-5 gap-1">
        {PLANETS.map((p) => {
          const pActive = game.meta.activePlanetId === p.id;
          const pSelected = selectedId === p.id;
          const pUnlocked = isPlanetUnlocked(game, p.id);
          const pDone = game.meta.completedPlanets.includes(p.id);
          const shortLabel = p.id === 'eter' ? 'Éter' : t(p.nameKey as TranslationKey).split(' ')[0];
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => setSelectedId(p.id)}
              className={`rounded-lg border px-1 py-1.5 flex flex-col items-center gap-0.5 text-center transition cursor-pointer ${
                pSelected
                  ? 'bg-card shadow-xs'
                  : pUnlocked
                    ? 'bg-parchment/80 border-line hover:bg-card'
                    : 'bg-well/50 border-line/60 opacity-65'
              }`}
              style={{
                borderColor: pSelected ? p.accent : undefined,
              }}
            >
              <span style={{ color: pUnlocked ? p.accent : '#857968' }}>
                <PlanetEmblem id={p.id} size={14} />
              </span>
              <span className="text-[9.5px] font-bold text-ink truncate max-w-full">
                {shortLabel}
              </span>
              <span className="text-[8.5px] font-extrabold uppercase tracking-tight">
                {pActive ? (
                  <span style={{ color: p.accent }}>Aqui</span>
                ) : pDone ? (
                  <span className="text-lumen">✓</span>
                ) : pUnlocked ? (
                  <span className="text-sap">Livre</span>
                ) : (
                  <span className="text-ink-soft">#{p.order}</span>
                )}
              </span>
            </button>
          );
        })}
      </div>

      {/* Selected Planet Card */}
      <div
        className="game-card rounded-xl p-3.5 space-y-2.5"
        style={{ borderLeftWidth: 4, borderLeftColor: selectedPlanet.accent }}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="w-9 h-9 rounded-lg border flex items-center justify-center shrink-0"
              style={{
                borderColor: `${selectedPlanet.accent}55`,
                backgroundColor: `${selectedPlanet.accent}15`,
                color: selectedPlanet.accent,
              }}
            >
              <PlanetEmblem id={selectedPlanet.id} size={20} />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-sm font-bold text-ink">
                  {t(selectedPlanet.nameKey as TranslationKey)}
                </span>
                {isCurrent && (
                  <span className="rounded bg-sap-soft border border-sap/30 px-1.5 py-0.5 text-[9px] font-extrabold uppercase text-sap">
                    {t('planets.activeTag')}
                  </span>
                )}
                {isCompleted && (
                  <span className="rounded bg-lumen-soft border border-lumen/30 px-1.5 py-0.5 text-[9px] font-extrabold uppercase text-lumen">
                    {t('planets.completedTag')}
                  </span>
                )}
                {!unlocked && (
                  <span className="rounded bg-well px-1.5 py-0.5 text-[9px] font-bold uppercase text-ink-soft">
                    {t('planets.lockedTag')}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-ink-muted">
                {t(selectedPlanet.subtitleKey as TranslationKey)}
              </p>
            </div>
          </div>
          {isCompleted && (
            <span className="text-[11px] font-extrabold text-lumen tabular-nums shrink-0">
              {formatDecimal(selectedFlowMult, notation)}×
            </span>
          )}
        </div>

        <div className="flex flex-wrap gap-1">
          {selectedTraitChips.map((chip) => (
            <span
              key={chip}
              className="rounded-md px-2 py-0.5 text-[10px] font-bold"
              style={{ backgroundColor: `${selectedPlanet.accent}18`, color: selectedPlanet.accent }}
            >
              {chip}
            </span>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-1.5 text-[11px]">
          <div className="rounded-lg border border-line bg-parchment/80 px-2.5 py-2">
            <div className="text-[10px] uppercase font-extrabold text-ink-soft">
              {t('planets.modifierLabel')}:{' '}
              <span className="text-ink normal-case">
                {t(selectedPlanet.modifierTitleKey as TranslationKey)}
              </span>
            </div>
            <p className="text-ink-muted mt-0.5">
              {t(selectedPlanet.modifierDescKey as TranslationKey)}
            </p>
          </div>
          <div className="rounded-lg border border-lumen/25 bg-lumen-soft/55 px-2.5 py-2">
            <div className="text-[10px] uppercase font-extrabold text-lumen">
              {t('planets.relicLabel')}:{' '}
              <span className="text-ink normal-case">
                {t(selectedPlanet.relicTitleKey as TranslationKey)}
              </span>
            </div>
            <p className="text-ink-muted mt-0.5">
              {t(selectedPlanet.relicDescKey as TranslationKey)}
            </p>
          </div>
        </div>

        {selectedId === 'eter' && eterPhase && (
          <div className="rounded-lg border border-cosmic/30 bg-cosmic-soft px-2.5 py-2 text-[11px] space-y-0.5">
            <div className="flex items-center justify-between font-bold text-cosmic">
              <span>{t('planets.eterPhaseTitle')}</span>
              <span className="tabular-nums text-[10px]">
                {t('planets.eterPhaseTimer', { sec: Math.ceil(eterPhase.remainingSec) })}
              </span>
            </div>
            <div className="text-ink-muted">
              {t(`planets.eterPhases.${eterPhase.phase}` as TranslationKey)}
            </div>
          </div>
        )}

        {record && (record.bestLumenPerSec.gt(0) || record.completions > 0) && (
          <div className="flex flex-wrap gap-1.5 text-[10px] font-semibold text-ink-muted tabular-nums">
            {record.bestLumenPerSec.gt(0) && (
              <span className="rounded bg-well border border-line px-2 py-0.5">
                {t('planets.recordBestLps', {
                  value: formatDecimal(record.bestLumenPerSec, notation),
                })}
              </span>
            )}
            {record.bestCompletionSec !== null && (
              <span className="rounded bg-well border border-line px-2 py-0.5">
                {t('planets.recordBestTime', {
                  time: formatDurationShort(record.bestCompletionSec),
                })}
              </span>
            )}
            {record.completions > 0 && (
              <span className="rounded bg-well border border-line px-2 py-0.5">
                {t('planets.recordCompletions', { count: record.completions })}
              </span>
            )}
          </div>
        )}

        {!unlocked && prevPlanet && (
          <div className="rounded-lg border border-dashed border-line-strong bg-parchment px-3 py-2 text-[11px] text-ink-muted flex items-center gap-1.5">
            <LockIcon size={12} className="shrink-0 text-ink-soft" />
            <span>{t('planets.unlockHint', { prev: t(prevPlanet.nameKey as TranslationKey) })}</span>
          </div>
        )}

        {unlocked && !isCurrent && (
          <div className="space-y-1.5">
            {pollPreview.canPollinate && (
              <div className="rounded-lg border border-pollen/35 bg-pollen-soft px-2.5 py-1.5 text-[10.5px] font-semibold text-pollen flex items-center justify-between gap-2">
                <span>
                  Você tem +{formatDecimal(pollPreview.pollenGain, notation)} POL pendentes nesta run!
                </span>
                <button
                  type="button"
                  onClick={() => setActiveTab('mutations')}
                  className="underline font-extrabold shrink-0 cursor-pointer"
                >
                  Polinizar antes
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={() => travelToPlanet(selectedId)}
              className="w-full min-h-[42px] rounded-xl game-btn-primary text-xs font-bold cursor-pointer"
            >
              {t('planets.travelBtn', { planet: t(selectedPlanet.nameKey as TranslationKey) })}
            </button>
            <p className="text-[10px] text-ink-soft text-center">{t('planets.travelHint')}</p>
          </div>
        )}
      </div>

      {/* Planetary Awakening / Stellar Seed Card */}
      <div
        className={`game-card rounded-xl p-3.5 space-y-2.5 border-l-4 border-l-lumen ${
          awakening.canAwaken ? 'bg-lumen-soft/50' : ''
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-lumen flex items-center gap-1.5">
            <SparkleIcon size={14} />
            <span>{t('planets.awakeningTitle')}</span>
          </h4>
          <span className="text-[11px] font-extrabold text-cosmic tabular-nums">
            {t('planets.awakeningCosReward', { cos: formatDecimal(awakening.cosGain, notation) })}
          </span>
        </div>

        <ul className="space-y-1.5 rounded-lg bg-parchment border border-line/70 px-2.5 py-2 text-[11px] tabular-nums">
          {[
            {
              met: awakening.rootReady,
              label: t('planets.awakeningReqRoot', { root: awakening.requiredRoot }),
            },
            {
              met: awakening.canopyReady,
              label: t('planets.awakeningReqCanopy', { tier: awakening.requiredCanopyTier }),
            },
            {
              met: awakening.lumenReady,
              label: t('planets.awakeningReqLumen', {
                value: formatDecimal(awakening.lumenCost, notation),
              }),
            },
            {
              met: awakening.starDewReady,
              label: t('planets.awakeningReqDew', {
                value: formatDecimal(awakening.starDewCost, notation),
              }),
            },
          ].map((item, idx) => (
            <li
              key={idx}
              className={`flex items-center gap-2 font-medium ${
                item.met ? 'text-sap' : 'text-ink-muted'
              }`}
            >
              <span
                className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 border ${
                  item.met
                    ? 'border-sap bg-sap text-white'
                    : 'border-line-strong bg-card text-transparent'
                }`}
              >
                <CheckIcon size={10} strokeWidth={3} />
              </span>
              <span>{item.label}</span>
            </li>
          ))}
        </ul>

        {awakening.grantsFragment && (
          <div className="text-[11px] font-extrabold text-lumen">
            {t('planets.awakeningFragmentReward')}
          </div>
        )}

        <button
          type="button"
          disabled={!awakening.canAwaken}
          onClick={() => launchStellarSeed(nextAfterCurrent)}
          className={`w-full min-h-[44px] rounded-xl text-xs font-bold tabular-nums transition ${
            awakening.canAwaken ? 'game-btn-gold cursor-pointer' : 'game-btn-disabled'
          }`}
        >
          {t('planets.launchSeedTo', {
            planet: t(nextAfterCurrentMeta.nameKey as TranslationKey),
            cos: formatDecimal(awakening.cosGain, notation),
          })}
        </button>
      </div>

      {/* Stellar Bridge & True Ending Card */}
      {game.meta.coreFragments >= 5 && (
        <div
          className={`game-card rounded-xl p-3.5 space-y-2.5 border-l-4 border-l-lumen ${
            bridgeReady ? 'bg-lumen-soft/65' : ''
          }`}
        >
          <div>
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-lumen">
              {t('planets.bridgeTitle')}
            </h4>
            <p className="text-[11px] text-ink-muted mt-0.5">{t('planets.bridgeSubtitle')}</p>
          </div>
          <div className="space-y-1 tabular-nums">
            <div className="flex justify-between text-[11px] font-bold text-ink">
              <span>
                {t('planets.bridgeCharge', { pct: Math.round(game.meta.stellarBridgeCharge) })}
              </span>
              {bridgeRate > 0 && <span className="text-lumen">+{bridgeRate.toFixed(1)}%/s</span>}
            </div>
            <div className="h-2.5 rounded-full bg-well border border-line overflow-hidden">
              <div
                className="h-full rounded-full bg-lumen-bright transition-[width] duration-200"
                style={{ width: `${Math.min(100, game.meta.stellarBridgeCharge)}%` }}
              />
            </div>
          </div>

          {bridgeReady ? (
            <button
              type="button"
              onClick={openEndingRitual}
              className="w-full min-h-[46px] rounded-xl game-btn-gold text-sm font-extrabold cursor-pointer"
            >
              {t('planets.bridgeOpenRitual')}
            </button>
          ) : (
            <button
              type="button"
              onClick={pulseStellarBridge}
              className="w-full min-h-[42px] rounded-xl game-btn-cosmic text-xs font-bold cursor-pointer"
            >
              {t('planets.bridgePulse')}
            </button>
          )}
        </div>
      )}

      {/* Cosmic Essence (COS) Upgrades */}
      <div className="space-y-2">
        <div className="px-0.5">
          <h4 className="text-[11px] font-extrabold uppercase tracking-wider text-cosmic flex items-center gap-1.5">
            <CosmosIcon size={13} />
            <span>{t('planets.cosmicUpgradesTitle')}</span>
          </h4>
          <p className="text-[10.5px] text-ink-muted">{t('planets.cosmicUpgradesSubtitle')}</p>
        </div>
        {COSMIC_UPGRADES.map((up) => {
          const lvl = getCosmicUpgradeLevel(game, up.id);
          const maxed = lvl >= up.maxLevel;
          const canBuy = canBuyCosmicUpgrade(game, up.id);
          const cost = getCosmicUpgradeCost(up.id, lvl);
          return (
            <div
              key={up.id}
              className="game-card rounded-xl p-3 space-y-2"
              style={{ borderLeftWidth: 4, borderLeftColor: up.accent }}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-xs font-bold text-ink">
                    {t(up.nameKey as TranslationKey)}
                  </span>
                  <span
                    className="rounded px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums"
                    style={{ backgroundColor: `${up.accent}1A`, color: up.accent }}
                  >
                    {lvl}/{up.maxLevel}
                  </span>
                </div>
                <p className="text-[11px] text-ink-muted mt-0.5">
                  {t(up.descKey as TranslationKey)}
                </p>
              </div>
              {maxed ? (
                <div className="w-full min-h-[34px] rounded-lg border border-cosmic/30 bg-cosmic-soft flex items-center justify-center gap-1.5 text-[11px] font-extrabold text-cosmic">
                  <CheckIcon size={13} />
                  <span>{t('planets.cosmicMaxed')}</span>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={!canBuy}
                  onClick={() => buyCosmicUpgrade(up.id)}
                  className={`w-full min-h-[40px] rounded-xl px-3 flex items-center justify-between text-xs font-bold tabular-nums transition ${
                    canBuy ? 'game-btn-cosmic cursor-pointer' : 'game-btn-disabled'
                  }`}
                >
                  <span>{t('planets.buyCosmic')}</span>
                  <span className="font-extrabold">
                    {formatDecimal(cost, notation)} {t('resources.cosmicEssenceShort')}
                  </span>
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Endless Mode (Transcendence / NG+) */}
      {game.meta.endlessModeUnlocked && (
        <div className="game-card rounded-xl p-3.5 space-y-3 border-l-4 border-l-cosmic">
          <div>
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-cosmic flex items-center gap-1.5">
              <InfinityIcon size={15} />
              <span>{t('endless.title')}</span>
            </h4>
            <p className="text-[11px] text-ink-muted mt-0.5">{t('endless.subtitle')}</p>
          </div>

          <div className="rounded-lg bg-parchment border border-line p-2.5 text-[11px] space-y-1 tabular-nums">
            <div className="font-extrabold text-ink">
              {t('endless.cycleLabel', { cycle: game.meta.transcendenceCycle })}
            </div>
            <div className="font-bold text-lumen">
              {t('endless.cycleBonus', { mult: formatDecimal(transMult, notation) })}
            </div>
            <div className="text-ink-muted">
              {t('endless.nextCycleCost', {
                cost: formatDecimal(transCost, notation),
                cos: formatDecimal(nextCycleCos, notation),
              })}
            </div>
          </div>

          <button
            type="button"
            disabled={!canDoTranscend}
            onClick={transcend}
            className={`w-full min-h-[42px] rounded-xl text-xs font-bold transition ${
              canDoTranscend ? 'game-btn-cosmic cursor-pointer' : 'game-btn-disabled'
            }`}
          >
            {t('endless.transcendBtn', { cycle: game.meta.transcendenceCycle + 1 })}
          </button>

          <div className="space-y-2 pt-1">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-ink-soft">
              {t('endless.challengesTitle')}
            </div>
            {ENDLESS_CHALLENGES.map((ch) => {
              const active = game.meta.activeChallenge === ch.id;
              const done = game.meta.completedChallenges.includes(ch.id);
              return (
                <div
                  key={ch.id}
                  className="rounded-lg border border-line bg-parchment/80 p-2.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2 text-xs font-bold">
                    <span style={{ color: ch.accent }}>{t(ch.nameKey as TranslationKey)}</span>
                    {done && (
                      <span className="rounded bg-sap-soft px-1.5 py-0.5 text-[9px] font-extrabold text-sap">
                        {t('endless.challengeDone')}
                      </span>
                    )}
                    {active && !done && (
                      <span className="rounded bg-lumen-soft px-1.5 py-0.5 text-[9px] font-extrabold text-lumen">
                        {t('endless.challengeActive')}
                      </span>
                    )}
                  </div>
                  <p className="text-[10.5px] text-ink-muted">{t(ch.descKey as TranslationKey)}</p>
                  <p className="text-[10.5px] font-semibold text-sap">
                    {t(ch.rewardKey as TranslationKey)}
                  </p>
                  {active ? (
                    <button
                      type="button"
                      onClick={abandonEndlessChallenge}
                      className="w-full min-h-[36px] rounded-lg border border-danger/35 bg-danger-soft text-[11px] font-bold text-danger cursor-pointer"
                    >
                      {t('endless.challengeAbandon')}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        startEndlessChallenge(ch.id as Exclude<EndlessChallengeId, 'none'>)
                      }
                      className="w-full min-h-[36px] rounded-lg game-btn-secondary text-[11px] font-bold cursor-pointer"
                    >
                      {t('endless.challengeStart')}
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          <button
            type="button"
            onClick={openEndingRitual}
            className="w-full min-h-[40px] rounded-xl game-btn-secondary text-xs font-bold cursor-pointer"
          >
            {t('ending.replayRitual')}
          </button>
        </div>
      )}
    </div>
  );
}

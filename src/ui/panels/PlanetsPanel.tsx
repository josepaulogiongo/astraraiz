import { useState } from 'react';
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
  getTranscendenceCost,
  getTranscendenceMultiplier,
  isPlanetUnlocked,
  previewPlanetaryAwakening,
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
import { useGameStore } from '../../store/useGameStore';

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
  const cx = 150;
  const cy = 112;
  const frags = game.meta.coreFragments;
  const bridgeReady = canTriggerTrueEnding(game);

  const positions = PLANETS.map((planet) => {
    const rad = (planet.orbitAngleDeg * Math.PI) / 180;
    return {
      planet,
      x: cx + Math.cos(rad) * (planet.orbitRadiusPx * 1.18),
      y: cy + Math.sin(rad) * (planet.orbitRadiusPx * 0.92),
    };
  });

  return (
    <div className="relative rounded-2xl border border-cosmic/35 bg-[radial-gradient(circle_at_center,rgba(88,28,135,0.28),rgba(6,4,18,0.96))] p-2 overflow-hidden">
      <svg
        viewBox="0 0 300 224"
        className="w-full h-auto block select-none"
        role="img"
        aria-label={t('planets.title')}
      >
        <defs>
          <radialGradient id="coreGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FEF9C3" stopOpacity="1" />
            <stop offset="40%" stopColor={bridgeReady ? '#FACC15' : '#C084FC'} stopOpacity="0.65" />
            <stop offset="100%" stopColor="#090714" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Subtle orbit ellipse */}
        <ellipse
          cx={cx}
          cy={cy}
          rx={92}
          ry={72}
          fill="none"
          stroke="rgba(148,163,184,0.18)"
          strokeDasharray="4 4"
        />

        {/* Animated Passive Stellar Flow beams from completed planets */}
        {positions.map(({ planet, x, y }) => {
          const completed = game.meta.completedPlanets.includes(planet.id);
          const unlocked = isPlanetUnlocked(game, planet.id);
          if (!unlocked && !completed) return null;
          return (
            <g key={`beam-${planet.id}`}>
              <line
                x1={x}
                y1={y}
                x2={cx}
                y2={cy}
                stroke={completed ? planet.accent : 'rgba(148,163,184,0.22)'}
                strokeWidth={completed ? 2.6 : 1.1}
                strokeOpacity={completed ? 0.85 : 0.4}
                strokeDasharray={completed ? '6 6' : '3 5'}
              >
                {completed && !game.settings.reducedMotion && (
                  <animate
                    attributeName="stroke-dashoffset"
                    from="24"
                    to="0"
                    dur="1.4s"
                    repeatCount="indefinite"
                  />
                )}
              </line>
            </g>
          );
        })}

        {/* Central Stellar Core */}
        <circle cx={cx} cy={cy} r={bridgeReady ? 34 : 26} fill="url(#coreGlow)" />
        <circle
          cx={cx}
          cy={cy}
          r={14}
          fill={bridgeReady ? '#FEF08A' : '#1E1038'}
          stroke={bridgeReady ? '#FACC15' : '#C084FC'}
          strokeWidth={2}
        />
        <text
          x={cx}
          y={cy + 3.5}
          textAnchor="middle"
          fontSize="10"
          fontWeight="700"
          fill={bridgeReady ? '#1E1B4B' : '#F3E8FF'}
        >
          {frags}/5
        </text>

        {/* 5 Planets */}
        {positions.map(({ planet, x, y }) => {
          const active = game.meta.activePlanetId === planet.id;
          const completed = game.meta.completedPlanets.includes(planet.id);
          const unlocked = isPlanetUnlocked(game, planet.id);
          const selected = selectedPlanetId === planet.id;
          return (
            <g
              key={planet.id}
              transform={`translate(${x}, ${y})`}
              onClick={() => onSelect(planet.id)}
              className="cursor-pointer"
            >
              {(selected || active) && (
                <circle
                  r={21}
                  fill="none"
                  stroke={selected ? '#FEF08A' : planet.accent}
                  strokeWidth={selected ? 2 : 1.5}
                  strokeDasharray={active && !selected ? '3 3' : undefined}
                />
              )}
              <circle
                r={16}
                fill={unlocked ? `${planet.accent}22` : 'rgba(15,23,42,0.75)'}
                stroke={completed ? planet.accent : unlocked ? `${planet.accent}AA` : 'rgba(148,163,184,0.3)'}
                strokeWidth={completed ? 2.4 : 1.4}
              />
              <text
                y={4.5}
                textAnchor="middle"
                fontSize="14"
                opacity={unlocked ? 1 : 0.4}
              >
                {unlocked ? planet.icon : '🔒'}
              </text>
              <text
                y={28}
                textAnchor="middle"
                fontSize="8.5"
                fontWeight="700"
                fill={unlocked ? '#E2E8F0' : '#64748B'}
              >
                {t(planet.nameKey as TranslationKey).split(' ')[0]}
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

  const [selectedId, setSelectedId] = useState<PlanetId>(game.meta.activePlanetId);

  const notation = game.settings.notation;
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
  const nextAfterCurrent = getNextPlanetId(game.meta.activePlanetId) ?? game.meta.activePlanetId;
  const nextAfterCurrentMeta = getPlanetDefinition(nextAfterCurrent);

  const eterPhase =
    selectedId === 'eter' || game.meta.activePlanetId === 'eter'
      ? getEterPhase(game)
      : null;

  const bridgeRate = getStellarBridgeChargeRatePerSec(game);
  const bridgeReady = canTriggerTrueEnding(game);
  const transCost = getTranscendenceCost(game.meta.transcendenceCycle);
  const transMult = getTranscendenceMultiplier(game);
  const canDoTranscend = canTranscend(game);
  const nextCycleCos = Math.round(100 * Math.pow(5, Math.min(40, game.meta.transcendenceCycle)));

  return (
    <div className="space-y-3">
      {/* Summary Header */}
      <div className="rounded-2xl border border-cosmic/40 bg-purple-950/25 p-3 space-y-1.5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-purple-200">
              🌌 {t('planets.title')}
            </h3>
            <p className="text-[11px] text-slate-300 mt-0.5 leading-snug">
              {t('planets.subtitle')}
            </p>
          </div>
          <div className="text-right shrink-0 tabular-nums">
            <div className="text-xs font-bold text-cosmic">
              {formatDecimal(game.meta.cosmicEssence, notation)} {t('resources.cosmicEssenceShort')}
            </div>
            <div className="text-[10px] text-amber-200">
              {t('planets.fragmentsLabel', { count: game.meta.coreFragments })}
            </div>
          </div>
        </div>
        <div className="rounded-xl bg-white/5 border border-white/10 px-2.5 py-1.5 text-[11px] font-semibold text-cyan-200 tabular-nums">
          ✨ {t('planets.passiveFlowLabel', { mult: formatDecimal(passiveFlowMult, notation) })}
        </div>
      </div>

      {/* Interactive Galactic Map SVG */}
      <GalacticMapSvg selectedPlanetId={selectedId} onSelect={setSelectedId} />

      {/* Selected Planet Card */}
      <div
        className="rounded-2xl border p-3.5 space-y-2.5"
        style={{
          borderColor: `${selectedPlanet.accent}66`,
          backgroundColor: `${selectedPlanet.accent}0E`,
        }}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-2xl leading-none" aria-hidden="true">
              {selectedPlanet.icon}
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-sm font-bold text-white">
                  {t(selectedPlanet.nameKey as TranslationKey)}
                </span>
                {isCurrent && (
                  <span className="rounded bg-emerald-400/20 px-1.5 py-0.5 text-[9px] font-bold uppercase text-emerald-200">
                    {t('planets.activeTag')}
                  </span>
                )}
                {isCompleted && (
                  <span className="rounded bg-amber-400/20 px-1.5 py-0.5 text-[9px] font-bold uppercase text-amber-200">
                    ✓ {t('planets.completedTag')}
                  </span>
                )}
                {!unlocked && (
                  <span className="rounded bg-white/10 px-1.5 py-0.5 text-[9px] font-bold uppercase text-slate-400">
                    🔒 {t('planets.lockedTag')}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-300">
                {t(selectedPlanet.subtitleKey as TranslationKey)}
              </p>
            </div>
          </div>
          {isCompleted && (
            <span className="text-[10px] font-bold text-amber-200 tabular-nums shrink-0">
              {formatDecimal(selectedFlowMult, notation)}×
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-1.5 text-[11px]">
          <div className="rounded-xl border border-white/10 bg-slate-950/50 px-2.5 py-2">
            <div className="text-[10px] uppercase font-bold text-slate-400">
              {t('planets.modifierLabel')}:{' '}
              <span className="text-white normal-case">
                {t(selectedPlanet.modifierTitleKey as TranslationKey)}
              </span>
            </div>
            <p className="text-slate-200 mt-0.5">
              {t(selectedPlanet.modifierDescKey as TranslationKey)}
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-slate-950/50 px-2.5 py-2">
            <div className="text-[10px] uppercase font-bold text-amber-300">
              {t('planets.relicLabel')}:{' '}
              <span className="text-amber-100 normal-case">
                {t(selectedPlanet.relicTitleKey as TranslationKey)}
              </span>
            </div>
            <p className="text-slate-300 mt-0.5">
              {t(selectedPlanet.relicDescKey as TranslationKey)}
            </p>
          </div>
        </div>

        {selectedId === 'eter' && eterPhase && (
          <div className="rounded-xl border border-pink-400/40 bg-pink-950/25 px-2.5 py-2 text-[11px] space-y-0.5">
            <div className="flex items-center justify-between font-bold text-pink-200">
              <span>🌙☀️ {t('planets.eterPhaseTitle')}</span>
              <span className="tabular-nums text-[10px]">
                {t('planets.eterPhaseTimer', { sec: Math.ceil(eterPhase.remainingSec) })}
              </span>
            </div>
            <div className="text-slate-200">
              {t(`planets.eterPhases.${eterPhase.phase}` as TranslationKey)}
            </div>
          </div>
        )}

        {record && (record.bestLumenPerSec.gt(0) || record.completions > 0) && (
          <div className="flex flex-wrap gap-2 text-[10px] text-slate-300 tabular-nums">
            {record.bestLumenPerSec.gt(0) && (
              <span className="rounded-md bg-white/8 px-2 py-0.5">
                {t('planets.recordBestLps', {
                  value: formatDecimal(record.bestLumenPerSec, notation),
                })}
              </span>
            )}
            {record.bestCompletionSec !== null && (
              <span className="rounded-md bg-white/8 px-2 py-0.5">
                {t('planets.recordBestTime', {
                  time: formatDurationShort(record.bestCompletionSec),
                })}
              </span>
            )}
            {record.completions > 0 && (
              <span className="rounded-md bg-white/8 px-2 py-0.5">
                {t('planets.recordCompletions', { count: record.completions })}
              </span>
            )}
          </div>
        )}

        {!unlocked && prevPlanet && (
          <div className="rounded-xl border border-dashed border-white/15 bg-slate-950/50 px-3 py-2 text-[11px] text-slate-400">
            🔒 {t('planets.unlockHint', { prev: t(prevPlanet.nameKey as TranslationKey) })}
          </div>
        )}

        {unlocked && !isCurrent && (
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => travelToPlanet(selectedId)}
              className="w-full min-h-[44px] rounded-xl border border-cyan-400/55 bg-cyan-500/20 hover:bg-cyan-500/30 text-xs font-bold text-white cursor-pointer transition"
            >
              {t('planets.travelBtn', { planet: t(selectedPlanet.nameKey as TranslationKey) })}
            </button>
            <p className="text-[10px] text-slate-400 text-center">
              {t('planets.travelHint')}
            </p>
          </div>
        )}
      </div>

      {/* Planetary Awakening / Stellar Seed Card */}
      <div
        className={`rounded-2xl border p-3.5 space-y-2.5 ${
          awakening.canAwaken
            ? 'border-amber-300/75 bg-gradient-to-br from-purple-950/70 to-amber-950/40 shadow-[0_0_24px_rgba(250,204,21,0.18)]'
            : 'border-white/12 bg-slate-950/60'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-amber-200">
            🌠 {t('planets.awakeningTitle')}
          </h4>
          <span className="text-[11px] font-bold text-cosmic tabular-nums">
            {t('planets.awakeningCosReward', { cos: formatDecimal(awakening.cosGain, notation) })}
          </span>
        </div>

        <div className="space-y-1 text-[11px] tabular-nums">
          <div className={awakening.rootReady ? 'text-emerald-300' : 'text-slate-400'}>
            {awakening.rootReady ? '✓' : '○'} {t('planets.awakeningReqRoot', { root: awakening.requiredRoot })}
          </div>
          <div className={awakening.canopyReady ? 'text-emerald-300' : 'text-slate-400'}>
            {awakening.canopyReady ? '✓' : '○'} {t('planets.awakeningReqCanopy', { tier: awakening.requiredCanopyTier })}
          </div>
          <div className={awakening.lumenReady ? 'text-emerald-300' : 'text-slate-400'}>
            {awakening.lumenReady ? '✓' : '○'}{' '}
            {t('planets.awakeningReqLumen', { value: formatDecimal(awakening.lumenCost, notation) })}
          </div>
          <div className={awakening.starDewReady ? 'text-emerald-300' : 'text-slate-400'}>
            {awakening.starDewReady ? '✓' : '○'}{' '}
            {t('planets.awakeningReqDew', { value: formatDecimal(awakening.starDewCost, notation) })}
          </div>
        </div>

        {awakening.grantsFragment && (
          <div className="text-[11px] font-bold text-amber-300">
            {t('planets.awakeningFragmentReward')}
          </div>
        )}

        <button
          type="button"
          disabled={!awakening.canAwaken}
          onClick={() => launchStellarSeed(nextAfterCurrent)}
          className={`w-full min-h-[48px] rounded-xl border text-xs font-bold transition tabular-nums ${
            awakening.canAwaken
              ? 'border-amber-300/80 bg-gradient-to-r from-purple-500/40 to-amber-500/40 hover:brightness-110 text-white cursor-pointer'
              : 'border-white/10 bg-white/5 text-slate-500 cursor-not-allowed'
          }`}
        >
          {t('planets.launchSeedTo', {
            planet: t(nextAfterCurrentMeta.nameKey as TranslationKey),
            cos: formatDecimal(awakening.cosGain, notation),
          })}
        </button>
      </div>

      {/* Stellar Bridge & True Ending Card (when 5/5 fragments gathered) */}
      {game.meta.coreFragments >= 5 && (
        <div
          className={`rounded-2xl border p-3.5 space-y-2.5 ${
            bridgeReady
              ? 'border-lumen/80 bg-gradient-to-br from-amber-950/65 to-pink-950/55 shadow-[0_0_28px_rgba(250,204,21,0.22)]'
              : 'border-pink-400/50 bg-pink-950/25'
          }`}
        >
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-lumen">
              🌉 {t('planets.bridgeTitle')}
            </h4>
            <p className="text-[11px] text-slate-200 mt-0.5">
              {t('planets.bridgeSubtitle')}
            </p>
          </div>
          <div className="space-y-1 tabular-nums">
            <div className="flex justify-between text-[11px] font-semibold text-amber-100">
              <span>{t('planets.bridgeCharge', { pct: Math.round(game.meta.stellarBridgeCharge) })}</span>
              {bridgeRate > 0 && <span>+{bridgeRate.toFixed(1)}%/s</span>}
            </div>
            <div className="h-2.5 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-cosmic via-pink-400 to-lumen transition-[width] duration-200"
                style={{ width: `${Math.min(100, game.meta.stellarBridgeCharge)}%` }}
              />
            </div>
          </div>

          {bridgeReady ? (
            <button
              type="button"
              onClick={openEndingRitual}
              className="w-full min-h-[50px] rounded-xl border border-amber-200 bg-gradient-to-r from-amber-400/45 via-pink-400/45 to-purple-400/45 hover:brightness-110 text-sm font-extrabold text-white cursor-pointer animate-pulse"
            >
              {t('planets.bridgeOpenRitual')}
            </button>
          ) : (
            <button
              type="button"
              onClick={pulseStellarBridge}
              className="w-full min-h-[46px] rounded-xl border border-pink-400/60 bg-pink-500/25 hover:bg-pink-500/35 text-xs font-bold text-white cursor-pointer"
            >
              {t('planets.bridgePulse')}
            </button>
          )}
        </div>
      )}

      {/* Cosmic Essence (COS) Upgrades */}
      <div className="space-y-2">
        <div className="px-1">
          <h4 className="text-[11px] font-bold uppercase tracking-wider text-purple-200">
            💠 {t('planets.cosmicUpgradesTitle')}
          </h4>
          <p className="text-[10px] text-slate-400">{t('planets.cosmicUpgradesSubtitle')}</p>
        </div>
        {COSMIC_UPGRADES.map((up) => {
          const lvl = getCosmicUpgradeLevel(game, up.id);
          const maxed = lvl >= up.maxLevel;
          const canBuy = canBuyCosmicUpgrade(game, up.id);
          const cost = getCosmicUpgradeCost(up.id, lvl);
          return (
            <div
              key={up.id}
              className="rounded-2xl border border-white/10 bg-white/[0.035] p-3 space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2 min-w-0">
                  <span className="text-lg leading-none mt-0.5">{up.icon}</span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs font-bold text-slate-100">
                        {t(up.nameKey as TranslationKey)}
                      </span>
                      <span
                        className="rounded px-1.5 py-0.5 text-[10px] font-bold tabular-nums"
                        style={{ backgroundColor: `${up.accent}22`, color: up.accent }}
                      >
                        {lvl}/{up.maxLevel}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-300 mt-0.5">
                      {t(up.descKey as TranslationKey)}
                    </p>
                  </div>
                </div>
              </div>
              {maxed ? (
                <div className="w-full min-h-[36px] rounded-xl border border-purple-400/40 bg-purple-500/15 flex items-center justify-center text-[11px] font-bold text-purple-200">
                  ✓ {t('planets.cosmicMaxed')}
                </div>
              ) : (
                <button
                  type="button"
                  disabled={!canBuy}
                  onClick={() => buyCosmicUpgrade(up.id)}
                  className={`w-full min-h-[44px] rounded-xl px-3 border flex items-center justify-between text-xs font-bold tabular-nums transition ${
                    canBuy
                      ? 'border-cosmic/65 bg-cosmic/25 hover:bg-cosmic/35 text-white cursor-pointer'
                      : 'border-white/10 bg-white/5 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <span>{t('planets.buyCosmic')}</span>
                  <span>
                    💠 {formatDecimal(cost, notation)} {t('resources.cosmicEssenceShort')}
                  </span>
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Endless Mode (Transcendence / NG+) */}
      {game.meta.endlessModeUnlocked && (
        <div className="rounded-2xl border border-purple-300/45 bg-gradient-to-br from-indigo-950/60 to-purple-950/50 p-3.5 space-y-3">
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-amber-200">
              ♾️ {t('endless.title')}
            </h4>
            <p className="text-[11px] text-slate-300 mt-0.5">{t('endless.subtitle')}</p>
          </div>

          <div className="rounded-xl bg-slate-950/55 border border-white/10 p-2.5 text-[11px] space-y-1 tabular-nums">
            <div className="font-bold text-purple-100">
              {t('endless.cycleLabel', { cycle: game.meta.transcendenceCycle })}
            </div>
            <div className="text-amber-200">
              {t('endless.cycleBonus', { mult: formatDecimal(transMult, notation) })}
            </div>
            <div className="text-slate-400">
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
            className={`w-full min-h-[46px] rounded-xl border text-xs font-bold transition ${
              canDoTranscend
                ? 'border-purple-300/80 bg-purple-500/35 hover:bg-purple-500/45 text-white cursor-pointer'
                : 'border-white/10 bg-white/5 text-slate-500 cursor-not-allowed'
            }`}
          >
            {t('endless.transcendBtn', { cycle: game.meta.transcendenceCycle + 1 })}
          </button>

          <div className="space-y-2 pt-1">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-300">
              {t('endless.challengesTitle')}
            </div>
            {ENDLESS_CHALLENGES.map((ch) => {
              const active = game.meta.activeChallenge === ch.id;
              const done = game.meta.completedChallenges.includes(ch.id);
              return (
                <div
                  key={ch.id}
                  className="rounded-xl border border-white/12 bg-slate-950/50 p-2.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2 text-xs font-bold">
                    <span style={{ color: ch.accent }}>
                      {ch.icon} {t(ch.nameKey as TranslationKey)}
                    </span>
                    {done && (
                      <span className="rounded bg-emerald-400/20 px-1.5 py-0.5 text-[9px] text-emerald-200">
                        ✓ {t('endless.challengeDone')}
                      </span>
                    )}
                    {active && !done && (
                      <span className="rounded bg-amber-400/20 px-1.5 py-0.5 text-[9px] text-amber-200">
                        {t('endless.challengeActive')}
                      </span>
                    )}
                  </div>
                  <p className="text-[10px] text-slate-300">{t(ch.descKey as TranslationKey)}</p>
                  <p className="text-[10px] text-emerald-300/90">{t(ch.rewardKey as TranslationKey)}</p>
                  {active ? (
                    <button
                      type="button"
                      onClick={abandonEndlessChallenge}
                      className="w-full min-h-[36px] rounded-lg border border-red-400/40 bg-red-500/15 text-[11px] font-semibold text-red-200 cursor-pointer"
                    >
                      {t('endless.challengeAbandon')}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => startEndlessChallenge(ch.id as Exclude<EndlessChallengeId, 'none'>)}
                      className="w-full min-h-[36px] rounded-lg border border-white/20 bg-white/8 hover:bg-white/15 text-[11px] font-semibold text-slate-100 cursor-pointer"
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
            className="w-full min-h-[40px] rounded-xl border border-amber-300/40 bg-amber-500/15 hover:bg-amber-500/25 text-xs font-semibold text-amber-100 cursor-pointer"
          >
            ✨ {t('ending.replayRitual')}
          </button>
        </div>
      )}
    </div>
  );
}

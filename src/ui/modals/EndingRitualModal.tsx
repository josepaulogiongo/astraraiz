import { useCallback, useEffect, useRef, useState } from 'react';
import { soundEngine } from '../../audio/SoundEngine';
import { formatDecimal } from '../../core';
import { ACHIEVEMENTS } from '../../data/achievements';
import { getGuardianDefinition } from '../../data/guardians';
import { PLANETS } from '../../data/planets';
import { t, type TranslationKey } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import { InfinityIcon, PlanetEmblem, SparkleIcon } from '../icons/GameIcons';

type RitualPhase = 'ascent' | 'pulses' | 'bloom' | 'victory';

function formatPlayTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d > 0) return `${d}d ${h}h ${m}m`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m ${s % 60}s`;
}

function getFavoriteGuardianName(activations: Record<string, number>): string {
  let bestId: string | null = null;
  let bestCount = 0;
  for (const [id, count] of Object.entries(activations)) {
    if (count > bestCount) {
      bestCount = count;
      bestId = id;
    }
  }
  if (!bestId) {
    return t('ending.noGuardianYet');
  }
  const def = getGuardianDefinition(bestId);
  return def ? t(def.nameKey) : bestId;
}

export function EndingRitualModal() {
  const open = useGameStore((s) => s.endingRitualOpen);
  if (!open) {
    return null;
  }
  return <EndingRitualModalBody open={open} />;
}

function EndingRitualModalBody({ open }: { open: boolean }) {
  const game = useGameStore((s) => s.game);
  const closeEndingRitual = useGameStore((s) => s.closeEndingRitual);
  const completeTrueEnding = useGameStore((s) => s.completeTrueEnding);
  const setActiveTab = useGameStore((s) => s.setActiveTab);

  const [phase, setPhase] = useState<RitualPhase>('ascent');
  const [pulseCount, setPulseCount] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pulseCountRef = useRef(0);
  const phaseRef = useRef<RitualPhase>('ascent');
  const shockwavesRef = useRef<Array<{ r: number; color: string; alpha: number }>>([]);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    pulseCountRef.current = pulseCount;
  }, [pulseCount]);

  useEffect(() => {
    if (!open) {
      return;
    }
    const reduced = game.settings.reducedMotion;
    shockwavesRef.current = [];
    setPulseCount(0);
    if (reduced) {
      setPhase('pulses');
      return;
    }
    setPhase('ascent');
    const timer = window.setTimeout(() => setPhase('pulses'), 1900);
    return () => window.clearTimeout(timer);
  }, [open, game.settings.reducedMotion]);

  const finishToVictory = useCallback(() => {
    completeTrueEnding();
    setPhase('victory');
  }, [completeTrueEnding]);

  const fireNextPulse = useCallback(() => {
    if (phaseRef.current !== 'pulses') {
      return;
    }
    const next = pulseCountRef.current + 1;
    if (next > 5) {
      return;
    }
    const planet = PLANETS[next - 1]!;
    setPulseCount(next);
    shockwavesRef.current.push({ r: 16, color: planet.accentSecondary, alpha: 1 });
    soundEngine.playAwakeningPulse(
      next as 1 | 2 | 3 | 4 | 5,
      game.settings.sfxVolume,
      game.settings.muted,
    );

    if (next >= 5) {
      setPhase('bloom');
      soundEngine.playAwakeningFinale(game.settings.sfxVolume, game.settings.muted);
      completeTrueEnding();
      const delay = game.settings.reducedMotion ? 600 : 2500;
      window.setTimeout(() => setPhase('victory'), delay);
    }
  }, [completeTrueEnding, game.settings.muted, game.settings.reducedMotion, game.settings.sfxVolume]);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.code === 'Space' && phaseRef.current === 'pulses') {
        ev.preventDefault();
        fireNextPulse();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, fireNextPulse]);

  useEffect(() => {
    if (!open || phase === 'victory') {
      return undefined;
    }
    const canvas = canvasRef.current;
    if (!canvas) {
      return undefined;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return undefined;
    }

    let raf = 0;
    let time = 0;
    let lastMs = performance.now();
    let lastRenderMs = 0;
    let lastDpr = 1;
    const BATTERY_FRAME_MS = 1000 / 30;

    const getTargetDpr = (batterySaver: boolean) =>
      Math.min(window.devicePixelRatio || 1, batterySaver ? 1.25 : 2);

    const resize = (batterySaver = useGameStore.getState().game.settings.batterySaver) => {
      const dpr = getTargetDpr(batterySaver);
      lastDpr = dpr;
      canvas.width = Math.max(1, Math.round(canvas.clientWidth * dpr));
      canvas.height = Math.max(1, Math.round(canvas.clientHeight * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const onResize = () => resize();
    window.addEventListener('resize', onResize);

    const stars = Array.from({ length: 110 }, (_, i) => ({
      x: ((i * 73.13) % 100) / 100,
      y: ((i * 41.77) % 100) / 100,
      r: 0.8 + (i % 3) * 0.65,
      phase: i * 0.6,
    }));

    const render = (now: number) => {
      raf = requestAnimationFrame(render);
      const { batterySaver, reducedMotion } = useGameStore.getState().game.settings;
      if (batterySaver && lastRenderMs > 0 && now - lastRenderMs < BATTERY_FRAME_MS) {
        return;
      }
      const targetDpr = getTargetDpr(batterySaver);
      if (targetDpr !== lastDpr) {
        resize(batterySaver);
      }

      const dt = Math.min(0.05, (now - lastMs) / 1000);
      lastMs = now;
      lastRenderMs = now;
      time += dt * (reducedMotion ? 0.15 : 1);

      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      const cx = w * 0.5;
      const cy = h * 0.44;
      const curPhase = phaseRef.current;
      const curPulses = pulseCountRef.current;

      const bg = ctx.createRadialGradient(cx, cy, 10, cx, cy, Math.max(w, h) * 0.85);
      if (curPhase === 'bloom') {
        bg.addColorStop(0, '#273459');
        bg.addColorStop(0.5, '#121A30');
        bg.addColorStop(1, '#070B14');
      } else {
        bg.addColorStop(0, '#182442');
        bg.addColorStop(0.55, '#0D1426');
        bg.addColorStop(1, '#060912');
      }
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      for (const s of stars) {
        const sy =
          curPhase === 'ascent' && !reducedMotion
            ? ((s.y + time * 0.35) % 1) * h
            : s.y * h;
        const alpha = reducedMotion
          ? 0.55
          : 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(time * 2 + s.phase));
        ctx.fillStyle = `rgba(255,250,235,${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(s.x * w, sy, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      const trunkGrad = ctx.createLinearGradient(cx, h, cx, cy);
      trunkGrad.addColorStop(0, 'rgba(72, 148, 96, 0.82)');
      trunkGrad.addColorStop(0.45, 'rgba(92, 168, 212, 0.82)');
      trunkGrad.addColorStop(0.85, 'rgba(235, 188, 72, 0.92)');
      trunkGrad.addColorStop(1, 'rgba(255, 245, 205, 0.95)');
      ctx.save();
      ctx.strokeStyle = trunkGrad;
      ctx.lineWidth = curPhase === 'bloom' ? 14 : 7 + curPulses * 1.4;
      ctx.beginPath();
      ctx.moveTo(cx, h);
      ctx.lineTo(cx, cy);
      ctx.stroke();
      ctx.restore();

      if (curPhase === 'bloom') {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let arm = 0; arm < 5; arm += 1) {
          const planet = PLANETS[arm]!;
          ctx.strokeStyle = planet.accentSecondary;
          ctx.lineWidth = 2.8;
          ctx.globalAlpha = 0.62;
          ctx.beginPath();
          for (let step = 0; step <= 48; step += 1) {
            const frac = step / 48;
            const ang = arm * ((Math.PI * 2) / 5) + frac * Math.PI * 2.4 + time * 0.8;
            const rad = frac * Math.min(w, h) * 0.42;
            const px = cx + Math.cos(ang) * rad;
            const py = cy + Math.sin(ang) * rad * 0.72;
            if (step === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();
        }
        ctx.restore();
      }

      const orbitR = Math.min(w, h) * 0.24;
      PLANETS.forEach((p, idx) => {
        const ang =
          (idx * Math.PI * 2) / 5 - Math.PI / 2 + time * (curPhase === 'bloom' ? 0.85 : 0.22);
        const px = cx + Math.cos(ang) * orbitR;
        const py = cy + Math.sin(ang) * orbitR * 0.78;
        const lit = idx < curPulses || curPhase === 'bloom';
        if (lit) {
          ctx.save();
          ctx.strokeStyle = p.accentSecondary;
          ctx.lineWidth = 2.6;
          ctx.globalAlpha = 0.8;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(cx, cy);
          ctx.stroke();
          ctx.restore();
        }
        ctx.save();
        ctx.fillStyle = lit ? p.accent : 'rgba(148,163,184,0.28)';
        ctx.strokeStyle = lit ? '#FFF4CC' : 'rgba(255,255,255,0.25)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(px, py, lit ? 14 : 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.font = '700 10px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#FFFDF8';
        ctx.fillText(String(p.order), px, py + 0.5);
        ctx.restore();
      });

      const coreR =
        curPhase === 'bloom'
          ? 64 + (reducedMotion ? 0 : Math.sin(time * 8) * 8)
          : 28 + curPulses * 6;
      const coreGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, coreR * 1.9);
      coreGrad.addColorStop(0, '#FFFFFF');
      coreGrad.addColorStop(0.32, '#FCE79C');
      coreGrad.addColorStop(0.68, curPhase === 'bloom' ? '#D99B38' : '#7E8EC2');
      coreGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, coreR * 1.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      for (let i = shockwavesRef.current.length - 1; i >= 0; i -= 1) {
        const sw = shockwavesRef.current[i]!;
        sw.r += dt * 320;
        sw.alpha -= dt * 0.9;
        if (sw.alpha <= 0) {
          shockwavesRef.current.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.strokeStyle = sw.color;
        ctx.globalAlpha = sw.alpha;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(cx, cy, sw.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    };

    raf = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
    };
  }, [open, phase]);

  if (!open) {
    return null;
  }

  const notation = game.settings.notation;
  const completedDate = game.stats.completedAt
    ? new Date(game.stats.completedAt).toLocaleDateString('pt-BR')
    : new Date().toLocaleDateString('pt-BR');
  const nextPlanet = PLANETS[Math.min(4, pulseCount)]!;

  if (phase === 'victory') {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-[#0D1322]/85 p-4 pt-safe pb-safe overflow-y-auto"
        role="dialog"
        aria-modal="true"
        aria-label={t('ending.victoryTitle')}
      >
        <div className="w-full max-w-lg game-card-elevated rounded-2xl border-2 border-[#C5A25D] p-5 sm:p-6 space-y-4 my-auto">
          <div className="text-center space-y-1.5">
            <span className="inline-flex items-center gap-1 rounded-md border border-lumen/40 bg-lumen-soft px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-lumen">
              <SparkleIcon size={12} />
              <span>{t('ending.victoryBadge')}</span>
            </span>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-ink">
              {t('ending.victoryTitle')}
            </h2>
            <p className="text-xs text-ink-muted">{t('ending.victorySubtitle')}</p>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs tabular-nums">
            <div className="rounded-xl border border-line bg-parchment p-2.5">
              <div className="text-[10px] font-bold uppercase text-ink-soft">
                {t('ending.statPlayTime')}
              </div>
              <div className="font-extrabold text-ink mt-0.5">
                {formatPlayTime(game.stats.totalPlayTimeSec)}
              </div>
            </div>
            <div className="rounded-xl border border-line bg-parchment p-2.5">
              <div className="text-[10px] font-bold uppercase text-ink-soft">
                {t('ending.statCompletedAt')}
              </div>
              <div className="font-extrabold text-ink mt-0.5">{completedDate}</div>
            </div>
            <div className="rounded-xl border border-line bg-parchment p-2.5">
              <div className="text-[10px] font-bold uppercase text-ink-soft">
                {t('ending.statTotalLumen')}
              </div>
              <div className="font-extrabold text-lumen mt-0.5">
                {formatDecimal(game.stats.totalLumenAllTime, notation)} LM
              </div>
            </div>
            <div className="rounded-xl border border-line bg-parchment p-2.5">
              <div className="text-[10px] font-bold uppercase text-ink-soft">
                {t('ending.statPeakSap')}
              </div>
              <div className="font-extrabold text-sap mt-0.5">
                {formatDecimal(game.stats.peakSapRate, notation)}/s
              </div>
            </div>
            <div className="rounded-xl border border-line bg-parchment p-2.5">
              <div className="text-[10px] font-bold uppercase text-ink-soft">
                {t('ending.statPollinations')}
              </div>
              <div className="font-extrabold text-pollen mt-0.5">
                {game.stats.totalPollinations}
              </div>
            </div>
            <div className="rounded-xl border border-line bg-parchment p-2.5">
              <div className="text-[10px] font-bold uppercase text-ink-soft">
                {t('ending.statSeeds')}
              </div>
              <div className="font-extrabold text-cosmic mt-0.5">
                {game.stats.totalStellarSeeds}
              </div>
            </div>
            <div className="rounded-xl border border-line bg-parchment p-2.5">
              <div className="text-[10px] font-bold uppercase text-ink-soft">
                {t('ending.statFavGuardian')}
              </div>
              <div className="font-extrabold text-dew mt-0.5 truncate">
                {getFavoriteGuardianName(game.stats.guardianActivations)}
              </div>
            </div>
            <div className="rounded-xl border border-line bg-parchment p-2.5">
              <div className="text-[10px] font-bold uppercase text-ink-soft">
                {t('ending.statAchievements')}
              </div>
              <div className="font-extrabold text-lumen mt-0.5">
                {game.meta.achievements.length}/{ACHIEVEMENTS.length}
              </div>
            </div>
          </div>

          <p className="text-center text-[11px] text-ink-soft">{t('ending.credits')}</p>

          <div className="space-y-2">
            <button
              type="button"
              onClick={() => {
                setActiveTab('planets');
                closeEndingRitual();
              }}
              className="w-full min-h-[48px] rounded-xl game-btn-gold text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer"
            >
              <InfinityIcon size={16} />
              <span>{t('ending.enterEndless')}</span>
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  shockwavesRef.current = [];
                  setPulseCount(0);
                  setPhase('ascent');
                  window.setTimeout(
                    () => setPhase('pulses'),
                    game.settings.reducedMotion ? 50 : 1900,
                  );
                }}
                className="min-h-[40px] rounded-xl game-btn-secondary text-xs font-bold cursor-pointer"
              >
                {t('ending.replayRitual')}
              </button>
              <button
                type="button"
                onClick={closeEndingRitual}
                className="min-h-[40px] rounded-xl game-btn-secondary text-xs font-bold cursor-pointer"
              >
                {t('ending.close')}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-[#060912] overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label={t('ending.ritualTitle')}
    >
      <canvas
        ref={canvasRef}
        onClick={fireNextPulse}
        className="w-full h-full block cursor-pointer"
      />

      <div className="absolute top-0 left-0 right-0 pt-safe pl-safe pr-safe flex items-center justify-between gap-2 pointer-events-none">
        <div className="rounded-lg border border-[#C5A25D]/60 bg-[#101829]/85 px-3 py-1.5 text-xs font-bold text-[#FCE6A6] flex items-center gap-1.5">
          <SparkleIcon size={13} />
          <span>{t('ending.ritualTitle')}</span>
        </div>
        <button
          type="button"
          onClick={finishToVictory}
          className="pointer-events-auto min-h-[40px] rounded-lg border border-[#C5A25D]/50 bg-[#101829]/85 hover:bg-[#1B2740] px-3.5 text-[11px] font-bold text-[#EFE7D6] cursor-pointer shrink-0"
        >
          {t('ending.skipToVictory')}
        </button>
      </div>

      <div className="absolute bottom-0 left-0 right-0 pb-safe px-4 pb-8 flex flex-col items-center gap-3 text-center">
        {phase === 'ascent' && (
          <p className="max-w-md text-sm font-semibold text-[#FCEBC0] drop-shadow">
            {t('ending.ritualAscent')}
          </p>
        )}

        {phase === 'pulses' && (
          <>
            <p className="max-w-md text-sm font-semibold text-white drop-shadow">
              {t('ending.ritualPulsePrompt', {
                step: pulseCount + 1,
                planet: t(nextPlanet.nameKey as TranslationKey),
              })}
            </p>
            <button
              type="button"
              onClick={fireNextPulse}
              className="min-h-[50px] px-7 rounded-xl border-2 text-sm font-extrabold text-white shadow-xl cursor-pointer transition active:scale-95 flex items-center gap-2"
              style={{
                borderColor: nextPlanet.accentSecondary,
                backgroundColor: nextPlanet.accent,
              }}
            >
              <PlanetEmblem id={nextPlanet.id} size={18} />
              <span>{t('ending.ritualPulseBtn', { step: pulseCount + 1 })}</span>
            </button>
          </>
        )}

        {phase === 'bloom' && (
          <p className="max-w-md text-base font-extrabold text-[#FCE6A6] drop-shadow">
            {t('ending.ritualBloom')}
          </p>
        )}
      </div>
    </div>
  );
}

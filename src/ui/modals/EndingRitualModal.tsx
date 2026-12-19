import { useCallback, useEffect, useRef, useState } from 'react';
import { soundEngine } from '../../audio/SoundEngine';
import { formatDecimal } from '../../core';
import { ACHIEVEMENTS } from '../../data/achievements';
import { getGuardianDefinition } from '../../data/guardians';
import { PLANETS } from '../../data/planets';
import { t, type TranslationKey } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';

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
  return def ? `${def.icon} ${t(def.nameKey)}` : bestId;
}

export function EndingRitualModal() {
  const open = useGameStore((s) => s.endingRitualOpen);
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

  // Reset ritual state whenever opened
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
    shockwavesRef.current.push({ r: 16, color: planet.accent, alpha: 1 });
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

  // Spacebar triggers the next pulse interactively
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

  // Full-screen procedural Canvas animation (Ascent -> 5-Planet Pulses -> Galáxia-Árvore Bloom)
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
      r: 0.8 + (i % 3) * 0.7,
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

      // Deep cosmos gradient
      const bg = ctx.createRadialGradient(cx, cy, 10, cx, cy, Math.max(w, h) * 0.85);
      if (curPhase === 'bloom') {
        bg.addColorStop(0, '#3B1E6D');
        bg.addColorStop(0.45, '#190E36');
        bg.addColorStop(1, '#05030D');
      } else {
        bg.addColorStop(0, '#1B0E38');
        bg.addColorStop(0.55, '#0B071A');
        bg.addColorStop(1, '#030208');
      }
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Starfield (sweeping downward during ascent unless reducedMotion)
      for (const s of stars) {
        const sy =
          curPhase === 'ascent' && !reducedMotion
            ? ((s.y + time * 0.38) % 1) * h
            : s.y * h;
        const alpha = reducedMotion
          ? 0.55
          : 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(time * 2 + s.phase));
        ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(s.x * w, sy, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Luminous Trunk ascending from bottom to Stellar Core
      const trunkGrad = ctx.createLinearGradient(cx, h, cx, cy);
      trunkGrad.addColorStop(0, 'rgba(52, 211, 153, 0.8)');
      trunkGrad.addColorStop(0.35, 'rgba(56, 189, 248, 0.85)');
      trunkGrad.addColorStop(0.65, 'rgba(250, 204, 21, 0.88)');
      trunkGrad.addColorStop(1, 'rgba(244, 114, 182, 0.95)');
      ctx.save();
      ctx.strokeStyle = trunkGrad;
      ctx.lineWidth = curPhase === 'bloom' ? 16 : 8 + curPulses * 1.4;
      ctx.beginPath();
      ctx.moveTo(cx, h);
      ctx.lineTo(cx, cy);
      ctx.stroke();
      ctx.restore();

      // Galáxia-Árvore spiral arms during bloom
      if (curPhase === 'bloom') {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let arm = 0; arm < 5; arm += 1) {
          const planet = PLANETS[arm]!;
          ctx.strokeStyle = planet.accent;
          ctx.lineWidth = 3;
          ctx.globalAlpha = 0.65;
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

      // 5 orbiting planet sigils + beams once activated
      const orbitR = Math.min(w, h) * 0.24;
      PLANETS.forEach((p, idx) => {
        const ang = (idx * Math.PI * 2) / 5 - Math.PI / 2 + time * (curPhase === 'bloom' ? 0.9 : 0.22);
        const px = cx + Math.cos(ang) * orbitR;
        const py = cy + Math.sin(ang) * orbitR * 0.78;
        const lit = idx < curPulses || curPhase === 'bloom';
        if (lit) {
          ctx.save();
          ctx.strokeStyle = p.accent;
          ctx.lineWidth = 3;
          ctx.globalAlpha = 0.8;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(cx, cy);
          ctx.stroke();
          ctx.restore();
        }
        ctx.save();
        ctx.fillStyle = lit ? p.accent : 'rgba(148,163,184,0.28)';
        ctx.beginPath();
        ctx.arc(px, py, lit ? 14 : 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = lit ? '14px system-ui' : '11px system-ui';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(p.icon, px, py + 0.5);
        ctx.restore();
      });

      // Central Stellar Core glow
      const coreR =
        curPhase === 'bloom'
          ? 68 + (reducedMotion ? 0 : Math.sin(time * 8) * 10)
          : 30 + curPulses * 6;
      const coreGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, coreR * 1.9);
      coreGrad.addColorStop(0, '#FFFFFF');
      coreGrad.addColorStop(0.28, '#FEF08A');
      coreGrad.addColorStop(0.65, curPhase === 'bloom' ? '#F472B6' : '#C084FC');
      coreGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, coreR * 1.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Expanding pulse shockwaves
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
        ctx.lineWidth = 4;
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
        className="fixed inset-0 z-50 flex items-center justify-center bg-[radial-gradient(circle_at_top,rgba(192,132,252,0.28),rgba(5,3,13,0.96))] backdrop-blur-md p-4 pt-safe pb-safe overflow-y-auto"
        role="dialog"
        aria-modal="true"
        aria-label={t('ending.victoryTitle')}
      >
        <div className="w-full max-w-lg rounded-3xl border border-amber-300/60 bg-[#0e0920]/95 shadow-2xl p-5 sm:p-6 space-y-4 my-auto">
          <div className="text-center space-y-1.5">
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/50 bg-amber-400/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-200">
              ✨ {t('ending.victoryBadge')}
            </span>
            <h2 className="text-xl sm:text-2xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-pink-200 to-purple-200">
              {t('ending.victoryTitle')}
            </h2>
            <p className="text-xs text-slate-300">{t('ending.victorySubtitle')}</p>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs tabular-nums">
            <div className="rounded-xl border border-white/10 bg-white/5 p-2.5">
              <div className="text-[10px] text-slate-400">{t('ending.statPlayTime')}</div>
              <div className="font-bold text-white mt-0.5">{formatPlayTime(game.stats.totalPlayTimeSec)}</div>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/5 p-2.5">
              <div className="text-[10px] text-slate-400">{t('ending.statCompletedAt')}</div>
              <div className="font-bold text-white mt-0.5">{completedDate}</div>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/5 p-2.5">
              <div className="text-[10px] text-slate-400">{t('ending.statTotalLumen')}</div>
              <div className="font-bold text-lumen mt-0.5">{formatDecimal(game.stats.totalLumenAllTime, notation)} LM</div>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/5 p-2.5">
              <div className="text-[10px] text-slate-400">{t('ending.statPeakSap')}</div>
              <div className="font-bold text-sap mt-0.5">{formatDecimal(game.stats.peakSapRate, notation)}/s</div>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/5 p-2.5">
              <div className="text-[10px] text-slate-400">{t('ending.statPollinations')}</div>
              <div className="font-bold text-pollen mt-0.5">{game.stats.totalPollinations}</div>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/5 p-2.5">
              <div className="text-[10px] text-slate-400">{t('ending.statSeeds')}</div>
              <div className="font-bold text-cosmic mt-0.5">{game.stats.totalStellarSeeds}</div>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/5 p-2.5">
              <div className="text-[10px] text-slate-400">{t('ending.statFavGuardian')}</div>
              <div className="font-bold text-cyan-200 mt-0.5 truncate">{getFavoriteGuardianName(game.stats.guardianActivations)}</div>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/5 p-2.5">
              <div className="text-[10px] text-slate-400">{t('ending.statAchievements')}</div>
              <div className="font-bold text-amber-200 mt-0.5">
                {game.meta.achievements.length}/{ACHIEVEMENTS.length}
              </div>
            </div>
          </div>

          <p className="text-center text-[11px] text-slate-400">{t('ending.credits')}</p>

          <div className="space-y-2">
            <button
              type="button"
              onClick={() => {
                setActiveTab('planets');
                closeEndingRitual();
              }}
              className="w-full min-h-[50px] rounded-xl border border-amber-200 bg-gradient-to-r from-purple-500/45 via-pink-500/45 to-amber-500/45 hover:brightness-110 text-sm font-extrabold text-white cursor-pointer"
            >
              ♾️ {t('ending.enterEndless')}
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  shockwavesRef.current = [];
                  setPulseCount(0);
                  setPhase('ascent');
                  window.setTimeout(() => setPhase('pulses'), game.settings.reducedMotion ? 50 : 1900);
                }}
                className="min-h-[42px] rounded-xl border border-white/15 bg-white/8 hover:bg-white/14 text-xs font-semibold text-slate-200 cursor-pointer"
              >
                {t('ending.replayRitual')}
              </button>
              <button
                type="button"
                onClick={closeEndingRitual}
                className="min-h-[42px] rounded-xl border border-white/15 bg-white/5 hover:bg-white/12 text-xs font-semibold text-slate-200 cursor-pointer"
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
      className="fixed inset-0 z-50 bg-[#04020a] overflow-hidden"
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
        <div className="rounded-full border border-white/15 bg-black/45 px-3 py-1 text-xs font-bold text-amber-200">
          ✨ {t('ending.ritualTitle')}
        </div>
        <button
          type="button"
          onClick={finishToVictory}
          className="pointer-events-auto min-h-[44px] rounded-full border border-white/20 bg-black/55 hover:bg-black/75 px-3.5 text-[11px] font-semibold text-slate-200 cursor-pointer shrink-0"
        >
          {t('ending.skipToVictory')}
        </button>
      </div>

      <div className="absolute bottom-0 left-0 right-0 pb-safe px-4 pb-8 flex flex-col items-center gap-3 text-center">
        {phase === 'ascent' && (
          <p className="max-w-md text-sm font-semibold text-amber-100 drop-shadow">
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
              className="min-h-[54px] px-7 rounded-2xl border-2 text-sm font-extrabold text-white shadow-2xl cursor-pointer transition active:scale-95"
              style={{
                borderColor: nextPlanet.accent,
                backgroundColor: `${nextPlanet.accent}44`,
                boxShadow: `0 0 32px ${nextPlanet.accent}55`,
              }}
            >
              {nextPlanet.icon} {t('ending.ritualPulseBtn', { step: pulseCount + 1 })}
            </button>
          </>
        )}

        {phase === 'bloom' && (
          <p className="max-w-md text-base font-extrabold text-amber-200 drop-shadow animate-pulse">
            {t('ending.ritualBloom')}
          </p>
        )}
      </div>
    </div>
  );
}

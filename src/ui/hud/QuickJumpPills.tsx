import { t } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';

export function QuickJumpPills() {
  const cameraZone = useGameStore((s) => s.cameraZone);
  const bottleneck = useGameStore((s) => s.flow.bottleneck);
  const isHarmonic = useGameStore((s) => s.flow.isHarmonicResonance);
  const requestCameraJump = useGameStore((s) => s.requestCameraJump);

  const bottleneckClass = isHarmonic
    ? 'border-lumen/60 bg-lumen/20 text-lumen'
    : bottleneck === 'trunk'
      ? 'border-alert/70 bg-alert/20 text-amber-200 animate-pulse'
      : bottleneck === 'canopy'
        ? 'border-dew/70 bg-dew/20 text-sky-200 animate-pulse'
        : 'border-sap/70 bg-sap/20 text-emerald-200 animate-pulse';

  const basePill =
    'min-h-[40px] rounded-full border px-3 py-1.5 text-xs font-semibold backdrop-blur-md shadow-lg flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap';

  return (
    <div className="flex flex-col items-end gap-2 select-none">
      <button
        type="button"
        onClick={() => requestCameraJump('canopy')}
        className={`${basePill} ${
          cameraZone === 'canopy'
            ? 'border-lumen/55 bg-slate-900/85 text-lumen'
            : 'border-white/15 bg-slate-950/68 text-slate-200 hover:bg-slate-900/85'
        }`}
      >
        <span aria-hidden="true">✨</span>
        <span>{t('jump.canopy')}</span>
      </button>

      <button
        type="button"
        onClick={() => requestCameraJump('trunk')}
        className={`${basePill} ${
          cameraZone === 'trunk'
            ? 'border-sap/55 bg-slate-900/85 text-sap'
            : 'border-white/15 bg-slate-950/68 text-slate-200 hover:bg-slate-900/85'
        }`}
      >
        <span aria-hidden="true">🌳</span>
        <span>{t('jump.trunk')}</span>
      </button>

      <button
        type="button"
        onClick={() => requestCameraJump('roots')}
        className={`${basePill} ${
          cameraZone === 'roots'
            ? 'border-dew/55 bg-slate-900/85 text-dew'
            : 'border-white/15 bg-slate-950/68 text-slate-200 hover:bg-slate-900/85'
        }`}
      >
        <span aria-hidden="true">🌱</span>
        <span>{t('jump.roots')}</span>
      </button>

      <button
        type="button"
        onClick={() => requestCameraJump('bottleneck')}
        className={`${basePill} ${bottleneckClass}`}
      >
        <span aria-hidden="true">⚡</span>
        <span>{t('jump.bottleneck')}</span>
      </button>

      <div className="hidden min-[900px]:flex items-center gap-1.5 mt-1 rounded-full border border-white/10 bg-slate-950/55 px-2.5 py-1 text-[10px] text-slate-400">
        <span>W/S</span>
        <span>·</span>
        <span>Espaço</span>
        <span>·</span>
        <span>B</span>
        <span>·</span>
        <span>{t('hud.shiftMaxHint')}</span>
      </div>
    </div>
  );
}

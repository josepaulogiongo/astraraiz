import { t } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import { BottleneckIcon, CanopyIcon, RootIcon, TrunkIcon } from '../icons/GameIcons';

export function QuickJumpPills() {
  const cameraZone = useGameStore((s) => s.cameraZone);
  const bottleneck = useGameStore((s) => s.flow.bottleneck);
  const isHarmonic = useGameStore((s) => s.flow.isHarmonicResonance);
  const requestCameraJump = useGameStore((s) => s.requestCameraJump);

  const bottleneckClass = isHarmonic
    ? 'bg-lumen-soft text-lumen border-lumen/45 hover:bg-[#F7E7C0]'
    : bottleneck === 'trunk'
      ? 'bg-alert-soft text-alert border-alert/45 hover:bg-[#FBE2C6]'
      : bottleneck === 'canopy'
        ? 'bg-dew-soft text-dew border-dew/45 hover:bg-[#D4E9F6]'
        : 'bg-sap text-white border-[#1E523A] hover:bg-sap-bright';

  const baseBtn =
    'min-h-[32px] min-[900px]:min-h-[36px] rounded-lg px-2 min-[900px]:px-2.5 py-1 text-[11px] font-bold flex items-center gap-1 min-[900px]:gap-1.5 border transition cursor-pointer whitespace-nowrap';

  return (
    <div className="flex flex-col items-end gap-1.5 select-none">
      <div className="game-card-elevated rounded-xl p-1 min-[900px]:p-1.5 flex flex-row min-[900px]:flex-col items-center min-[900px]:items-stretch gap-1">
        <button
          type="button"
          onClick={() => requestCameraJump('canopy')}
          className={`${baseBtn} ${
            cameraZone === 'canopy'
              ? 'border-lumen/50 bg-lumen-soft text-lumen'
              : 'border-transparent bg-transparent text-ink-muted hover:bg-well hover:text-ink'
          }`}
          title="Ir para a Copa"
        >
          <CanopyIcon size={13} className="shrink-0" />
          <span>{t('jump.canopy')}</span>
        </button>

        <button
          type="button"
          onClick={() => requestCameraJump('trunk')}
          className={`${baseBtn} ${
            cameraZone === 'trunk'
              ? 'border-sap/45 bg-sap-soft text-sap'
              : 'border-transparent bg-transparent text-ink-muted hover:bg-well hover:text-ink'
          }`}
          title="Ir para o Tronco (Superfície)"
        >
          <TrunkIcon size={13} className="shrink-0" />
          <span>{t('jump.trunk')}</span>
        </button>

        <button
          type="button"
          onClick={() => requestCameraJump('roots')}
          className={`${baseBtn} ${
            cameraZone === 'roots'
              ? 'border-dew/45 bg-dew-soft text-dew'
              : 'border-transparent bg-transparent text-ink-muted hover:bg-well hover:text-ink'
          }`}
          title="Ir para a Raiz mais profunda"
        >
          <RootIcon size={13} className="shrink-0" />
          <span>{t('jump.roots')}</span>
        </button>

        <div className="w-px h-5 min-[900px]:w-auto min-[900px]:h-px bg-line mx-0.5 min-[900px]:mx-0 min-[900px]:my-0.5" />

        <button
          type="button"
          onClick={() => requestCameraJump('bottleneck')}
          className={`${baseBtn} ${bottleneckClass}`}
          title="Saltar para o gargalo atual (Tecla B)"
        >
          <BottleneckIcon size={13} className="shrink-0" />
          <span>{t('jump.bottleneck')}</span>
        </button>
      </div>

      <div className="hidden min-[900px]:flex items-center gap-1.5 rounded-lg border border-[#3B2E24]/40 bg-[#231C16]/85 px-2.5 py-1 text-[10px] font-medium text-[#EFE6D6]">
        <span>W/S Mover</span>
        <span className="opacity-45">·</span>
        <span>Espaço Pulsar</span>
        <span className="opacity-45">·</span>
        <span>B Gargalo</span>
        <span className="opacity-45">·</span>
        <span>{t('hud.shiftMaxHint')}</span>
      </div>
    </div>
  );
}

import { t } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import { CanopyIcon, RootIcon, TrunkIcon } from '../icons/GameIcons';

export function QuickJumpPills() {
  const cameraZone = useGameStore((s) => s.cameraZone);
  const requestCameraJump = useGameStore((s) => s.requestCameraJump);

  const baseBtn =
    'min-h-[34px] rounded-lg px-2 sm:px-2.5 py-1 text-[11px] font-bold flex items-center gap-1.5 border transition cursor-pointer whitespace-nowrap';

  return (
    <div className="select-none">
      <div className="rounded-xl border border-[#CFC2AD]/90 bg-[#FCF9F2]/96 shadow-[0_4px_16px_rgba(18,14,10,0.18)] p-1 flex flex-col items-stretch gap-0.5">
        <button
          type="button"
          onClick={() => requestCameraJump('canopy')}
          className={`${baseBtn} ${
            cameraZone === 'canopy'
              ? 'border-lumen/50 bg-lumen-soft text-lumen'
              : 'border-transparent bg-transparent text-ink-muted hover:bg-well hover:text-ink'
          }`}
          title="Ver a Copa da Árvore"
        >
          <CanopyIcon size={13} className="shrink-0" />
          <span className="hidden sm:inline">{t('jump.canopy')}</span>
        </button>

        <button
          type="button"
          onClick={() => requestCameraJump('trunk')}
          className={`${baseBtn} ${
            cameraZone === 'trunk'
              ? 'border-sap/45 bg-sap-soft text-sap'
              : 'border-transparent bg-transparent text-ink-muted hover:bg-well hover:text-ink'
          }`}
          title="Ver o Tronco e o Solo"
        >
          <TrunkIcon size={13} className="shrink-0" />
          <span className="hidden sm:inline">{t('jump.trunk')}</span>
        </button>

        <button
          type="button"
          onClick={() => requestCameraJump('roots')}
          className={`${baseBtn} ${
            cameraZone === 'roots'
              ? 'border-dew/45 bg-dew-soft text-dew'
              : 'border-transparent bg-transparent text-ink-muted hover:bg-well hover:text-ink'
          }`}
          title="Ver as Raízes subterrâneas"
        >
          <RootIcon size={13} className="shrink-0" />
          <span className="hidden sm:inline">{t('jump.roots')}</span>
        </button>
      </div>
    </div>
  );
}

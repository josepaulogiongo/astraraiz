import type { BuyMode } from '../../core';
import { t } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';

const MODES: readonly BuyMode[] = ['x1', 'x10', 'x100', 'nextMilestone', 'max'];

export function BuyModeToggle() {
  const buyMode = useGameStore((s) => s.buyMode);
  const shiftHeld = useGameStore((s) => s.shiftHeld);
  const setBuyMode = useGameStore((s) => s.setBuyMode);
  const effectiveMode: BuyMode = shiftHeld ? 'max' : buyMode;

  return (
    <div
      className="grid grid-cols-5 gap-1 p-1 rounded-xl bg-slate-950/70 border border-white/10"
      role="group"
      aria-label="Modo de compra"
    >
      {MODES.map((mode) => {
        const active = effectiveMode === mode;
        const shiftHighlight = shiftHeld && mode === 'max';
        return (
          <button
            key={mode}
            type="button"
            onClick={() => setBuyMode(mode)}
            className={`min-h-[38px] rounded-lg px-1.5 text-xs font-semibold tabular-nums transition cursor-pointer ${
              shiftHighlight
                ? 'bg-lumen text-slate-950 shadow-[0_0_12px_rgba(250,204,21,0.45)]'
                : active
                  ? 'bg-sap/25 text-sap border border-sap/45'
                  : 'text-slate-300 hover:text-white hover:bg-white/5 border border-transparent'
            }`}
          >
            {t(`buyModes.${mode}`)}
          </button>
        );
      })}
    </div>
  );
}

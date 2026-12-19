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
      className="grid grid-cols-5 gap-1 p-1 rounded-xl bg-well border border-line"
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
            className={`min-h-[34px] rounded-lg px-1.5 text-xs font-bold tabular-nums transition cursor-pointer ${
              shiftHighlight
                ? 'bg-lumen text-white shadow-xs'
                : active
                  ? 'bg-card text-sap border border-line shadow-xs'
                  : 'text-ink-muted hover:text-ink border border-transparent'
            }`}
          >
            {t(`buyModes.${mode}`)}
          </button>
        );
      })}
    </div>
  );
}

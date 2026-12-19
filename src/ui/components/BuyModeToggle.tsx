import type { BuyMode } from '../../core';
import { useGameStore } from '../../store/useGameStore';

const MODES: ReadonlyArray<{ id: BuyMode; label: string; title: string }> = [
  { id: 'x1', label: '1×', title: 'Comprar 1 nível por vez' },
  { id: 'x10', label: '10×', title: 'Comprar 10 níveis por vez' },
  { id: 'x100', label: '100×', title: 'Comprar 100 níveis por vez' },
  { id: 'nextMilestone', label: 'Meta', title: 'Comprar até o próximo nível de bônus' },
  { id: 'max', label: 'Máx', title: 'Comprar o máximo que sua Luz permitir' },
];

export function BuyModeToggle() {
  const buyMode = useGameStore((s) => s.buyMode);
  const shiftHeld = useGameStore((s) => s.shiftHeld);
  const setBuyMode = useGameStore((s) => s.setBuyMode);
  const effectiveMode: BuyMode = shiftHeld ? 'max' : buyMode;

  return (
    <div className="flex items-center gap-2">
      <span className="text-[10.5px] font-bold uppercase tracking-wider text-ink-soft shrink-0">
        Comprar:
      </span>
      <div
        className="flex-1 grid grid-cols-5 gap-1 p-1 rounded-xl bg-well border border-line"
        role="group"
        aria-label="Quantidade de compra"
      >
        {MODES.map((mode) => {
          const active = effectiveMode === mode.id;
          const shiftHighlight = shiftHeld && mode.id === 'max';
          return (
            <button
              key={mode.id}
              type="button"
              title={mode.title}
              onClick={() => setBuyMode(mode.id)}
              className={`min-h-[32px] rounded-lg px-1 text-xs font-bold tabular-nums transition cursor-pointer ${
                shiftHighlight
                  ? 'bg-lumen text-white shadow-xs'
                  : active
                    ? 'bg-card text-sap border border-line shadow-xs'
                    : 'text-ink-muted hover:text-ink border border-transparent'
              }`}
            >
              {mode.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

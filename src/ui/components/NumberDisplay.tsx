import { formatDecimal, type DecimalSource, type NotationMode } from '../../core';
import { useGameStore } from '../../store/useGameStore';

interface NumberDisplayProps {
  value: DecimalSource;
  prefix?: string;
  suffix?: string;
  className?: string;
  notation?: NotationMode;
  decimals?: number;
}

export function NumberDisplay({
  value,
  prefix = '',
  suffix = '',
  className = '',
  notation,
  decimals = 2,
}: NumberDisplayProps) {
  const storeNotation = useGameStore((s) => s.game.settings.notation);
  const formatted = formatDecimal(value, notation ?? storeNotation, decimals);

  return (
    <span className={`tabular-nums ${className}`}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
}

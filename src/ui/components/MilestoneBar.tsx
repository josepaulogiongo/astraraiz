import { getMilestoneMultiplier, getMilestoneProgress } from '../../core';

interface MilestoneBarProps {
  level: number;
  accentClass?: string;
}

export function MilestoneBar({
  level,
  accentClass = 'bg-sap',
}: MilestoneBarProps) {
  const { next, ratio } = getMilestoneProgress(level);
  const currentMult = getMilestoneMultiplier(level);
  const nextMult = getMilestoneMultiplier(next);
  const stepFactor = nextMult.div(currentMult).toNumber();
  const pct = Math.round(ratio * 100);

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px] text-ink-muted tabular-nums">
        <span className="font-medium">Bônus no Nv {next}</span>
        <span className="text-lumen font-extrabold">{Math.round(stepFactor)}× mais forte</span>
      </div>
      <div className="h-2 w-full rounded-full bg-well border border-line/60 overflow-hidden">
        <div
          className={`h-full rounded-full transition-[width] duration-150 ${accentClass}`}
          style={{ width: `${Math.max(4, pct)}%` }}
        />
      </div>
    </div>
  );
}

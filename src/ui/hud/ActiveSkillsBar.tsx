import {
  getAssignedGuardianEntries,
  getGuardianCooldownRemainingSec,
  getSymphonyStatus,
  hasSymphonyButtonMutation,
} from '../../core';
import { getGuardianDefinition, type GuardianId } from '../../data/guardians';
import { t } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';

export function ActiveSkillsBar() {
  const game = useGameStore((s) => s.game);
  const activateGuardian = useGameStore((s) => s.activateGuardian);
  const triggerSymphony = useGameStore((s) => s.triggerSymphony);
  const jumpToActiveEvent = useGameStore((s) => s.jumpToActiveEvent);

  const nowMs = game.lastTickAt || Date.now();
  const activeEvent = game.run.activeEvent;
  const assigned = getAssignedGuardianEntries(game);
  const symphony = getSymphonyStatus(game, nowMs);

  const readyDistinctSectors = new Set(
    assigned
      .filter((e) => getGuardianCooldownRemainingSec(game, e.guardianId, nowMs) <= 0)
      .map((e) => e.sector),
  );
  const canTriggerSymphony =
    hasSymphonyButtonMutation(game) && readyDistinctSectors.size >= 2;

  if (!activeEvent && assigned.length === 0 && symphony.tier === 0) {
    return null;
  }

  return (
    <div className="flex flex-col items-start gap-2 select-none pointer-events-none">
      {/* Active Rare Event alert pill */}
      {activeEvent && (
        <button
          type="button"
          onClick={jumpToActiveEvent}
          className="pointer-events-auto min-h-[38px] rounded-full border border-amber-300/75 bg-amber-500/25 hover:bg-amber-500/35 backdrop-blur-md shadow-lg px-3 py-1 text-xs font-bold text-amber-100 flex items-center gap-1.5 animate-pulse cursor-pointer"
        >
          <span aria-hidden="true">
            {activeEvent.kind === 'bioluminescent_spore'
              ? '🍄'
              : activeEvent.kind === 'dew_comet'
                ? '☄️'
                : '🔮'}
          </span>
          <span>
            {t('events.alert', {
              name: t(`events.${activeEvent.kind}.name`),
            })}
          </span>
        </button>
      )}

      {/* Active Symphony Badge */}
      {symphony.tier >= 2 && (
        <div className="pointer-events-none rounded-full border border-amber-300/70 bg-purple-950/85 backdrop-blur-md px-3 py-1 text-[11px] font-bold text-amber-100 tabular-nums shadow-lg">
          🎵 {symphony.tier === 3 ? '+150%' : '+50%'} ·{' '}
          {Math.max(1, Math.ceil((symphony.endsAt - nowMs) / 1000))}s
        </div>
      )}

      {/* Quick-cast Guardian pills */}
      {assigned.length > 0 && (
        <div className="pointer-events-auto flex items-center gap-1.5 flex-wrap max-w-[260px]">
          {canTriggerSymphony && (
            <button
              type="button"
              onClick={triggerSymphony}
              title={t('guardians.triggerSymphony')}
              className="min-h-[38px] px-2.5 rounded-full border border-amber-300/70 bg-amber-300/20 hover:bg-amber-300/35 text-[11px] font-bold text-amber-100 backdrop-blur-md shadow-lg cursor-pointer"
            >
              🎵 Sinfonia
            </button>
          )}
          {assigned.slice(0, 4).map((entry) => {
            const def = getGuardianDefinition(entry.guardianId);
            if (!def) return null;
            const cd = getGuardianCooldownRemainingSec(game, entry.guardianId, nowMs);
            const ready = cd <= 0;
            return (
              <button
                key={entry.guardianId}
                type="button"
                disabled={!ready}
                onClick={() => activateGuardian(entry.guardianId as GuardianId)}
                title={`${t(def.nameKey)} — ${t(def.activeNameKey)}`}
                className={`min-w-[40px] min-h-[40px] rounded-full border backdrop-blur-md shadow-lg flex items-center justify-center relative transition ${
                  ready
                    ? 'border-white/40 bg-slate-900/85 hover:scale-105 cursor-pointer'
                    : 'border-white/10 bg-slate-950/65 opacity-60 cursor-not-allowed'
                }`}
              >
                <span className="text-base leading-none" aria-hidden="true">
                  {def.icon}
                </span>
                {!ready && (
                  <span className="absolute -bottom-1 rounded-full bg-slate-950 px-1 text-[9px] font-bold text-slate-300 tabular-nums border border-white/15">
                    {Math.ceil(cd)}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

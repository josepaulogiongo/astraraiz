import {
  getAssignedGuardianEntries,
  getGuardianCooldownRemainingSec,
  getSymphonyStatus,
  hasSymphonyButtonMutation,
} from '../../core';
import { getGuardianDefinition, type GuardianId } from '../../data/guardians';
import { t } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import { EventEmblem, GuardianEmblem, SymphonyIcon } from '../icons/GameIcons';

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
      {/* Active Rare Event alert plaque */}
      {activeEvent && (
        <button
          type="button"
          onClick={jumpToActiveEvent}
          className="pointer-events-auto min-h-[38px] rounded-xl game-btn-gold px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <EventEmblem kind={activeEvent.kind} size={15} />
          <span>
            {t('events.alert', {
              name: t(`events.${activeEvent.kind}.name`),
            })}
          </span>
        </button>
      )}

      {/* Active Symphony Badge */}
      {symphony.tier >= 2 && (
        <div className="pointer-events-none rounded-xl border border-lumen bg-card shadow-md px-3 py-1 text-[11px] font-bold text-lumen tabular-nums flex items-center gap-1.5">
          <SymphonyIcon size={14} />
          <span>
            Sinfonia {symphony.tier === 3 ? '+150%' : '+50%'} ·{' '}
            {Math.max(1, Math.ceil((symphony.endsAt - nowMs) / 1000))}s
          </span>
        </div>
      )}

      {/* Quick-cast Guardian buttons */}
      {assigned.length > 0 && (
        <div className="pointer-events-auto game-card-elevated rounded-xl p-1.5 flex items-center gap-1.5 flex-wrap max-w-[260px]">
          {canTriggerSymphony && (
            <button
              type="button"
              onClick={triggerSymphony}
              title={t('guardians.triggerSymphony')}
              className="min-h-[36px] px-2.5 rounded-lg game-btn-gold text-[11px] font-bold flex items-center gap-1 cursor-pointer"
            >
              <SymphonyIcon size={13} />
              <span>Sinfonia</span>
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
                className={`min-w-[38px] min-h-[38px] rounded-lg border flex items-center justify-center relative transition ${
                  ready
                    ? 'bg-parchment hover:bg-well cursor-pointer'
                    : 'bg-well/70 opacity-60 cursor-not-allowed border-line'
                }`}
                style={{
                  borderColor: ready ? def.accent : undefined,
                  color: ready ? def.accent : '#857968',
                }}
              >
                <GuardianEmblem id={def.id} size={18} />
                {!ready && (
                  <span className="absolute -bottom-1.5 rounded bg-ink px-1 text-[9px] font-bold text-card tabular-nums">
                    {Math.ceil(cd)}s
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

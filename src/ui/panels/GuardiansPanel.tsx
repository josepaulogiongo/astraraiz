import {
  formatDecimal,
  getAssignedGuardianEntry,
  getGuardianBuffRemainingSec,
  getGuardianCooldownRemainingSec,
  getGuardianUpgradeCost,
  getMaxCanopySlots,
  getMaxTrunkSlots,
  getSymphonyStatus,
  hasSymphonyButtonMutation,
  isBiomeUnlockedForSlot,
  type Sector,
} from '../../core';
import { GUARDIANS, type GuardianDefinition } from '../../data/guardians';
import { t } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';

function formatSec(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return rem > 0 ? `${m}m${String(rem).padStart(2, '0')}s` : `${m}m`;
}

function GuardianCard({ def }: { def: GuardianDefinition }) {
  const game = useGameStore((s) => s.game);
  const unlockGuardian = useGameStore((s) => s.unlockGuardian);
  const upgradeGuardian = useGameStore((s) => s.upgradeGuardian);
  const assignGuardian = useGameStore((s) => s.assignGuardian);
  const unassignGuardian = useGameStore((s) => s.unassignGuardian);
  const activateGuardian = useGameStore((s) => s.activateGuardian);

  const nowMs = game.lastTickAt || Date.now();
  const notation = game.settings.notation;
  const gState = game.meta.guardians[def.id];
  const unlocked = Boolean(gState?.unlocked);
  const planetsMet =
    !def.requiresCompletedPlanets ||
    game.meta.completedPlanets.length >= def.requiresCompletedPlanets;
  const canAffordUnlock = planetsMet && game.run.lumen.gte(def.unlockCostLumen);
  const assignment = getAssignedGuardianEntry(game, def.id);
  const cdSec = getGuardianCooldownRemainingSec(game, def.id, nowMs);
  const activeSec = getGuardianBuffRemainingSec(game, def.id, nowMs);

  const sectorOptions: Array<{ label: string; sector: Sector; slotKey: number }> = [];
  if (def.sector === 'roots' || def.sector === 'flexible' || def.sector === 'global') {
    for (let b = 1; b <= 6; b += 1) {
      if (isBiomeUnlockedForSlot(game, b)) {
        sectorOptions.push({
          label: t('guardians.slotRoots', { id: b }),
          sector: 'roots',
          slotKey: b,
        });
      }
    }
  }
  if (def.sector === 'trunk' || def.sector === 'flexible' || def.sector === 'global') {
    const count = getMaxTrunkSlots(game);
    for (let i = 0; i < count; i += 1) {
      sectorOptions.push({
        label: t('guardians.slotTrunk', { index: i + 1 }),
        sector: 'trunk',
        slotKey: i,
      });
    }
  }
  if (def.sector === 'canopy' || def.sector === 'flexible' || def.sector === 'global') {
    const count = getMaxCanopySlots(game);
    for (let i = 0; i < count; i += 1) {
      sectorOptions.push({
        label: t('guardians.slotCanopy', { index: i + 1 }),
        sector: 'canopy',
        slotKey: i,
      });
    }
  }

  const sectorLabel =
    def.sector === 'flexible'
      ? t('guardians.sectorFlexible')
      : def.sector === 'global'
        ? t('guardians.sectorGlobal')
        : t(`sectors.${def.sector}`);

  if (!unlocked) {
    return (
      <div className="rounded-2xl border border-dashed border-white/15 bg-slate-950/50 p-3 space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-2.5 min-w-0">
            <span className="text-xl leading-none mt-0.5" aria-hidden="true">
              {def.icon}
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-xs font-bold text-slate-100">{t(def.nameKey)}</span>
                <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold text-slate-300">
                  {sectorLabel}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">{t(def.passiveKey)}</p>
              <p className="text-[10px] text-slate-500 mt-0.5">
                {t(def.activeNameKey)}: {t(def.activeDescKey)}
              </p>
            </div>
          </div>
        </div>

        {!planetsMet && def.requiresCompletedPlanets ? (
          <div className="rounded-xl border border-fuchsia-400/25 bg-fuchsia-950/30 px-3 py-2 text-[11px] text-fuchsia-200">
            🔒 {t('guardians.requiresPlanets', { count: def.requiresCompletedPlanets })}
          </div>
        ) : (
          <button
            type="button"
            onClick={() => unlockGuardian(def.id)}
            disabled={!canAffordUnlock}
            className={`w-full min-h-[46px] rounded-xl px-3.5 border flex items-center justify-between text-xs font-bold tabular-nums transition ${
              canAffordUnlock
                ? 'border-emerald-400/55 bg-emerald-500/20 hover:bg-emerald-500/30 text-white cursor-pointer'
                : 'border-white/10 bg-white/5 text-slate-500 cursor-not-allowed'
            }`}
          >
            <span>{t('actions.unlock')}</span>
            <span className={canAffordUnlock ? 'text-lumen' : 'text-slate-500'}>
              {formatDecimal(def.unlockCostLumen, notation)} LM
            </span>
          </button>
        )}
      </div>
    );
  }

  const upgradeCost = getGuardianUpgradeCost(def.id, gState!.level);
  const canAffordUpgrade = game.run.lumen.gte(upgradeCost);
  const currentSlotLabel = assignment
    ? assignment.sector === 'roots'
      ? t('guardians.slotRoots', { id: assignment.slotKey })
      : assignment.sector === 'trunk'
        ? t('guardians.slotTrunk', { index: assignment.slotKey + 1 })
        : t('guardians.slotCanopy', { index: assignment.slotKey + 1 })
    : null;

  return (
    <div
      className="rounded-2xl border p-3 space-y-2.5 bg-white/[0.04]"
      style={{ borderColor: activeSec > 0 ? def.accent : 'rgba(255,255,255,0.12)' }}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2.5 min-w-0">
          <span className="text-xl leading-none mt-0.5" aria-hidden="true">
            {def.icon}
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-xs font-bold text-white">{t(def.nameKey)}</span>
              <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold text-slate-200 tabular-nums">
                {t('actions.level', { level: gState!.level })}
              </span>
              <span
                className="rounded px-1.5 py-0.5 text-[10px] font-semibold"
                style={{ backgroundColor: `${def.accent}22`, color: def.accent }}
              >
                {sectorLabel}
              </span>
            </div>
            <p className="text-[11px] text-slate-300 mt-0.5">{t(def.passiveKey)}</p>
            <p className="text-[10px] text-amber-200/85 mt-0.5">
              ⚡ {t(def.activeNameKey)}: {t(def.activeDescKey)}
            </p>
            <p className="text-[10px] text-slate-400 italic mt-0.5">{t(def.synergyKey)}</p>
          </div>
        </div>
      </div>

      {/* Slot Assignment Row */}
      <div className="flex flex-wrap items-center gap-1.5">
        {currentSlotLabel && (
          <span className="rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-2 py-1 text-[10px] font-semibold text-emerald-200">
            {t('guardians.assignedTo', { slot: currentSlotLabel })}
          </span>
        )}
        {sectorOptions.map((opt) => {
          const isHere =
            assignment?.sector === opt.sector && assignment?.slotKey === opt.slotKey;
          if (isHere) return null;
          return (
            <button
              key={`${opt.sector}_${opt.slotKey}`}
              type="button"
              onClick={() => assignGuardian(def.id, opt.sector, opt.slotKey)}
              className="rounded-lg border border-white/15 bg-white/5 hover:bg-white/12 px-2 py-1 text-[10px] font-semibold text-slate-200 cursor-pointer"
            >
              {t('guardians.assign')}: {opt.label}
            </button>
          );
        })}
        {currentSlotLabel && (
          <button
            type="button"
            onClick={() => unassignGuardian(def.id)}
            className="rounded-lg border border-white/10 bg-white/5 hover:bg-red-500/20 px-2 py-1 text-[10px] font-semibold text-slate-400 hover:text-red-200 cursor-pointer"
          >
            {t('guardians.unassign')}
          </button>
        )}
      </div>

      {/* Action Buttons */}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => activateGuardian(def.id)}
          disabled={!assignment || cdSec > 0}
          className={`flex-1 min-h-[44px] rounded-xl px-3 border text-xs font-bold tabular-nums transition ${
            activeSec > 0
              ? 'border-lumen/65 bg-lumen/20 text-lumen cursor-default'
              : assignment && cdSec <= 0
                ? 'border-purple-400/60 bg-purple-500/25 hover:bg-purple-500/35 text-white cursor-pointer'
                : 'border-white/10 bg-white/5 text-slate-500 cursor-not-allowed'
          }`}
        >
          {activeSec > 0
            ? t('guardians.activeNow', { sec: formatSec(activeSec) })
            : cdSec > 0
              ? t('guardians.cooldown', { sec: formatSec(cdSec) })
              : assignment
                ? `⚡ ${t('guardians.activate')}`
                : t('guardians.assign')}
        </button>

        <button
          type="button"
          onClick={() => upgradeGuardian(def.id)}
          disabled={!canAffordUpgrade}
          className={`min-h-[44px] px-3 rounded-xl border text-[11px] font-bold tabular-nums transition shrink-0 ${
            canAffordUpgrade
              ? 'border-sap/50 bg-sap/18 hover:bg-sap/28 text-white cursor-pointer'
              : 'border-white/10 bg-white/5 text-slate-500 cursor-not-allowed'
          }`}
        >
          {t('actions.upgrade')} · {formatDecimal(upgradeCost, notation)} LM
        </button>
      </div>
    </div>
  );
}

export function GuardiansPanel() {
  const game = useGameStore((s) => s.game);
  const triggerSymphony = useGameStore((s) => s.triggerSymphony);
  const setActiveTab = useGameStore((s) => s.setActiveTab);

  const nowMs = game.lastTickAt || Date.now();
  const symphony = getSymphonyStatus(game, nowMs);
  const symphonyUnlocked = hasSymphonyButtonMutation(game);

  return (
    <div className="space-y-3">
      {/* Symphony Status Card */}
      <div
        className={`rounded-2xl border p-3.5 space-y-2 transition ${
          symphony.tier === 3
            ? 'border-amber-300/75 bg-gradient-to-br from-purple-950/80 to-amber-950/40'
            : symphony.tier === 2
              ? 'border-emerald-300/60 bg-emerald-950/35'
              : 'border-white/12 bg-slate-950/60'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="text-xs font-bold uppercase tracking-wider text-amber-200">
            🎵 {t('guardians.symphonyTitle')}
          </div>
          {symphony.tier >= 2 && (
            <span className="text-[11px] font-bold text-lumen tabular-nums">
              {formatSec((symphony.endsAt - nowMs) / 1000)}
            </span>
          )}
        </div>

        <p className="text-[11px] text-slate-200">
          {symphony.tier === 3
            ? t('guardians.symphonyTriad')
            : symphony.tier === 2
              ? t('guardians.symphonyDuo')
              : t('guardians.symphonyIdle')}
        </p>

        {symphony.windowRemainingMs > 0 && symphony.tier < 3 && (
          <div className="text-[11px] font-semibold text-cyan-200 tabular-nums">
            {t('guardians.symphonyWindow', {
              sec: (symphony.windowRemainingMs / 1000).toFixed(1),
              count: symphony.sectorsInWindow.length,
            })}
          </div>
        )}

        {symphonyUnlocked ? (
          <button
            type="button"
            onClick={triggerSymphony}
            className="w-full min-h-[44px] rounded-xl border border-amber-300/55 bg-amber-300/18 hover:bg-amber-300/28 text-xs font-bold text-amber-100 cursor-pointer transition"
          >
            🎵 {t('guardians.triggerSymphony')}
          </button>
        ) : (
          <div className="rounded-xl border border-dashed border-white/15 bg-white/[0.03] px-3 py-2 flex items-center justify-between gap-2">
            <span className="text-[10px] text-slate-300 leading-snug">
              🔒 {t('mutations.symphonyLockedHint')}
            </span>
            <button
              type="button"
              onClick={() => setActiveTab('mutations')}
              className="shrink-0 rounded-lg border border-pollen/45 bg-pollen/15 hover:bg-pollen/25 px-2.5 py-1.5 text-[10px] font-bold text-amber-200 cursor-pointer"
            >
              {t('mutations.goToMutations')}
            </button>
          </div>
        )}
      </div>

      {/* All 12 Guardians */}
      <div className="space-y-2.5">
        {GUARDIANS.map((def) => (
          <GuardianCard key={def.id} def={def} />
        ))}
      </div>
    </div>
  );
}

import {
  formatDecimal,
  getAssignedGuardianEntries,
  getAssignedGuardianEntry,
  getGuardianBuffRemainingSec,
  getGuardianCooldownRemainingSec,
  getGuardianUpgradeCost,
  getMaxCanopySlots,
  getMaxTrunkSlots,
  getSymphonyStatus,
  GUARDIAN_LEVEL_BONUS_STEP,
  hasSymphonyButtonMutation,
  isBiomeUnlockedForSlot,
  type Sector,
} from '../../core';
import { GUARDIANS, type GuardianDefinition } from '../../data/guardians';
import { t } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import { GuardianEmblem, LockIcon, PulseIcon, SymphonyIcon } from '../icons/GameIcons';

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
      <div className="rounded-xl border border-dashed border-line-strong bg-parchment/85 p-3 space-y-2.5">
        <div className="flex items-start gap-2.5 min-w-0">
          <span
            className="w-9 h-9 rounded-lg border border-line bg-card flex items-center justify-center shrink-0 mt-0.5"
            style={{ color: def.accent }}
          >
            <GuardianEmblem id={def.id} size={20} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-xs font-bold text-ink">{t(def.nameKey)}</span>
              <span
                className="rounded px-1.5 py-0.5 text-[10px] font-bold"
                style={{ backgroundColor: `${def.accent}1A`, color: def.accent }}
              >
                {sectorLabel}
              </span>
            </div>
            <p className="text-[11px] text-ink-muted mt-0.5 leading-snug">{t(def.passiveKey)}</p>
            <p className="text-[10.5px] text-ink-soft mt-0.5">
              <strong className="text-ink-muted">{t(def.activeNameKey)}:</strong>{' '}
              {t(def.activeDescKey)}
            </p>
          </div>
        </div>

        {!planetsMet && def.requiresCompletedPlanets ? (
          <div className="rounded-lg border border-cosmic/25 bg-cosmic-soft px-3 py-2 text-[11px] font-semibold text-cosmic flex items-center gap-1.5">
            <LockIcon size={13} className="shrink-0" />
            <span>{t('guardians.requiresPlanets', { count: def.requiresCompletedPlanets })}</span>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => unlockGuardian(def.id)}
            disabled={!canAffordUnlock}
            className={`w-full min-h-[42px] rounded-xl px-3.5 flex items-center justify-between text-xs font-bold tabular-nums transition ${
              canAffordUnlock ? 'game-btn-primary cursor-pointer' : 'game-btn-disabled'
            }`}
          >
            <span>{t('actions.unlock')}</span>
            <span className="font-extrabold">
              {formatDecimal(def.unlockCostLumen, notation)} LM
            </span>
          </button>
        )}
      </div>
    );
  }

  const upgradeCost = getGuardianUpgradeCost(def.id, gState!.level);
  const canAffordUpgrade = game.run.lumen.gte(upgradeCost);
  const levelPowerBonusPct = Math.round((Math.max(1, gState!.level) - 1) * GUARDIAN_LEVEL_BONUS_STEP * 100);
  const currentSlotLabel = assignment
    ? assignment.sector === 'roots'
      ? t('guardians.slotRoots', { id: assignment.slotKey })
      : assignment.sector === 'trunk'
        ? t('guardians.slotTrunk', { index: assignment.slotKey + 1 })
        : t('guardians.slotCanopy', { index: assignment.slotKey + 1 })
    : null;

  return (
    <div
      className="game-card rounded-xl p-3 space-y-2.5 transition"
      style={{
        borderLeftWidth: 4,
        borderLeftColor: def.accent,
        boxShadow: activeSec > 0 ? `0 0 0 1px ${def.accent}66` : undefined,
      }}
    >
      <div className="flex items-start gap-2.5 min-w-0">
        <span
          className="w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 mt-0.5"
          style={{
            borderColor: `${def.accent}55`,
            backgroundColor: `${def.accent}14`,
            color: def.accent,
          }}
        >
          <GuardianEmblem id={def.id} size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs font-bold text-ink">{t(def.nameKey)}</span>
            <span className="rounded bg-well border border-line px-1.5 py-0.5 text-[10px] font-extrabold text-ink tabular-nums">
              {t('actions.level', { level: gState!.level })}
              {levelPowerBonusPct > 0 ? ` (+${levelPowerBonusPct}%)` : ''}
            </span>
            <span
              className="rounded px-1.5 py-0.5 text-[10px] font-bold"
              style={{ backgroundColor: `${def.accent}1A`, color: def.accent }}
            >
              {sectorLabel}
            </span>
          </div>
          <p className="text-[11px] text-ink-muted mt-0.5 leading-snug">{t(def.passiveKey)}</p>
          <p className="text-[10.5px] font-semibold text-lumen mt-0.5">
            {t(def.activeNameKey)}: {t(def.activeDescKey)}
          </p>
          <p className="text-[10px] text-ink-soft italic mt-0.5">{t(def.synergyKey)}</p>
        </div>
      </div>

      {/* Slot Assignment Row */}
      <div className="flex flex-wrap items-center gap-1.5">
        {currentSlotLabel && (
          <span className="rounded-md border border-sap/40 bg-sap-soft px-2 py-1 text-[10px] font-bold text-sap">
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
              className="rounded-md border border-line bg-parchment hover:bg-well px-2 py-1 text-[10px] font-bold text-ink-muted hover:text-ink cursor-pointer transition"
            >
              {t('guardians.assign')}: {opt.label}
            </button>
          );
        })}
        {currentSlotLabel && (
          <button
            type="button"
            onClick={() => unassignGuardian(def.id)}
            className="rounded-md border border-danger/25 bg-danger-soft hover:bg-[#F7DCD9] px-2 py-1 text-[10px] font-bold text-danger cursor-pointer transition"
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
          className={`flex-1 min-h-[40px] rounded-xl px-3 text-xs font-bold tabular-nums flex items-center justify-center gap-1.5 transition ${
            activeSec > 0
              ? 'border border-lumen bg-lumen-soft text-lumen cursor-default'
              : assignment && cdSec <= 0
                ? 'game-btn-cosmic cursor-pointer'
                : 'game-btn-disabled'
          }`}
        >
          {activeSec > 0 ? (
            t('guardians.activeNow', { sec: formatSec(activeSec) })
          ) : cdSec > 0 ? (
            t('guardians.cooldown', { sec: formatSec(cdSec) })
          ) : assignment ? (
            <>
              <PulseIcon size={13} />
              <span>{t('guardians.activate')}</span>
            </>
          ) : (
            t('guardians.assign')
          )}
        </button>

        <button
          type="button"
          onClick={() => upgradeGuardian(def.id)}
          disabled={!canAffordUpgrade}
          className={`min-h-[40px] px-3 rounded-xl text-[11px] font-bold tabular-nums transition shrink-0 ${
            canAffordUpgrade ? 'game-btn-primary cursor-pointer' : 'game-btn-disabled'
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
  const assignedCount = getAssignedGuardianEntries(game).length;
  let unlockedRootSlots = 0;
  for (let b = 1; b <= 6; b += 1) {
    if (isBiomeUnlockedForSlot(game, b)) unlockedRootSlots += 1;
  }
  const totalSlots = unlockedRootSlots + getMaxTrunkSlots(game) + getMaxCanopySlots(game);

  return (
    <div className="space-y-3">
      {/* Compact Slots Summary Strip */}
      <div className="rounded-xl border border-line bg-card px-3 py-2 flex items-center justify-between text-[11px] tabular-nums">
        <span className="font-bold text-ink-muted">Slots de Guardiões ativos</span>
        <span className="font-extrabold text-sap">
          {assignedCount} / {totalSlots} alocados
        </span>
      </div>
      {/* Symphony Status Card */}
      <div
        className={`game-card rounded-xl p-3.5 space-y-2 border-l-4 ${
          symphony.tier === 3
            ? 'border-l-lumen bg-lumen-soft/60'
            : symphony.tier === 2
              ? 'border-l-sap bg-sap-soft/60'
              : 'border-l-cosmic'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="text-xs font-extrabold uppercase tracking-wider text-ink flex items-center gap-1.5">
            <SymphonyIcon size={14} className="text-lumen" />
            <span>Combo dos Guardiões</span>
          </div>
          {symphony.tier >= 2 && (
            <span className="text-[11px] font-extrabold text-lumen tabular-nums">
              {formatSec((symphony.endsAt - nowMs) / 1000)}
            </span>
          )}
        </div>

        <p className="text-[11px] text-ink-muted leading-snug">
          {symphony.tier === 3
            ? 'Combo Triplo ativo! Toda a árvore está +150% mais rápida.'
            : symphony.tier === 2
              ? 'Combo Duplo ativo! Toda a árvore está +50% mais rápida.'
              : 'Guardiões trabalham automaticamente pela árvore. Ative 2 ou 3 poderes juntos para ganhar bônus extra!'}
        </p>

        {symphony.windowRemainingMs > 0 && symphony.tier < 3 && (
          <div className="text-[11px] font-bold text-dew tabular-nums">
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
            className="w-full min-h-[42px] rounded-xl game-btn-gold text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <SymphonyIcon size={14} />
            <span>{t('guardians.triggerSymphony')}</span>
          </button>
        ) : (
          <div className="rounded-lg border border-dashed border-line-strong bg-parchment px-3 py-2 flex items-center justify-between gap-2">
            <span className="text-[10.5px] text-ink-muted leading-snug flex items-center gap-1.5">
              <LockIcon size={12} className="text-ink-soft shrink-0" />
              <span>{t('mutations.symphonyLockedHint')}</span>
            </span>
            <button
              type="button"
              onClick={() => setActiveTab('mutations')}
              className="shrink-0 rounded-lg border border-pollen/40 bg-pollen-soft hover:bg-[#F5DFCE] px-2.5 py-1.5 text-[10px] font-bold text-pollen cursor-pointer transition"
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

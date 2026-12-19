import { useState } from 'react';
import { ACHIEVEMENT_BONUS_BASE, Decimal, formatDecimal } from '../../core';
import {
  ACHIEVEMENT_CATEGORIES,
  ACHIEVEMENTS,
  type AchievementCategory,
} from '../../data/achievements';
import { JOURNAL_ENTRIES } from '../../data/journal';
import { t, type TranslationKey } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import {
  CheckIcon,
  ChevronDownIcon,
  JournalIcon,
  LockIcon,
  TrophyIcon,
} from '../icons/GameIcons';

type SubView = 'achievements' | 'journal';

export function JournalAchievementsPanel() {
  const game = useGameStore((s) => s.game);
  const [subView, setSubView] = useState<SubView>('achievements');
  const [category, setCategory] = useState<AchievementCategory | 'all'>('all');
  const [expandedEntryId, setExpandedEntryId] = useState<string | null>('entry_awakening');

  const unlockedAchSet = new Set(game.meta.achievements);
  const unlockedJournalSet = new Set(game.meta.journalUnlocked);
  const notation = game.settings.notation;

  const bonusMult = Decimal.pow(ACHIEVEMENT_BONUS_BASE, game.meta.achievements.length);
  const filteredAch =
    category === 'all' ? ACHIEVEMENTS : ACHIEVEMENTS.filter((a) => a.category === category);

  return (
    <div className="space-y-3">
      {/* Sub-view switcher */}
      <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-well border border-line">
        <button
          type="button"
          onClick={() => setSubView('achievements')}
          className={`min-h-[38px] rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer tabular-nums ${
            subView === 'achievements'
              ? 'bg-card text-lumen border border-line shadow-xs'
              : 'text-ink-muted hover:text-ink border border-transparent'
          }`}
        >
          <TrophyIcon size={14} />
          <span>
            {t('journal.tabAchievements')} ({game.meta.achievements.length}/{ACHIEVEMENTS.length})
          </span>
        </button>
        <button
          type="button"
          onClick={() => setSubView('journal')}
          className={`min-h-[38px] rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer tabular-nums ${
            subView === 'journal'
              ? 'bg-card text-sap border border-line shadow-xs'
              : 'text-ink-muted hover:text-ink border border-transparent'
          }`}
        >
          <JournalIcon size={14} />
          <span>
            {t('journal.tabJournal')} ({game.meta.journalUnlocked.length}/{JOURNAL_ENTRIES.length})
          </span>
        </button>
      </div>

      {subView === 'achievements' && (
        <div className="space-y-3">
          <div className="game-card rounded-xl p-3 space-y-1 border-l-4 border-l-lumen">
            <div className="flex items-center justify-between text-xs font-extrabold text-ink tabular-nums">
              <span>{t('achievements.title')}</span>
              <span className="text-lumen">
                {t('achievements.bonusTotal', {
                  mult: formatDecimal(bonusMult, notation),
                  count: game.meta.achievements.length,
                  total: ACHIEVEMENTS.length,
                })}
              </span>
            </div>
            <p className="text-[11px] text-ink-muted">{t('achievements.subtitle')}</p>
          </div>

          {/* Category filter chips */}
          <div className="flex flex-wrap gap-1">
            {ACHIEVEMENT_CATEGORIES.map((cat) => {
              const active = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  className={`rounded-lg border px-2.5 py-1 text-[10.5px] font-bold transition cursor-pointer ${
                    active
                      ? 'border-lumen bg-lumen-soft text-lumen'
                      : 'border-line bg-card text-ink-muted hover:text-ink'
                  }`}
                >
                  {t(cat.labelKey as TranslationKey)}
                </button>
              );
            })}
          </div>

          <div className="space-y-2">
            {filteredAch.map((ach) => {
              const unlocked = unlockedAchSet.has(ach.id);
              const hideDetails = Boolean(ach.secret && !unlocked);
              return (
                <div
                  key={ach.id}
                  className={`rounded-xl border p-3 flex items-start gap-2.5 transition ${
                    unlocked
                      ? 'game-card border-lumen/40 bg-lumen-soft/35'
                      : 'border-line bg-parchment/80 opacity-80'
                  }`}
                >
                  <span
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 border ${
                      unlocked
                        ? 'border-lumen/45 bg-lumen-soft text-lumen'
                        : 'border-line bg-well text-ink-soft'
                    }`}
                  >
                    {unlocked ? <TrophyIcon size={16} /> : <LockIcon size={14} />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-xs font-bold ${
                          unlocked ? 'text-ink' : 'text-ink-muted'
                        }`}
                      >
                        {hideDetails
                          ? t('achievements.secretTitle')
                          : t(ach.nameKey as TranslationKey)}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[9.5px] font-extrabold shrink-0 inline-flex items-center gap-0.5 ${
                          unlocked
                            ? 'bg-sap-soft text-sap border border-sap/30'
                            : 'bg-well text-ink-soft'
                        }`}
                      >
                        {unlocked && <CheckIcon size={9} strokeWidth={3} />}
                        <span>+3%</span>
                      </span>
                    </div>
                    <p className="text-[11px] text-ink-muted mt-0.5 leading-snug">
                      {hideDetails
                        ? t('achievements.secretDesc')
                        : t(ach.descKey as TranslationKey)}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {subView === 'journal' && (
        <div className="space-y-2.5">
          <div className="game-card rounded-xl p-3 space-y-1 border-l-4 border-l-sap">
            <div className="flex items-center justify-between text-xs font-extrabold text-ink">
              <span className="font-display text-sm">{t('journal.title')}</span>
              <span className="tabular-nums text-[11px] text-sap font-bold">
                {t('journal.progress', {
                  unlocked: game.meta.journalUnlocked.length,
                  total: JOURNAL_ENTRIES.length,
                })}
              </span>
            </div>
            <p className="text-[11px] text-ink-muted">{t('journal.subtitle')}</p>
          </div>

          {JOURNAL_ENTRIES.map((entry) => {
            const unlocked = unlockedJournalSet.has(entry.id);
            const expanded = expandedEntryId === entry.id;
            const body = t(entry.bodyKey as TranslationKey);

            return (
              <div
                key={entry.id}
                className={`rounded-xl border overflow-hidden transition ${
                  unlocked
                    ? 'game-card border-line-strong'
                    : 'border-dashed border-line-strong bg-parchment/75 opacity-75'
                }`}
              >
                <button
                  type="button"
                  onClick={() => unlocked && setExpandedEntryId(expanded ? null : entry.id)}
                  disabled={!unlocked}
                  className={`w-full p-3 text-left flex items-center justify-between gap-2 ${
                    unlocked ? 'cursor-pointer hover:bg-well/40' : 'cursor-default'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border ${
                        unlocked
                          ? 'border-sap/35 bg-sap-soft text-sap'
                          : 'border-line bg-well text-ink-soft'
                      }`}
                    >
                      {unlocked ? <JournalIcon size={15} /> : <LockIcon size={14} />}
                    </span>
                    <div className="min-w-0">
                      <div className="text-[10px] font-extrabold uppercase tracking-wider text-sap">
                        #{entry.order} · {t(entry.chapterKey as TranslationKey)}
                      </div>
                      <div className="font-display text-xs font-bold text-ink truncate">
                        {unlocked ? t(entry.titleKey as TranslationKey) : t('journal.locked')}
                      </div>
                      {!unlocked && (
                        <div className="text-[10.5px] text-ink-muted mt-0.5">
                          {t(entry.hintKey as TranslationKey)}
                        </div>
                      )}
                    </div>
                  </div>
                  {unlocked && (
                    <ChevronDownIcon
                      size={15}
                      className={`text-ink-soft shrink-0 transition-transform ${
                        expanded ? 'rotate-180' : ''
                      }`}
                    />
                  )}
                </button>

                {unlocked && expanded && (
                  <div className="px-4 pb-4 pt-2.5 border-t border-line bg-[#FAF5EA] space-y-2.5">
                    {body.split('\n\n').map((paragraph, idx) => (
                      <p
                        key={idx}
                        className="font-display text-[12.5px] text-ink/90 leading-relaxed italic"
                      >
                        {paragraph}
                      </p>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

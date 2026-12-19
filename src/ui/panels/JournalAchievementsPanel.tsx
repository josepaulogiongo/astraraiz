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
    category === 'all'
      ? ACHIEVEMENTS
      : ACHIEVEMENTS.filter((a) => a.category === category);

  return (
    <div className="space-y-3">
      {/* Sub-view switcher */}
      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          onClick={() => setSubView('achievements')}
          className={`min-h-[42px] rounded-xl border text-xs font-bold transition cursor-pointer tabular-nums ${
            subView === 'achievements'
              ? 'border-lumen/60 bg-lumen/18 text-lumen'
              : 'border-white/10 bg-white/5 text-slate-400 hover:bg-white/10'
          }`}
        >
          🏅 {t('journal.tabAchievements')} ({game.meta.achievements.length}/{ACHIEVEMENTS.length})
        </button>
        <button
          type="button"
          onClick={() => setSubView('journal')}
          className={`min-h-[42px] rounded-xl border text-xs font-bold transition cursor-pointer tabular-nums ${
            subView === 'journal'
              ? 'border-emerald-400/60 bg-emerald-500/18 text-emerald-200'
              : 'border-white/10 bg-white/5 text-slate-400 hover:bg-white/10'
          }`}
        >
          📖 {t('journal.tabJournal')} ({game.meta.journalUnlocked.length}/{JOURNAL_ENTRIES.length})
        </button>
      </div>

      {subView === 'achievements' && (
        <div className="space-y-3">
          <div className="rounded-2xl border border-lumen/35 bg-slate-950/60 p-3 space-y-1">
            <div className="flex items-center justify-between text-xs font-bold text-lumen tabular-nums">
              <span>{t('achievements.title')}</span>
              <span>
                {t('achievements.bonusTotal', {
                  mult: formatDecimal(bonusMult, notation),
                  count: game.meta.achievements.length,
                  total: ACHIEVEMENTS.length,
                })}
              </span>
            </div>
            <p className="text-[11px] text-slate-300">{t('achievements.subtitle')}</p>
          </div>

          {/* Category filter pills */}
          <div className="flex flex-wrap gap-1">
            {ACHIEVEMENT_CATEGORIES.map((cat) => {
              const active = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  className={`rounded-lg border px-2 py-1 text-[10px] font-semibold transition cursor-pointer ${
                    active
                      ? 'border-lumen/55 bg-lumen/20 text-white'
                      : 'border-white/10 bg-white/5 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {cat.icon} {t(cat.labelKey as TranslationKey)}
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
                  className={`rounded-2xl border p-3 flex items-start gap-2.5 transition ${
                    unlocked
                      ? 'border-lumen/45 bg-lumen/[0.08]'
                      : 'border-white/10 bg-slate-950/45 opacity-75'
                  }`}
                >
                  <span
                    className={`text-xl leading-none mt-0.5 shrink-0 ${
                      unlocked ? '' : 'grayscale opacity-50'
                    }`}
                    aria-hidden="true"
                  >
                    {hideDetails ? '❓' : ach.icon}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-xs font-bold ${
                          unlocked ? 'text-amber-100' : 'text-slate-300'
                        }`}
                      >
                        {hideDetails
                          ? t('achievements.secretTitle')
                          : t(ach.nameKey as TranslationKey)}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[9px] font-bold shrink-0 ${
                          unlocked
                            ? 'bg-emerald-500/25 text-emerald-200'
                            : 'bg-white/8 text-slate-400'
                        }`}
                      >
                        {unlocked ? `+3% ✓` : '+3%'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">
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
          <div className="rounded-2xl border border-emerald-400/30 bg-slate-950/60 p-3 space-y-1">
            <div className="flex items-center justify-between text-xs font-bold text-emerald-200">
              <span>{t('journal.title')}</span>
              <span className="tabular-nums text-[11px]">
                {t('journal.progress', {
                  unlocked: game.meta.journalUnlocked.length,
                  total: JOURNAL_ENTRIES.length,
                })}
              </span>
            </div>
            <p className="text-[11px] text-slate-300">{t('journal.subtitle')}</p>
          </div>

          {JOURNAL_ENTRIES.map((entry) => {
            const unlocked = unlockedJournalSet.has(entry.id);
            const expanded = expandedEntryId === entry.id;
            const body = t(entry.bodyKey as TranslationKey);

            return (
              <div
                key={entry.id}
                className={`rounded-2xl border overflow-hidden transition ${
                  unlocked
                    ? 'border-emerald-400/35 bg-white/[0.04]'
                    : 'border-dashed border-white/10 bg-slate-950/45 opacity-70'
                }`}
              >
                <button
                  type="button"
                  onClick={() =>
                    unlocked && setExpandedEntryId(expanded ? null : entry.id)
                  }
                  disabled={!unlocked}
                  className={`w-full p-3 text-left flex items-center justify-between gap-2 ${
                    unlocked ? 'cursor-pointer hover:bg-white/[0.03]' : 'cursor-default'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-lg leading-none shrink-0" aria-hidden="true">
                      {unlocked ? entry.icon : '🔒'}
                    </span>
                    <div className="min-w-0">
                      <div className="text-[10px] uppercase tracking-wider text-emerald-300/80">
                        #{entry.order} · {t(entry.chapterKey as TranslationKey)}
                      </div>
                      <div className="text-xs font-bold text-slate-100 truncate">
                        {unlocked
                          ? t(entry.titleKey as TranslationKey)
                          : t('journal.locked')}
                      </div>
                      {!unlocked && (
                        <div className="text-[10px] text-slate-400 mt-0.5">
                          {t(entry.hintKey as TranslationKey)}
                        </div>
                      )}
                    </div>
                  </div>
                  {unlocked && (
                    <span className="text-xs text-slate-400 shrink-0">
                      {expanded ? '▲' : '▼'}
                    </span>
                  )}
                </button>

                {unlocked && expanded && (
                  <div className="px-3.5 pb-3.5 pt-1 border-t border-white/8 space-y-2">
                    {body.split('\n\n').map((paragraph, idx) => (
                      <p
                        key={idx}
                        className="text-xs text-slate-200/95 leading-relaxed font-serif italic"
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

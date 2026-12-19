import { useEffect } from 'react';
import { useGameStore, type UnlockToastItem } from '../../store/useGameStore';
import { JournalIcon, TrophyIcon } from '../icons/GameIcons';

function SingleToast({ item }: { item: UnlockToastItem }) {
  const dismissToast = useGameStore((s) => s.dismissToast);
  const setActiveTab = useGameStore((s) => s.setActiveTab);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      dismissToast(item.id);
    }, 4500);
    return () => window.clearTimeout(timer);
  }, [item.id, dismissToast]);

  const isAch = item.kind === 'achievement';

  return (
    <button
      type="button"
      onClick={() => {
        setActiveTab('journal');
        dismissToast(item.id);
      }}
      className={`pointer-events-auto w-full max-w-[300px] text-left game-card-elevated rounded-xl px-3.5 py-2.5 flex items-center gap-3 cursor-pointer transition hover:brightness-98 border-l-4 ${
        isAch ? 'border-l-lumen' : 'border-l-sap'
      }`}
    >
      <span
        className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
          isAch ? 'bg-lumen-soft text-lumen' : 'bg-sap-soft text-sap'
        }`}
      >
        {isAch ? <TrophyIcon size={17} /> : <JournalIcon size={17} />}
      </span>
      <div className="min-w-0">
        <div className="text-xs font-bold text-ink truncate">{item.title}</div>
        <div className="text-[11px] text-ink-muted truncate">{item.subtitle}</div>
      </div>
    </button>
  );
}

export function UnlockToastContainer() {
  const toasts = useGameStore((s) => s.toasts);

  if (toasts.length === 0) {
    return null;
  }

  return (
    <div
      className="fixed z-40 flex flex-col gap-2 pointer-events-none items-end max-w-[calc(100vw-24px)]"
      style={{
        top: 'calc(env(safe-area-inset-top, 0px) + 68px)',
        right: 'max(env(safe-area-inset-right, 0px), 0.75rem)',
      }}
    >
      {toasts.map((item) => (
        <SingleToast key={item.id} item={item} />
      ))}
    </div>
  );
}

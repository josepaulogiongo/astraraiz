import { useEffect } from 'react';
import { useGameStore, type UnlockToastItem } from '../../store/useGameStore';
import { JournalIcon, TrophyIcon } from '../icons/GameIcons';

function SingleToast({ item }: { item: UnlockToastItem }) {
  const dismissToast = useGameStore((s) => s.dismissToast);
  const openMenuTab = useGameStore((s) => s.openMenuTab);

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
        openMenuTab('journal');
        dismissToast(item.id);
      }}
      className={`pointer-events-auto w-full max-w-[300px] text-left game-card-elevated rounded-xl px-3.5 py-2 flex items-center gap-2.5 cursor-pointer transition hover:brightness-98 border-l-4 ${
        isAch ? 'border-l-lumen' : 'border-l-sap'
      }`}
    >
      <span
        className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
          isAch ? 'bg-lumen-soft text-lumen' : 'bg-sap-soft text-sap'
        }`}
      >
        {isAch ? <TrophyIcon size={15} /> : <JournalIcon size={15} />}
      </span>
      <div className="min-w-0">
        <div className="text-xs font-bold text-ink truncate">{item.title}</div>
        <div className="text-[10.5px] text-ink-muted truncate">{item.subtitle}</div>
      </div>
    </button>
  );
}

export function UnlockToastContainer() {
  const toasts = useGameStore((s) => s.toasts);
  const hasPlanetBanner = useGameStore((s) => s.planetArrivalBanner !== null);

  if (toasts.length === 0) {
    return null;
  }

  return (
    <div
      className="fixed left-1/2 -translate-x-1/2 z-40 flex flex-col gap-2 pointer-events-none items-center max-w-[calc(100vw-24px)] transition-[top] duration-200"
      style={{
        top: hasPlanetBanner
          ? 'calc(env(safe-area-inset-top, 0px) + 216px)'
          : 'calc(env(safe-area-inset-top, 0px) + 58px)',
      }}
    >
      {toasts.map((item) => (
        <SingleToast key={item.id} item={item} />
      ))}
    </div>
  );
}

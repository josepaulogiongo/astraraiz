import { useEffect } from 'react';
import { useGameStore, type UnlockToastItem } from '../../store/useGameStore';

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
      className={`pointer-events-auto w-full max-w-[300px] text-left rounded-2xl border backdrop-blur-md shadow-xl px-3.5 py-2.5 flex items-center gap-2.5 cursor-pointer transition hover:brightness-110 ${
        isAch
          ? 'border-lumen/55 bg-slate-950/90 text-amber-100'
          : 'border-emerald-400/55 bg-slate-950/90 text-emerald-100'
      }`}
    >
      <span className="text-lg shrink-0" aria-hidden="true">
        {isAch ? '🏅' : '📖'}
      </span>
      <div className="min-w-0">
        <div className="text-xs font-bold truncate">{item.title}</div>
        <div className="text-[10px] opacity-80 truncate">{item.subtitle}</div>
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
        top: 'calc(env(safe-area-inset-top, 0px) + 108px)',
        right: 'max(env(safe-area-inset-right, 0px), 0.75rem)',
      }}
    >
      {toasts.map((item) => (
        <SingleToast key={item.id} item={item} />
      ))}
    </div>
  );
}

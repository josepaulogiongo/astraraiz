import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { t } from '../../i18n';
import { useGameStore, type SheetSnap } from '../../store/useGameStore';
import { ActiveSkillsBar } from '../hud/ActiveSkillsBar';
import { QuickJumpPills } from '../hud/QuickJumpPills';
import { TopHud } from '../hud/TopHud';
import { UpgradePanel } from '../panels/UpgradePanel';
import { UnlockToastContainer } from '../components/UnlockToast';
import { OfflineModal } from '../modals/OfflineModal';
import { PollinateModal } from '../modals/PollinateModal';
import { TreeCanvasView } from './TreeCanvasView';

const SaveTransferModal = lazy(() =>
  import('../modals/SaveTransferModal').then((m) => ({ default: m.SaveTransferModal })),
);
const EndingRitualModal = lazy(() =>
  import('../modals/EndingRitualModal').then((m) => ({ default: m.EndingRitualModal })),
);

function useIsDesktop(): boolean {
  const [isDesktop, setIsDesktop] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) {
      return true;
    }
    return window.matchMedia('(min-width: 900px)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) {
      return undefined;
    }
    const mq = window.matchMedia('(min-width: 900px)');
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    setIsDesktop(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return isDesktop;
}

const SHEET_HEIGHT_VH: Record<SheetSnap, number> = {
  collapsed: 14,
  medium: 42,
  expanded: 74,
};

function nextSnap(current: SheetSnap): SheetSnap {
  if (current === 'collapsed') return 'medium';
  if (current === 'medium') return 'expanded';
  return 'collapsed';
}

export function AppShell() {
  const isDesktop = useIsDesktop();
  const sheetSnap = useGameStore((s) => s.sheetSnap);
  const setSheetSnap = useGameStore((s) => s.setSheetSnap);
  const dragStartY = useRef<number | null>(null);
  const dragMoved = useRef(false);

  const [viewportHeight, setViewportHeight] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerHeight : 844,
  );

  useEffect(() => {
    if (typeof window === 'undefined') {
      return undefined;
    }
    const updateHeight = () => {
      setViewportHeight(window.visualViewport?.height ?? window.innerHeight);
    };
    updateHeight();
    window.addEventListener('resize', updateHeight);
    window.visualViewport?.addEventListener('resize', updateHeight);
    return () => {
      window.removeEventListener('resize', updateHeight);
      window.visualViewport?.removeEventListener('resize', updateHeight);
    };
  }, []);

  // Offset camera center upward on mobile so the tree remains centered above the Bottom Sheet.
  const mobileViewportOffset = !isDesktop
    ? -Math.round((viewportHeight * SHEET_HEIGHT_VH[sheetSnap]) / 200) + 18
    : 0;

  const handleHandlePointerDown = (ev: React.PointerEvent<HTMLButtonElement>) => {
    dragStartY.current = ev.clientY;
    dragMoved.current = false;
    ev.currentTarget.setPointerCapture(ev.pointerId);
  };

  const handleHandlePointerMove = (ev: React.PointerEvent<HTMLButtonElement>) => {
    if (dragStartY.current === null) {
      return;
    }
    const dy = ev.clientY - dragStartY.current;
    if (Math.abs(dy) > 36) {
      dragMoved.current = true;
      if (dy < 0) {
        // Swipe up expands
        setSheetSnap(sheetSnap === 'collapsed' ? 'medium' : 'expanded');
      } else {
        // Swipe down collapses
        setSheetSnap(sheetSnap === 'expanded' ? 'medium' : 'collapsed');
      }
      dragStartY.current = ev.clientY;
    }
  };

  const handleHandlePointerUp = () => {
    if (dragStartY.current !== null && !dragMoved.current) {
      setSheetSnap(nextSnap(sheetSnap));
    }
    dragStartY.current = null;
    dragMoved.current = false;
  };

  if (isDesktop) {
    return (
      <div className="h-[100dvh] w-screen overflow-hidden grid grid-cols-[1fr_400px] bg-cosmos">
        {/* Left: Live bioluminescent Canvas stage */}
        <section className="relative h-full w-full overflow-hidden">
          <TreeCanvasView viewportOffsetY={0} />
          <div className="absolute top-0 left-0 right-0 z-20 pointer-events-none">
            <TopHud />
          </div>
          <div className="absolute left-4 bottom-5 z-20">
            <ActiveSkillsBar />
          </div>
          <div className="absolute right-4 bottom-5 z-20">
            <QuickJumpPills />
          </div>
        </section>

        {/* Right: Fixed Split View upgrades panel */}
        <aside className="h-full border-l border-white/10 bg-[#0b0e19]/95 backdrop-blur-xl flex flex-col min-h-0">
          <div className="px-4 pt-3.5 pb-2 flex items-center gap-2.5 border-b border-white/8 shrink-0">
            <img
              src={`${import.meta.env.BASE_URL}favicon.svg`}
              alt={t('app.title')}
              className="w-8 h-8 rounded-lg"
            />
            <div className="min-w-0">
              <h1 className="text-sm font-bold text-lumen leading-tight">{t('app.title')}</h1>
              <p className="text-[11px] text-slate-400 truncate">{t('app.subtitle')}</p>
            </div>
          </div>
          <div className="flex-1 min-h-0 pt-2">
            <UpgradePanel />
          </div>
        </aside>

        <UnlockToastContainer />
        <OfflineModal />
        <PollinateModal />
        <Suspense fallback={null}>
          <SaveTransferModal />
          <EndingRitualModal />
        </Suspense>
      </div>
    );
  }

  // Mobile Portrait (< 900px): Full-bleed Canvas + TopHud + QuickJumpPills + Retractable Bottom Sheet
  const sheetHeight = `calc(${SHEET_HEIGHT_VH[sheetSnap]}dvh + env(safe-area-inset-bottom, 0px))`;
  const sheetMinHeight =
    sheetSnap === 'collapsed' ? 'calc(96px + env(safe-area-inset-bottom, 0px))' : undefined;
  const pillBottomOffset =
    sheetSnap === 'collapsed'
      ? 'calc(max(14dvh, 96px) + env(safe-area-inset-bottom, 0px) + 12px)'
      : `calc(${SHEET_HEIGHT_VH[sheetSnap]}dvh + env(safe-area-inset-bottom, 0px) + 12px)`;

  return (
    <div className="relative h-[100dvh] w-screen overflow-hidden bg-cosmos">
      <div className="absolute inset-0">
        <TreeCanvasView viewportOffsetY={mobileViewportOffset} />
      </div>

      <div className="absolute top-0 left-0 right-0 z-20 pointer-events-none">
        <TopHud />
      </div>

      {sheetSnap !== 'expanded' && (
        <>
          <div
            className="absolute z-20 transition-[bottom] duration-200"
            style={{
              bottom: pillBottomOffset,
              left: 'max(env(safe-area-inset-left, 0px), 0.625rem)',
            }}
          >
            <ActiveSkillsBar />
          </div>
          <div
            className="absolute z-20 transition-[bottom] duration-200"
            style={{
              bottom: pillBottomOffset,
              right: 'max(env(safe-area-inset-right, 0px), 0.625rem)',
            }}
          >
            <QuickJumpPills />
          </div>
        </>
      )}

      {/* Retractable Bottom Sheet (3 snap heights: collapsed / medium / expanded) */}
      <section
        className="absolute left-0 right-0 bottom-0 z-30 flex flex-col rounded-t-3xl border-t border-white/15 bg-[#0b0e19]/92 backdrop-blur-xl shadow-[0_-10px_40px_rgba(0,0,0,0.65)] transition-[height] duration-200"
        style={{ height: sheetHeight, minHeight: sheetMinHeight, maxHeight: '84dvh' }}
        aria-label="Painel de evolução"
      >
        <button
          type="button"
          onPointerDown={handleHandlePointerDown}
          onPointerMove={handleHandlePointerMove}
          onPointerUp={handleHandlePointerUp}
          onPointerCancel={handleHandlePointerUp}
          aria-label={
            sheetSnap === 'expanded' ? t('panel.collapseSheet') : t('panel.expandSheet')
          }
          className="w-full min-h-[32px] pt-2.5 pb-1.5 flex flex-col items-center justify-center gap-1 shrink-0 touch-none cursor-grab active:cursor-grabbing"
        >
          <span className="w-12 h-1.5 rounded-full bg-white/30" />
        </button>

        <div className="flex-1 min-h-0 overflow-hidden">
          <UpgradePanel />
        </div>
      </section>

      <UnlockToastContainer />
      <OfflineModal />
      <PollinateModal />
      <Suspense fallback={null}>
        <SaveTransferModal />
        <EndingRitualModal />
      </Suspense>
    </div>
  );
}

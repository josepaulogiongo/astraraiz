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
  collapsed: 13,
  medium: 39,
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

  // Offset camera center so canopy, trunk, and Root #1 sit harmoniously inside the visible mobile window
  const mobileViewportOffset = !isDesktop
    ? -Math.round((viewportHeight * SHEET_HEIGHT_VH[sheetSnap]) / 205) + 4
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
        setSheetSnap(sheetSnap === 'collapsed' ? 'medium' : 'expanded');
      } else {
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
      <div className="h-[100dvh] w-screen overflow-hidden grid grid-cols-[1fr_420px] bg-parchment text-ink">
        {/* Left: Docked TopHud + Full unobstructed painted Canvas stage */}
        <div className="flex flex-col h-full min-h-0 min-w-0">
          <TopHud />
          <main className="relative flex-1 min-h-0 w-full overflow-hidden">
            <TreeCanvasView viewportOffsetY={0} />
            <div className="absolute left-4 bottom-4 z-20">
              <ActiveSkillsBar />
            </div>
            <div className="absolute right-4 bottom-4 z-20">
              <QuickJumpPills />
            </div>
          </main>
        </div>

        {/* Right: Warm Parchment & Timber Management Panel */}
        <aside className="h-full border-l border-line bg-parchment flex flex-col min-h-0 shadow-[-4px_0_16px_rgba(36,30,24,0.06)]">
          <div className="px-4 py-3 flex items-center gap-3 border-b border-line bg-card shrink-0">
            <img
              src={`${import.meta.env.BASE_URL}favicon.svg`}
              alt={t('app.title')}
              className="w-9 h-9 rounded-lg border border-line shadow-xs shrink-0"
            />
            <div className="min-w-0">
              <h1 className="font-display text-base font-bold text-ink leading-tight tracking-tight">
                {t('app.title')}
              </h1>
              <p className="text-[11px] font-medium text-ink-muted truncate">
                Cultive sua Árvore até as Estrelas
              </p>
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

  // Mobile Portrait (< 900px): Docked TopHud + Unobstructed Canvas + Tactile Parchment Bottom Sheet
  const sheetHeight = `calc(${SHEET_HEIGHT_VH[sheetSnap]}dvh + env(safe-area-inset-bottom, 0px))`;
  const sheetMinHeight =
    sheetSnap === 'collapsed' ? 'calc(92px + env(safe-area-inset-bottom, 0px))' : undefined;
  const pillBottomOffset =
    sheetSnap === 'collapsed'
      ? 'calc(max(13dvh, 92px) + env(safe-area-inset-bottom, 0px) + 16px)'
      : `calc(${SHEET_HEIGHT_VH[sheetSnap]}dvh + env(safe-area-inset-bottom, 0px) + 16px)`;

  return (
    <div className="relative h-[100dvh] w-screen overflow-hidden flex flex-col bg-parchment text-ink">
      <TopHud />

      <main className="relative flex-1 min-h-0 w-full overflow-hidden">
        <TreeCanvasView viewportOffsetY={mobileViewportOffset} />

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
              className="absolute z-20 transition-[bottom] duration-200 left-0 right-0 flex justify-center px-2 pointer-events-none"
              style={{
                bottom: pillBottomOffset,
              }}
            >
              <div className="pointer-events-auto">
                <QuickJumpPills />
              </div>
            </div>
          </>
        )}
      </main>

      {/* Retractable Warm Parchment Bottom Sheet */}
      <section
        className="absolute left-0 right-0 bottom-0 z-30 flex flex-col rounded-t-2xl border-t-2 border-line-strong bg-parchment shadow-[0_-8px_28px_rgba(24,18,12,0.28)] transition-[height] duration-200"
        style={{ height: sheetHeight, minHeight: sheetMinHeight, maxHeight: '82dvh' }}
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
          className="w-full min-h-[28px] pt-2 pb-1 flex flex-col items-center justify-center shrink-0 touch-none cursor-grab active:cursor-grabbing bg-card rounded-t-2xl border-b border-line/60"
        >
          <span className="w-11 h-1.5 rounded-full bg-line-strong" />
        </button>

        <div className="flex-1 min-h-0 overflow-hidden pt-1.5">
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

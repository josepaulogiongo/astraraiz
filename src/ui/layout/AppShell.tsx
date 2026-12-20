import { lazy, Suspense, useEffect, useState } from 'react';
import { t } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import { ActiveSkillsBar } from '../hud/ActiveSkillsBar';
import { PlanetWorldOverlay } from '../hud/PlanetArrivalBanner';
import { QuickJumpPills } from '../hud/QuickJumpPills';
import { QuickUpgradeDock } from '../hud/QuickUpgradeDock';
import { TopHud } from '../hud/TopHud';
import { CloseIcon } from '../icons/GameIcons';
import { UpgradePanel } from '../panels/UpgradePanel';
import { UnlockToastContainer } from '../components/UnlockToast';
import { OfflineModal } from '../modals/OfflineModal';
import { PollinateModal } from '../modals/PollinateModal';
import { TreeCanvasView } from './TreeCanvasView';

const RankModal = lazy(() =>
  import('../modals/RankModal').then((m) => ({ default: m.RankModal })),
);
const EndingRitualModal = lazy(() =>
  import('../modals/EndingRitualModal').then((m) => ({ default: m.EndingRitualModal })),
);

function useViewportMetrics(): { width: number; height: number } {
  const [size, setSize] = useState(() => ({
    width: typeof window !== 'undefined' ? (window.visualViewport?.width ?? window.innerWidth) : 390,
    height:
      typeof window !== 'undefined' ? (window.visualViewport?.height ?? window.innerHeight) : 844,
  }));

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onResize = () => {
      setSize({
        width: window.visualViewport?.width ?? window.innerWidth,
        height: window.visualViewport?.height ?? window.innerHeight,
      });
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    window.visualViewport?.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
      window.visualViewport?.removeEventListener('resize', onResize);
    };
  }, []);

  return size;
}

export function AppShell() {
  const menuOpen = useGameStore((s) => s.menuOpen);
  const setMenuOpen = useGameStore((s) => s.setMenuOpen);
  const viewport = useViewportMetrics();

  // Frame tree smoothly across iPhone SE (667px), Android (740-915px), iPhone Pro (844-932px) & desktop
  const cameraOffsetY =
    viewport.width < 640
      ? viewport.height < 700
        ? -48
        : -40
      : viewport.height < 520
        ? -26
        : -24;

  // Close drawer smoothly with Escape
  useEffect(() => {
    if (!menuOpen) return undefined;
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        setMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen, setMenuOpen]);

  return (
    <div className="relative h-full w-full max-w-full overflow-hidden flex flex-col bg-cosmos text-ink">
      {/* Compact Single-Row Top HUD */}
      <TopHud />

      {/* Full-Screen Immersive Painted Tree Stage */}
      <main className="relative flex-1 min-h-0 w-full overflow-hidden">
        {/* Full-Screen Immersive Painted Tree Stage */}
        <TreeCanvasView viewportOffsetY={cameraOffsetY} />

        {/* Active Planet Subtle Rule Pill + Arrival Banner */}
        <PlanetWorldOverlay />

        {/* Top-Right Compact Camera Jump Controls (never collide with bottom quick dock!) */}
        <div
          className="absolute z-20 top-3"
          style={{ right: 'max(env(safe-area-inset-right, 0px), 0.75rem)' }}
        >
          <QuickJumpPills />
        </div>

        {/* Left-Side Active Guardian Skills / Rare World Events */}
        <div
          className="absolute z-20 top-3"
          style={{ left: 'max(env(safe-area-inset-left, 0px), 0.75rem)' }}
        >
          <ActiveSkillsBar />
        </div>

        {/* Bottom-Center Outside Quick-Upgrade Dock (Raiz | Tronco | Copa | 1x | Menu) */}
        <div className="absolute left-0 right-0 bottom-0 z-20 pb-2 sm:pb-3 pointer-events-none">
          <QuickUpgradeDock />
        </div>
      </main>

      {/* Clean Slide-Over Menu Drawer (only shown when player clicks "Menu") */}
      {menuOpen && (
        <div className="fixed inset-0 w-full max-w-full overflow-hidden z-40 flex justify-end items-end min-[900px]:items-stretch">
          {/* Subtle click-outside backdrop */}
          <button
            type="button"
            aria-label="Fechar menu"
            onClick={() => setMenuOpen(false)}
            className="absolute inset-0 bg-[#14100B]/45 cursor-pointer"
          />

          {/* Drawer Container: Right panel on desktop, smooth bottom drawer on mobile */}
          <aside
            aria-label="Menu da árvore"
            className="relative z-10 w-full max-w-full min-w-0 min-[900px]:w-[400px] min-[900px]:max-w-[400px] h-[82dvh] min-[900px]:h-full rounded-t-2xl min-[900px]:rounded-none border-t-2 min-[900px]:border-t-0 min-[900px]:border-l border-line-strong bg-parchment flex flex-col min-h-0 overflow-hidden shadow-[0_-10px_34px_rgba(18,14,10,0.34)] min-[900px]:shadow-[-8px_0_30px_rgba(18,14,10,0.24)]"
          >
            <div className="px-4 py-3 flex items-center justify-between gap-3 border-b border-line bg-card rounded-t-2xl min-[900px]:rounded-none shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={`${import.meta.env.BASE_URL}favicon.svg`}
                  alt={t('app.title')}
                  className="w-8 h-8 rounded-lg border border-line shadow-xs shrink-0"
                />
                <div className="min-w-0">
                  <h1 className="font-display text-sm font-bold text-ink leading-tight tracking-tight">
                    {t('app.title')}
                  </h1>
                  <p className="text-[11px] font-medium text-ink-muted truncate">
                    Evolução e extras da árvore
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label="Fechar menu"
                className="min-w-[34px] min-h-[34px] rounded-lg border border-line bg-parchment hover:bg-well text-ink-muted hover:text-ink flex items-center justify-center transition cursor-pointer shrink-0"
              >
                <CloseIcon size={16} />
              </button>
            </div>

            <div className="flex-1 min-h-0 pt-2">
              <UpgradePanel />
            </div>
          </aside>
        </div>
      )}

      <UnlockToastContainer />
      <OfflineModal />
      <PollinateModal />
      <Suspense fallback={null}>
        <RankModal />
        <EndingRitualModal />
      </Suspense>
    </div>
  );
}

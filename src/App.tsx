import { useEffect } from 'react';
import { startLoop, stopLoop, useGameStore } from './store/useGameStore';
import { AppShell } from './ui/layout/AppShell';

export function App() {
  const reducedMotion = useGameStore((s) => s.game.settings.reducedMotion);
  const batterySaver = useGameStore((s) => s.game.settings.batterySaver);

  useEffect(() => {
    if (typeof document === 'undefined') {
      return;
    }
    document.documentElement.dataset.reducedMotion = String(reducedMotion);
    document.documentElement.dataset.batterySaver = String(batterySaver);
  }, [reducedMotion, batterySaver]);

  useEffect(() => {
    let active = true;
    void useGameStore
      .getState()
      .hydrateFromStorage()
      .finally(() => {
        if (active) {
          startLoop();
        }
      });
    return () => {
      active = false;
      stopLoop();
    };
  }, []);

  return <AppShell />;
}

export default App;

import { useEffect } from 'react';
import { startLoop, stopLoop, useGameStore } from './store/useGameStore';
import { AppShell } from './ui/layout/AppShell';

export function App() {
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

import { useEffect, useRef, useState } from 'react';
import { soundEngine } from '../../audio/SoundEngine';
import { CameraController } from '../../render/CameraController';
import { hitTestTree } from '../../render/HitTesting';
import { TRUNK_FOCUS_Y } from '../../render/RootGeometry';
import { TreeCanvasRenderer } from '../../render/TreeCanvasRenderer';
import {
  subscribeCameraJumps,
  subscribeVisualEvents,
  useGameStore,
} from '../../store/useGameStore';

interface TreeCanvasViewProps {
  viewportOffsetY: number;
}

export function TreeCanvasView({ viewportOffsetY }: TreeCanvasViewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cameraRef = useRef<CameraController | null>(null);
  const [hoverInteractive, setHoverInteractive] = useState(false);

  useEffect(() => {
    cameraRef.current?.setViewportOffsetY(viewportOffsetY);
  }, [viewportOffsetY]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return undefined;
    }

    const store = useGameStore.getState();
    const camera = new CameraController({
      initialY: TRUNK_FOCUS_Y,
      onZoneChange: (zone) => {
        useGameStore.getState().setCameraZone(zone);
      },
    });
    camera.setViewportOffsetY(viewportOffsetY);
    cameraRef.current = camera;

    const renderer = new TreeCanvasRenderer(canvas, camera, () => {
      const s = useGameStore.getState();
      return { game: s.game, flow: s.flow };
    });

    const detachInput = camera.attach(canvas, (clientX, clientY) => {
      soundEngine.unlock();
      const rect = canvas.getBoundingClientRect();
      const localX = clientX - rect.left;
      const localY = clientY - rect.top;
      const worldX = localX - rect.width * 0.5;
      const worldY = camera.screenToWorldY(localY, rect.height);

      const current = useGameStore.getState();
      const target = hitTestTree(worldX, worldY, current.game);
      if (!target) {
        return;
      }
      if (target.kind === 'event') {
        current.tapWorldEvent();
      } else if (target.kind === 'root') {
        current.pulseRoot(target.rootId);
      } else if (target.kind === 'canopy') {
        // Smart responsive tap: harvest canopy if sap is ready, otherwise push sap up / extract so every click rewards!
        if (current.game.run.canopySapBuffer.gt(0)) {
          current.pulseCanopy();
        } else if (current.game.run.rawSapBuffer.gt(0)) {
          current.pulseTrunk();
          renderer.handleVisualEvent({ type: 'burst', worldX, worldY, glow: 'leaf', count: 6, speed: 95 });
        } else {
          current.pulseRoot();
          renderer.handleVisualEvent({ type: 'burst', worldX, worldY, glow: 'leaf', count: 6, speed: 95 });
        }
      } else {
        if (current.game.run.rawSapBuffer.gt(0)) {
          current.pulseTrunk();
        } else {
          current.pulseRoot();
          renderer.handleVisualEvent({ type: 'burst', worldX, worldY, glow: 'sap', count: 6, speed: 95 });
        }
      }
    });

    // Subtle pointer hover affordance on desktop
    const onPointerMove = (ev: PointerEvent) => {
      if (ev.pointerType !== 'mouse') return;
      const rect = canvas.getBoundingClientRect();
      const worldX = ev.clientX - rect.left - rect.width * 0.5;
      const worldY = camera.screenToWorldY(ev.clientY - rect.top, rect.height);
      const target = hitTestTree(worldX, worldY, useGameStore.getState().game);
      renderer.setHoveredTarget(target);
      setHoverInteractive(Boolean(target));
    };

    const onPointerLeave = () => {
      renderer.setHoveredTarget(null);
      setHoverInteractive(false);
    };

    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerleave', onPointerLeave);

    const unsubVisual = subscribeVisualEvents((ev) => renderer.handleVisualEvent(ev));
    const unsubJump = subscribeCameraJumps((worldY) => {
      const reduced = useGameStore.getState().game.settings.reducedMotion;
      camera.jumpTo(worldY, reduced);
    });

    // Global desktop keyboard shortcuts
    const onKeyDown = (ev: KeyboardEvent) => {
      const target = ev.target;
      if (
        target instanceof HTMLElement &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
      ) {
        return;
      }

      if (ev.key === 'Shift') {
        useGameStore.getState().setShiftHeld(true);
        return;
      }
      if (ev.code === 'Space') {
        ev.preventDefault();
        const s = useGameStore.getState();
        if (s.cameraZone === 'canopy') {
          s.pulseCanopy();
        } else if (s.cameraZone === 'roots') {
          s.pulseRoot();
        } else {
          s.pulseTrunk();
        }
        return;
      }
      if (ev.code === 'KeyB') {
        useGameStore.getState().requestCameraJump('bottleneck');
        return;
      }
      if (ev.key === '1') useGameStore.getState().setActiveTab('tree');
      if (ev.key === '2') useGameStore.getState().setActiveTab('roots');
      if (ev.key === '3') useGameStore.getState().setActiveTab('guardians');
      if (ev.key === '4') useGameStore.getState().setActiveTab('mutations');
      if (ev.key === '5') useGameStore.getState().setActiveTab('planets');
      if (ev.key === '6') useGameStore.getState().setActiveTab('journal');
      if (ev.key === '7') useGameStore.getState().setActiveTab('settings');
    };

    const onKeyUp = (ev: KeyboardEvent) => {
      if (ev.key === 'Shift') {
        useGameStore.getState().setShiftHeld(false);
      }
    };

    const onBlur = () => {
      useGameStore.getState().setShiftHeld(false);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);

    store.setCameraZone('trunk');
    renderer.start();

    return () => {
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      unsubVisual();
      unsubJump();
      detachInput();
      renderer.stop();
      cameraRef.current = null;
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className={`w-full h-full block touch-none select-none ${
        hoverInteractive ? 'cursor-pointer active:cursor-grabbing' : 'cursor-grab active:cursor-grabbing'
      }`}
      aria-label="Cena interativa da Árvore-Mundo AstraRaiz"
    />
  );
}

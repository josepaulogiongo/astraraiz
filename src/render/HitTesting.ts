import type { GameState, WorldEventKind } from '../core';
import { MAX_ROOT_NODE } from '../data/biomes';
import { getRootNodeY } from './RootGeometry';

export type TreeHitTarget =
  | { kind: 'event'; eventId: string; eventKind: WorldEventKind }
  | { kind: 'root'; rootId: number }
  | { kind: 'canopy' }
  | { kind: 'trunk' };

export function hitTestTree(
  worldX: number,
  worldY: number,
  state: GameState,
): TreeHitTarget | null {
  // Rare active world events always have highest hit priority with generous mobile radius.
  const activeEvent = state.run.activeEvent;
  if (activeEvent) {
    const dist = Math.hypot(worldX - activeEvent.worldX, worldY - activeEvent.worldY);
    const hitRadius = Math.max(activeEvent.radius, 44);
    if (dist <= hitRadius) {
      return {
        kind: 'event',
        eventId: activeEvent.id,
        eventKind: activeEvent.kind,
      };
    }
  }

  // Active canopy crown hit region
  if (worldY < -115) {
    return { kind: 'canopy' };
  }

  // Root nodes hit testing across all 30 nodes (generous mobile-friendly hit radius >= 48px)
  if (worldY > 45) {
    let bestRootId: number | null = null;
    let bestDist = Infinity;

    for (let id = 1; id <= MAX_ROOT_NODE; id += 1) {
      const node = state.run.roots[id];
      if (!node || !node.unlocked) {
        continue;
      }
      const nodeY = getRootNodeY(id);
      const dy = Math.abs(worldY - nodeY);
      if (dy <= 56 && Math.abs(worldX) <= 210) {
        if (dy < bestDist) {
          bestDist = dy;
          bestRootId = id;
        }
      }
    }

    if (bestRootId !== null) {
      return { kind: 'root', rootId: bestRootId };
    }
  }

  // Central trunk & soil collar region
  if (worldY >= -125 && worldY <= 120) {
    return { kind: 'trunk' };
  }

  // Fallback on trunk column so tapping anywhere near the sap vein pumps sap.
  if (Math.abs(worldX) <= 68) {
    return { kind: 'trunk' };
  }

  return null;
}

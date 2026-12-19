import { describe, expect, it } from 'vitest';
import { CameraController } from '../CameraController';

describe('CameraController', () => {
  it('clamps y and targetY strictly within bounds', () => {
    const cam = new CameraController({ initialY: 0, minY: -200, maxY: 400 });
    cam.jumpTo(-9999, true);
    expect(cam.y).toBe(-200);
    expect(cam.targetY).toBe(-200);

    cam.jumpTo(9999, true);
    expect(cam.y).toBe(400);
    expect(cam.targetY).toBe(400);
  });

  it('smoothly approaches targetY when reducedMotion is false and jumps immediately when true', () => {
    const cam = new CameraController({ initialY: 0, minY: -500, maxY: 500 });
    cam.jumpTo(300, false);
    expect(cam.y).toBe(0);
    cam.step(0.05);
    expect(cam.y).toBeGreaterThan(0);
    expect(cam.y).toBeLessThan(300);

    cam.jumpTo(-250, true);
    expect(cam.y).toBe(-250);
  });

  it('converts accurately between world and screen Y coordinates', () => {
    const cam = new CameraController({ initialY: 120, minY: -500, maxY: 500 });
    cam.setViewportOffsetY(-40);
    const canvasHeight = 800;

    const screenY = cam.worldToScreenY(120, canvasHeight);
    expect(screenY).toBe(360);
    expect(cam.screenToWorldY(screenY, canvasHeight)).toBeCloseTo(120, 5);
  });

  it('respects reducedMotion on shake and triggers zone callback on transitions', () => {
    const zones: string[] = [];
    const cam = new CameraController({
      initialY: 0,
      minY: -500,
      maxY: 500,
      onZoneChange: (z) => zones.push(z),
    });

    cam.triggerShake(10, 0.3, true);
    cam.step(0.05);
    expect(cam.getShakeOffset()).toEqual({ x: 0, y: 0 });

    cam.jumpTo(-250, true);
    cam.jumpTo(250, true);
    expect(zones).toEqual(['canopy', 'roots']);
  });
});

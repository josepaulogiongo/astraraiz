export interface CameraControllerOptions {
  initialY?: number;
  minY?: number;
  maxY?: number;
  onZoneChange?: (zone: 'canopy' | 'trunk' | 'roots') => void;
}

const TAP_DISTANCE_THRESHOLD_PX = 8;
const WHEEL_SPEED = 0.85;
const KEYBOARD_SPEED = 520;

export class CameraController {
  y: number;
  targetY: number;
  velocity = 0;
  minY: number;
  maxY: number;
  viewportOffsetY = 0;

  private shakeTime = 0;
  private shakeDuration = 0;
  private shakeIntensity = 0;
  private shakeX = 0;
  private shakeY = 0;

  private isDragging = false;
  private pointerId: number | null = null;
  private startClientX = 0;
  private startClientY = 0;
  private lastClientY = 0;
  private lastMoveTime = 0;
  private dragMoved = false;

  private keysHeld = new Set<string>();
  private lastZone: 'canopy' | 'trunk' | 'roots' = 'trunk';
  private onZoneChange?: (zone: 'canopy' | 'trunk' | 'roots') => void;

  constructor(options: CameraControllerOptions = {}) {
    this.minY = options.minY ?? -410;
    this.maxY = options.maxY ?? 520;
    this.y = this.clamp(options.initialY ?? 0);
    this.targetY = this.y;
    this.onZoneChange = options.onZoneChange;
    this.lastZone = this.computeZone(this.y);
  }

  private clamp(val: number): number {
    return Math.max(this.minY, Math.min(this.maxY, val));
  }

  private computeZone(y: number): 'canopy' | 'trunk' | 'roots' {
    if (y < -120) {
      return 'canopy';
    }
    if (y > 95) {
      return 'roots';
    }
    return 'trunk';
  }

  setBounds(minY: number, maxY: number): void {
    this.minY = minY;
    this.maxY = Math.max(minY + 100, maxY);
    this.y = this.clamp(this.y);
    this.targetY = this.clamp(this.targetY);
  }

  setViewportOffsetY(offsetPx: number): void {
    this.viewportOffsetY = Number.isFinite(offsetPx) ? offsetPx : 0;
  }

  jumpTo(worldY: number, reducedMotion = false): void {
    const clamped = this.clamp(worldY);
    this.targetY = clamped;
    this.velocity = 0;
    if (reducedMotion) {
      this.y = clamped;
      this.checkZoneChange();
    }
  }

  triggerShake(intensity: number, duration: number, reducedMotion = false): void {
    if (reducedMotion || intensity <= 0 || duration <= 0) {
      return;
    }
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeDuration = Math.max(this.shakeDuration, duration);
    this.shakeTime = Math.max(this.shakeTime, duration);
  }

  getShakeOffset(): { x: number; y: number } {
    return { x: this.shakeX, y: this.shakeY };
  }

  worldToScreenY(worldY: number, canvasHeight: number): number {
    return worldY - this.y + canvasHeight * 0.5 + this.viewportOffsetY + this.shakeY;
  }

  screenToWorldY(screenY: number, canvasHeight: number): number {
    return screenY - canvasHeight * 0.5 - this.viewportOffsetY - this.shakeY + this.y;
  }

  step(dtSec: number): void {
    if (!Number.isFinite(dtSec) || dtSec <= 0) {
      return;
    }
    const dt = Math.min(dtSec, 0.1);

    // Keyboard pan
    let keyDir = 0;
    if (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp')) {
      keyDir -= 1;
    }
    if (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown')) {
      keyDir += 1;
    }
    if (keyDir !== 0) {
      this.velocity = 0;
      this.targetY = this.clamp(this.targetY + keyDir * KEYBOARD_SPEED * dt);
    }

    if (!this.isDragging) {
      if (Math.abs(this.velocity) > 1) {
        this.targetY = this.clamp(this.targetY + this.velocity * dt);
        this.velocity *= Math.exp(-6.5 * dt);
        if (this.targetY === this.minY || this.targetY === this.maxY) {
          this.velocity *= 0.2;
        }
      } else {
        this.velocity = 0;
      }

      const lerpAlpha = 1 - Math.exp(-10.5 * dt);
      this.y += (this.targetY - this.y) * lerpAlpha;
      if (Math.abs(this.targetY - this.y) < 0.25) {
        this.y = this.targetY;
      }
    }

    this.y = this.clamp(this.y);

    // Camera micro-shake decay
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      const decay = this.shakeDuration > 0 ? this.shakeTime / this.shakeDuration : 0;
      const amp = this.shakeIntensity * decay;
      this.shakeX = (Math.random() * 2 - 1) * amp;
      this.shakeY = (Math.random() * 2 - 1) * amp;
      if (this.shakeTime === 0) {
        this.shakeIntensity = 0;
        this.shakeDuration = 0;
        this.shakeX = 0;
        this.shakeY = 0;
      }
    }

    this.checkZoneChange();
  }

  private checkZoneChange(): void {
    const zone = this.computeZone(this.y);
    if (zone !== this.lastZone) {
      this.lastZone = zone;
      this.onZoneChange?.(zone);
    }
  }

  attach(
    element: HTMLElement,
    onTap: (clientX: number, clientY: number) => void,
  ): () => void {
    const onPointerDown = (ev: PointerEvent) => {
      if (ev.button !== 0 && ev.pointerType === 'mouse') {
        return;
      }
      this.isDragging = true;
      this.pointerId = ev.pointerId;
      this.startClientX = ev.clientX;
      this.startClientY = ev.clientY;
      this.lastClientY = ev.clientY;
      this.lastMoveTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
      this.dragMoved = false;
      this.velocity = 0;
      try {
        element.setPointerCapture(ev.pointerId);
      } catch {
        // Ignore if capture is unsupported.
      }
    };

    const onPointerMove = (ev: PointerEvent) => {
      if (!this.isDragging || this.pointerId !== ev.pointerId) {
        return;
      }
      const totalDist = Math.hypot(
        ev.clientX - this.startClientX,
        ev.clientY - this.startClientY,
      );
      if (totalDist >= TAP_DISTANCE_THRESHOLD_PX) {
        this.dragMoved = true;
      }

      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const dy = ev.clientY - this.lastClientY;
      const dtMs = Math.max(4, now - this.lastMoveTime);

      this.y = this.clamp(this.y - dy);
      this.targetY = this.y;
      const instVel = (-dy / dtMs) * 1000;
      this.velocity = this.velocity * 0.45 + instVel * 0.55;
      this.lastClientY = ev.clientY;
      this.lastMoveTime = now;
    };

    const endDrag = (ev: PointerEvent, allowTap: boolean) => {
      if (!this.isDragging || this.pointerId !== ev.pointerId) {
        return;
      }
      const wasTap = allowTap && !this.dragMoved;
      this.isDragging = false;
      this.pointerId = null;
      try {
        element.releasePointerCapture(ev.pointerId);
      } catch {
        // Ignore.
      }
      if (wasTap) {
        this.velocity = 0;
        onTap(ev.clientX, ev.clientY);
      } else {
        this.velocity = Math.max(-2200, Math.min(2200, this.velocity));
      }
    };

    const onPointerUp = (ev: PointerEvent) => endDrag(ev, true);
    const onPointerCancel = (ev: PointerEvent) => endDrag(ev, false);

    const onWheel = (ev: WheelEvent) => {
      ev.preventDefault();
      this.velocity = 0;
      this.targetY = this.clamp(this.targetY + ev.deltaY * WHEEL_SPEED);
    };

    const isEditableTarget = (target: EventTarget | null): boolean => {
      if (!(target instanceof HTMLElement)) {
        return false;
      }
      const tag = target.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
    };

    const onKeyDown = (ev: KeyboardEvent) => {
      if (isEditableTarget(ev.target)) {
        return;
      }
      if (ev.code === 'KeyW' || ev.code === 'KeyS' || ev.code === 'ArrowUp' || ev.code === 'ArrowDown') {
        this.keysHeld.add(ev.code);
      }
    };

    const onKeyUp = (ev: KeyboardEvent) => {
      this.keysHeld.delete(ev.code);
    };

    const onBlur = () => {
      this.keysHeld.clear();
    };

    element.addEventListener('pointerdown', onPointerDown);
    element.addEventListener('pointermove', onPointerMove);
    element.addEventListener('pointerup', onPointerUp);
    element.addEventListener('pointercancel', onPointerCancel);
    element.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);

    return () => {
      element.removeEventListener('pointerdown', onPointerDown);
      element.removeEventListener('pointermove', onPointerMove);
      element.removeEventListener('pointerup', onPointerUp);
      element.removeEventListener('pointercancel', onPointerCancel);
      element.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }
}

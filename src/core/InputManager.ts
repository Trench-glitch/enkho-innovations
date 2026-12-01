/**
 * Unified mouse, touch, and gyroscope inertia manager.
 * Enforces multi-touch drag protection and spring-interpolated pointer momentum.
 */
export class InputManager {
  public pointerNDC = { x: 0, y: 0 };
  public smoothNDC = { x: 0, y: 0 };
  public pointerPx = { x: -100, y: -100 };
  public smoothPx = { x: -100, y: -100 };
  public velocity = { x: 0, y: 0 };
  public speed = 0;
  public isFinePointer = false;
  public isPressed = false;
  private activePointerId: number | null = null;
  private springVel = { x: 0, y: 0 };
  private pxVel = { x: 0, y: 0 };

  constructor() {
    if (typeof window === 'undefined') return;
    this.isFinePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    this.smoothPx.x = window.innerWidth * 0.5;
    this.smoothPx.y = window.innerHeight * 0.5;
    this.pointerPx.x = this.smoothPx.x;
    this.pointerPx.y = this.smoothPx.y;

    window.addEventListener('pointerdown', this.onPointerDown, { passive: true });
    window.addEventListener('pointermove', this.onPointerMove, { passive: true });
    window.addEventListener('pointerup', this.onPointerUp, { passive: true });
    window.addEventListener('pointercancel', this.onPointerUp, { passive: true });
    window.addEventListener('deviceorientation', this.onDeviceOrientation, { passive: true });
  }

  private onPointerDown = (e: PointerEvent): void => {
    // Multi-touch protection: ignore extra touch points once primary interaction starts
    if (this.activePointerId !== null) return;
    this.activePointerId = e.pointerId;
    this.isPressed = true;
    this.updateCoordinates(e.clientX, e.clientY);
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (this.activePointerId !== null && e.pointerId !== this.activePointerId) return;
    this.updateCoordinates(e.clientX, e.clientY);
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (e.pointerId === this.activePointerId) {
      this.activePointerId = null;
      this.isPressed = false;
    }
  };

  private onDeviceOrientation = (e: DeviceOrientationEvent): void => {
    if (this.isFinePointer || e.gamma === null || e.beta === null) return;
    this.pointerNDC.x = Math.max(-1, Math.min(1, e.gamma / 35));
    this.pointerNDC.y = Math.max(-1, Math.min(1, -(e.beta - 45) / 35));
  };

  private updateCoordinates(clientX: number, clientY: number): void {
    const w = window.innerWidth || 1;
    const h = window.innerHeight || 1;
    const nextX = (clientX / w) * 2 - 1;
    const nextY = -(clientY / h) * 2 + 1;

    this.velocity.x = nextX - this.pointerNDC.x;
    this.velocity.y = nextY - this.pointerNDC.y;
    this.pointerNDC.x = nextX;
    this.pointerNDC.y = nextY;
    this.pointerPx.x = clientX;
    this.pointerPx.y = clientY;
  }

  /** Spring-based cursor & NDC interpolation (Emil Kowalski spring mouse tracking) */
  public update(dt: number, reducedMotion: boolean): void {
    const safeDt = Math.min(dt, 0.05);
    if (reducedMotion) {
      this.smoothNDC.x = this.pointerNDC.x;
      this.smoothNDC.y = this.pointerNDC.y;
      this.smoothPx.x = this.pointerPx.x;
      this.smoothPx.y = this.pointerPx.y;
      this.velocity.x = 0;
      this.velocity.y = 0;
      this.speed = 0;
      return;
    }

    // Critically balanced spring (stiffness: 140, damping: 18) for organic momentum
    const stiffness = 140;
    const damping = 18;

    const ax = (this.pointerNDC.x - this.smoothNDC.x) * stiffness - this.springVel.x * damping;
    const ay = (this.pointerNDC.y - this.smoothNDC.y) * stiffness - this.springVel.y * damping;
    this.springVel.x += ax * safeDt;
    this.springVel.y += ay * safeDt;
    this.smoothNDC.x += this.springVel.x * safeDt;
    this.smoothNDC.y += this.springVel.y * safeDt;

    // Snappier spring for custom editorial crosshair follower
    const pxStiff = 260;
    const pxDamp = 24;
    const pax = (this.pointerPx.x - this.smoothPx.x) * pxStiff - this.pxVel.x * pxDamp;
    const pay = (this.pointerPx.y - this.smoothPx.y) * pxStiff - this.pxVel.y * pxDamp;
    this.pxVel.x += pax * safeDt;
    this.pxVel.y += pay * safeDt;
    this.smoothPx.x += this.pxVel.x * safeDt;
    this.smoothPx.y += this.pxVel.y * safeDt;

    this.speed = Math.min(1.5, Math.hypot(this.springVel.x, this.springVel.y));
    this.velocity.x *= 0.88;
    this.velocity.y *= 0.88;
  }

  public destroy(): void {
    window.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
    window.removeEventListener('deviceorientation', this.onDeviceOrientation);
  }
}

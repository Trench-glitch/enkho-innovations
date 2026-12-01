/**
 * Critically damped spring scroll & velocity tracker.
 * Tracks native browser scroll for instant accessibility, keyboard nav, and mobile momentum,
 * while computing critically damped spring velocity for 3D camera choreography and mesh warp.
 */
export class ScrollEngine {
  public targetY = 0;
  public currentY = 0;
  public velocity = 0;
  public normalizedVelocity = 0;
  public progress = 0;
  public maxScroll = 1;
  private springVelocity = 0;

  constructor() {
    if (typeof window === 'undefined') return;
    this.onScroll();
    this.recalculateBounds();
    window.addEventListener('scroll', this.onScroll, { passive: true });
    window.addEventListener('resize', this.recalculateBounds, { passive: true });
  }

  private onScroll = (): void => {
    this.targetY = window.scrollY || window.pageYOffset || 0;
  };

  public recalculateBounds = (): void => {
    if (typeof document === 'undefined') return;
    this.maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  };

  public update(dt: number, reducedMotion: boolean): void {
    const safeDt = Math.min(dt, 0.05);
    this.targetY = window.scrollY || 0;

    if (reducedMotion) {
      this.currentY = this.targetY;
      this.velocity = 0;
      this.normalizedVelocity = 0;
      this.progress = Math.min(1, Math.max(0, this.currentY / this.maxScroll));
      return;
    }

    // Critically damped spring: zeta = 1 -> c = 2 * sqrt(k)
    const k = 180;
    const c = 2 * Math.sqrt(k);
    const displacement = this.targetY - this.currentY;
    const accel = displacement * k - this.springVelocity * c;

    this.springVelocity += accel * safeDt;
    this.currentY += this.springVelocity * safeDt;

    this.velocity = this.springVelocity;
    this.normalizedVelocity = Math.max(-1, Math.min(1, this.springVelocity / 2200));
    this.progress = Math.min(1, Math.max(0, this.currentY / this.maxScroll));
  }

  public destroy(): void {
    window.removeEventListener('scroll', this.onScroll);
    window.removeEventListener('resize', this.recalculateBounds);
  }
}

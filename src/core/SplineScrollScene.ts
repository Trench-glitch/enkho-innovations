import { Application, type SPEObject } from '@splinetool/runtime';

const SPLINE_SCENE_URL = 'https://prod.spline.design/iMMPcL9qFkpyC3We/scene.splinecode';

interface TrackedObject {
  obj: SPEObject;
  baseRotY: number;
  baseRotX: number;
  basePosY: number;
}

/**
 * Scroll-choreographed Spline 3D Stage (`https://prod.spline.design/iMMPcL9qFkpyC3We/scene.splinecode`).
 * Drives camera zoom, root-object orbital rotation, and editorial beat indicators
 * from native scroll progress using spring-smoothed interpolation.
 */
export class SplineScrollScene {
  private sectionEl: HTMLElement | null;
  private canvasEl: HTMLCanvasElement | null;
  private progressBarEl: HTMLElement | null;
  private progressPctEl: HTMLElement | null;
  private statusEl: HTMLElement | null;
  private beatEls: HTMLElement[];

  private app: Application | null = null;
  private tracked: TrackedObject[] = [];
  private isLoaded = false;
  private isInView = false;
  private reducedMotion = false;

  private targetProgress = 0;
  private currentProgress = 0;
  private springVel = 0;
  private rafId = 0;
  private lastTime = performance.now();
  private activeBeat = -1;

  constructor() {
    this.sectionEl = document.getElementById('spline-scroll-section');
    this.canvasEl = document.getElementById('spline-scroll-canvas') as HTMLCanvasElement | null;
    this.progressBarEl = document.getElementById('spline-scroll-bar');
    this.progressPctEl = document.getElementById('spline-scroll-pct');
    this.statusEl = document.getElementById('spline-scroll-status');
    this.beatEls = Array.from(document.querySelectorAll<HTMLElement>('[data-spline-beat]'));

    if (!this.sectionEl || !this.canvasEl) return;

    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.reducedMotion = mq.matches;
    mq.addEventListener('change', (e) => {
      this.reducedMotion = e.matches;
    });

    this.observeVisibility();
    this.bindScroll();
    this.mountSpline();
  }

  private async mountSpline(): Promise<void> {
    if (!this.canvasEl) return;
    try {
      this.app = new Application(this.canvasEl, { renderMode: 'auto' });
      await this.app.load(SPLINE_SCENE_URL);
      this.isLoaded = true;

      // Collect top-level scene objects (excluding lights/cameras) for subtle scroll choreography
      const all = this.app.getAllObjects?.() ?? [];
      this.tracked = all
        .filter((o) => {
          const n = (o.name || '').toLowerCase();
          return !n.includes('camera') && !n.includes('light') && !n.includes('sun');
        })
        .slice(0, 6)
        .map((obj) => ({
          obj,
          baseRotY: obj.rotation?.y ?? 0,
          baseRotX: obj.rotation?.x ?? 0,
          basePosY: obj.position?.y ?? 0,
        }));

      if (this.statusEl) {
        this.statusEl.textContent = '3D SCENE LIVE';
      }
      this.canvasEl.dataset.loaded = 'true';
      this.updateScrollTarget();
      this.applyProgress(this.targetProgress);
    } catch {
      if (this.statusEl) {
        this.statusEl.textContent = 'SCENE UNAVAILABLE';
      }
    }
  }

  private observeVisibility(): void {
    if (!this.sectionEl || !('IntersectionObserver' in window)) {
      this.isInView = true;
      this.startLoop();
      return;
    }

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          this.isInView = entry.isIntersecting;
          if (this.isInView) {
            this.lastTime = performance.now();
            this.startLoop();
          } else {
            cancelAnimationFrame(this.rafId);
            this.rafId = 0;
          }
        }
      },
      { rootMargin: '200px 0px 200px 0px' }
    );
    io.observe(this.sectionEl);
  }

  private bindScroll(): void {
    window.addEventListener('scroll', this.updateScrollTarget, { passive: true });
    window.addEventListener('resize', this.updateScrollTarget, { passive: true });
    this.updateScrollTarget();
  }

  private updateScrollTarget = (): void => {
    if (!this.sectionEl) return;
    const rect = this.sectionEl.getBoundingClientRect();
    const scrollable = Math.max(1, this.sectionEl.offsetHeight - window.innerHeight);
    const raw = -rect.top / scrollable;
    this.targetProgress = Math.min(1, Math.max(0, raw));
  };

  private startLoop(): void {
    if (this.rafId) return;
    const tick = (now: number) => {
      if (!this.isInView) {
        this.rafId = 0;
        return;
      }

      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
      this.lastTime = now;

      if (this.reducedMotion) {
        this.currentProgress = this.targetProgress;
        this.springVel = 0;
      } else {
        // Critically damped spring (k = 160, c = 2 * sqrt(160)) for fluid scroll handoff
        const k = 160;
        const c = 2 * Math.sqrt(k);
        const disp = this.targetProgress - this.currentProgress;
        const accel = disp * k - this.springVel * c;
        this.springVel += accel * dt;
        this.currentProgress += this.springVel * dt;
      }

      this.applyProgress(this.currentProgress);
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private applyProgress(p: number): void {
    const clamped = Math.min(1, Math.max(0, p));

    if (this.progressBarEl) {
      this.progressBarEl.style.transform = `scaleX(${clamped.toFixed(4)})`;
    }
    if (this.progressPctEl) {
      this.progressPctEl.textContent = `${Math.round(clamped * 100)}`.padStart(3, '0');
    }

    // Highlight active narrative beat (0, 1, 2)
    const beatIndex = clamped < 0.34 ? 0 : clamped < 0.68 ? 1 : 2;
    if (beatIndex !== this.activeBeat) {
      this.activeBeat = beatIndex;
      this.beatEls.forEach((el, idx) => {
        el.dataset.active = String(idx === beatIndex);
      });
    }

    if (!this.isLoaded || !this.app || this.reducedMotion) return;

    // Drive Spline scene zoom + subtle scroll-linked orbital rotation
    try {
      this.app.setZoom(1 + clamped * 0.14);
    } catch {
      // Ignore if camera is locked in scene
    }

    const rotOffset = (clamped - 0.5) * Math.PI * 0.75;
    const tiltOffset = Math.sin(clamped * Math.PI) * 0.18;

    for (const item of this.tracked) {
      if (item.obj.rotation) {
        item.obj.rotation.y = item.baseRotY + rotOffset;
        item.obj.rotation.x = item.baseRotX + tiltOffset;
      }
      if (item.obj.position) {
        item.obj.position.y = item.basePosY + Math.sin(clamped * Math.PI) * 18;
      }
    }
  }
}

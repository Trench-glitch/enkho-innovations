import * as THREE from 'three';

/**
 * Tactile 3D shader warm-up & progressive entry controller.
 * Pre-compiles scene materials offscreen in one pass to eliminate first-scroll shader stutter.
 */
export class PreloaderScene {
  private overlayEl: HTMLElement | null;
  private progressBarEl: HTMLElement | null;
  private counterEl: HTMLElement | null;
  private completed = false;

  constructor() {
    this.overlayEl = document.getElementById('enkho-preloader');
    this.progressBarEl = document.getElementById('enkho-preloader-bar');
    this.counterEl = document.getElementById('enkho-preloader-pct');
  }

  public warmUpAndReveal(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera
  ): void {
    if (this.completed) return;

    // 1. Pre-compile all active shaders on GPU in a single synchronous warm-up pass
    renderer.compile(scene, camera);

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      this.finishImmediate();
      return;
    }

    // Fast, crisp 420ms warm-up curve so perceived performance feels instantaneous
    const start = performance.now();
    const duration = 420;

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      // Strong ease-out: 1 - (1 - t)^3
      const eased = 1 - Math.pow(1 - t, 3);

      if (this.progressBarEl) {
        this.progressBarEl.style.transform = `scaleX(${eased.toFixed(4)})`;
      }
      if (this.counterEl) {
        this.counterEl.textContent = `${Math.round(eased * 100)}`.padStart(3, '0');
      }

      if (t < 1) {
        requestAnimationFrame(tick);
      } else {
        this.finishAnimated();
      }
    };

    requestAnimationFrame(tick);
  }

  private finishImmediate(): void {
    this.completed = true;
    if (this.overlayEl) {
      this.overlayEl.dataset.ready = 'true';
      this.overlayEl.setAttribute('aria-hidden', 'true');
    }
    document.documentElement.dataset.appReady = 'true';
  }

  private finishAnimated(): void {
    this.completed = true;
    if (this.overlayEl) {
      this.overlayEl.dataset.ready = 'true';
      this.overlayEl.setAttribute('aria-hidden', 'true');
    }
    document.documentElement.dataset.appReady = 'true';
  }
}

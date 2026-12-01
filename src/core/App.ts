import { InputManager } from './InputManager';
import { ScrollEngine } from './ScrollEngine';
import { AudioEngine } from './AudioEngine';
import { Router } from './Router';
import { Renderer } from '../webgl/Renderer';
import { FluidSim } from '../webgl/FluidSim';
import { PreloaderScene } from '../webgl/PreloaderScene';
import { HeroScene } from '../webgl/scenes/HeroScene';
import { WorkGridScene } from '../webgl/scenes/WorkGridScene';
import { CaseStudyScene } from '../webgl/scenes/CaseStudyScene';

/**
 * Main ENKHO Lusion-style Platform Lifecycle, ResizeObserver, Command Palette & RAF Coordinator.
 */
export class App {
  private input: InputManager;
  private scroll: ScrollEngine;
  private audio: AudioEngine;
  private renderer: Renderer | null = null;
  private fluid: FluidSim | null = null;
  private preloader: PreloaderScene;
  private heroScene: HeroScene | null = null;
  private workGridScene: WorkGridScene | null = null;
  private caseStudyScene: CaseStudyScene;
  private router: Router | null = null;

  private cursorEl: HTMLElement | null;
  private reducedMotionQuery: MediaQueryList;
  private reducedMotion = false;
  private rafId = 0;
  private lastTime = performance.now();

  constructor() {
    this.input = new InputManager();
    this.scroll = new ScrollEngine();
    this.audio = new AudioEngine();
    this.preloader = new PreloaderScene();
    this.caseStudyScene = new CaseStudyScene();
    this.cursorEl = document.getElementById('enkho-cursor');

    this.reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.reducedMotion = this.reducedMotionQuery.matches;
    this.reducedMotionQuery.addEventListener('change', (e) => {
      this.reducedMotion = e.matches;
      this.workGridScene?.bindDOMPlanes();
    });

    this.initWebGL();
    this.initUIInteractions();
    this.startLoop();
  }

  private initWebGL(): void {
    const canvas = document.getElementById('enkho-webgl-canvas') as HTMLCanvasElement | null;
    if (!canvas) return;

    try {
      this.renderer = new Renderer(canvas);
      this.fluid = new FluidSim();
      this.heroScene = new HeroScene();
      this.workGridScene = new WorkGridScene();

      this.renderer.scene.add(this.heroScene.group);
      this.renderer.scene.add(this.workGridScene.group);

      this.workGridScene.bindDOMPlanes();
      this.router = new Router(this.renderer, this.caseStudyScene, this.audio);

      // Warm up all shaders offscreen and trigger crisp reveal
      this.preloader.warmUpAndReveal(this.renderer.instance, this.renderer.scene, this.renderer.camera);

      const ro = new ResizeObserver(() => {
        this.renderer?.resize();
        this.scroll.recalculateBounds();
      });
      ro.observe(document.documentElement);
    } catch {
      // Graceful fallback if WebGL2 context is unavailable
      document.documentElement.dataset.appReady = 'true';
      document.documentElement.dataset.webglPlanes = 'native';
      const pre = document.getElementById('enkho-preloader');
      if (pre) pre.dataset.ready = 'true';
    }
  }

  private initUIInteractions(): void {
    // 1. Sound toggle with blur-masked label crossfade
    const soundBtn = document.getElementById('sound-toggle-btn');
    const soundLabel = document.getElementById('sound-toggle-label');
    const soundDot = document.getElementById('sound-toggle-dot');

    soundBtn?.addEventListener('click', async () => {
      soundLabel?.classList.add('is-transitioning');
      const active = await this.audio.toggle();
      soundBtn.setAttribute('aria-pressed', String(active));
      setTimeout(() => {
        if (soundLabel) soundLabel.textContent = active ? 'SOUND ON' : 'SOUND OFF';
        if (soundDot) soundDot.dataset.active = String(active);
        soundLabel?.classList.remove('is-transitioning');
      }, 90);
    });

    // 2. Tactile audio micro-cues on primary interactive buttons
    document.querySelectorAll<HTMLElement>('.js-tactile-btn').forEach((btn) => {
      btn.addEventListener('pointerdown', () => {
        this.audio.playMicroTick(740, 0.05);
      });
    });

    // 3. Magnetic micro-interactions (gated strictly to fine pointers & non-reduced motion)
    if (this.input.isFinePointer) {
      document.querySelectorAll<HTMLElement>('.js-magnetic').forEach((el) => {
        el.addEventListener('pointermove', (e: PointerEvent) => {
          if (this.reducedMotion) return;
          const rect = el.getBoundingClientRect();
          const dx = (e.clientX - (rect.left + rect.width * 0.5)) * 0.22;
          const dy = (e.clientY - (rect.top + rect.height * 0.5)) * 0.22;
          el.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
        });
        el.addEventListener('pointerleave', () => {
          el.style.transform = '';
        });
      });
    }

    // 4. Instant tooltips: skip delay + skip animation when moving across adjacent toolbar items
    let warmTooltipTimer = 0;
    let tooltipWarm = false;
    document.querySelectorAll<HTMLElement>('[data-tooltip]').forEach((trigger) => {
      const tip = trigger.querySelector<HTMLElement>('.enkho-tooltip');
      if (!tip) return;
      trigger.addEventListener('pointerenter', () => {
        clearTimeout(warmTooltipTimer);
        tip.dataset.instant = tooltipWarm ? 'true' : 'false';
        tip.dataset.open = 'true';
        tooltipWarm = true;
      });
      trigger.addEventListener('pointerleave', () => {
        tip.dataset.open = 'false';
        warmTooltipTimer = window.setTimeout(() => {
          tooltipWarm = false;
        }, 420);
      });
    });

    // 5. Duplicated clip-path tab bar for seamless architecture filter transitions
    const tabButtons = document.querySelectorAll<HTMLButtonElement>('[data-arch-tab]');
    const clipLayer = document.getElementById('arch-tabs-clip-layer');
    const tabPanels = document.querySelectorAll<HTMLElement>('[data-arch-panel]');

    const updateTabClip = (index: number, instant = false) => {
      const count = tabButtons.length || 3;
      const leftPct = (index / count) * 100;
      const rightPct = 100 - ((index + 1) / count) * 100;
      if (clipLayer) {
        clipLayer.style.transitionDuration = instant || this.reducedMotion ? '0ms' : '220ms';
        clipLayer.style.clipPath = `inset(0 ${rightPct.toFixed(2)}% 0 ${leftPct.toFixed(2)}% round 9999px)`;
      }
      tabButtons.forEach((b, i) => {
        b.setAttribute('aria-selected', String(i === index));
      });
      tabPanels.forEach((p, i) => {
        p.hidden = i !== index;
      });
    };

    tabButtons.forEach((btn, idx) => {
      btn.addEventListener('click', () => {
        this.audio.playMicroTick(680 + idx * 90, 0.05);
        updateTabClip(idx, false);
      });
      btn.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
          e.preventDefault();
          const next = (idx + (e.key === 'ArrowRight' ? 1 : -1) + tabButtons.length) % tabButtons.length;
          (tabButtons[next] as HTMLButtonElement).focus();
          // Keyboard-initiated tab switch: 0ms animation per Emil Kowalski rule!
          updateTabClip(next, true);
        }
      });
    });
    updateTabClip(0, true);

    // 6. Scroll-triggered clip-path reveals via IntersectionObserver
    const revealEls = document.querySelectorAll<HTMLElement>('.js-reveal');
    if ('IntersectionObserver' in window && !this.reducedMotion) {
      const io = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              (entry.target as HTMLElement).dataset.visible = 'true';
              io.unobserve(entry.target);
            }
          });
        },
        { rootMargin: '0px 0px -70px 0px', threshold: 0.08 }
      );
      revealEls.forEach((el) => io.observe(el));
    } else {
      revealEls.forEach((el) => {
        el.dataset.visible = 'true';
      });
    }

    // 7. Command Palette (Cmd+K / Ctrl+K) — ZERO animation (100+ times/day power-user rule!)
    const cmdModal = document.getElementById('enkho-cmd-palette');
    const cmdInput = document.getElementById('enkho-cmd-input') as HTMLInputElement | null;
    const cmdItems = document.querySelectorAll<HTMLElement>('[data-cmd-action]');

    const toggleCmd = (open: boolean) => {
      if (!cmdModal) return;
      cmdModal.hidden = !open;
      if (open) {
        if (cmdInput) {
          cmdInput.value = '';
          this.filterCmdItems('');
          cmdInput.focus();
        }
      }
    };

    window.addEventListener('keydown', (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        toggleCmd(Boolean(cmdModal?.hidden));
      } else if (e.key === 'Escape' && cmdModal && !cmdModal.hidden) {
        e.preventDefault();
        toggleCmd(false);
      }
    });

    document.getElementById('open-cmd-btn')?.addEventListener('click', () => toggleCmd(true));
    document.getElementById('close-cmd-backdrop')?.addEventListener('click', () => toggleCmd(false));

    cmdInput?.addEventListener('input', () => {
      this.filterCmdItems(cmdInput.value);
    });

    cmdItems.forEach((item) => {
      item.addEventListener('click', () => {
        const action = item.dataset.cmdAction;
        toggleCmd(false);
        if (!action) return;
        if (action.startsWith('case:')) {
          this.router?.openCaseStudy(action.slice(5), true);
        } else if (action.startsWith('scroll:')) {
          const target = document.getElementById(action.slice(7));
          target?.scrollIntoView({ behavior: 'auto' });
        } else if (action === 'toggle-sound') {
          soundBtn?.click();
        }
      });
    });

    // Custom cursor hover expansion on interactive targets
    if (this.input.isFinePointer && this.cursorEl) {
      document.addEventListener('mouseover', (e) => {
        const t = e.target as HTMLElement | null;
        const interactive = t?.closest('a, button, [data-case-slug], input');
        if (this.cursorEl) {
          this.cursorEl.dataset.hover = interactive ? 'true' : 'false';
        }
      });
    }
  }

  private filterCmdItems(query: string): void {
    const q = query.trim().toLowerCase();
    document.querySelectorAll<HTMLElement>('[data-cmd-action]').forEach((item) => {
      const text = (item.textContent || '').toLowerCase();
      item.hidden = q.length > 0 && !text.includes(q);
    });
  }

  private startLoop(): void {
    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
      this.lastTime = now;
      const elapsedSec = now * 0.001;

      this.input.update(dt, this.reducedMotion);
      this.scroll.update(dt, this.reducedMotion);
      this.audio.updateVelocity(
        Math.min(1, this.input.speed * 0.65 + Math.abs(this.scroll.normalizedVelocity))
      );

      // Update custom editorial crosshair cursor on GPU via transform only
      if (this.cursorEl && this.input.isFinePointer && !this.reducedMotion) {
        this.cursorEl.style.transform = `translate3d(${this.input.smoothPx.x.toFixed(1)}px, ${this.input.smoothPx.y.toFixed(1)}px, 0)`;
      }

      // Live HUD scroll telemetry readout (tabular-nums, zero layout shift)
      const velReadout = document.getElementById('hud-scroll-pct');
      if (velReadout) {
        velReadout.textContent = `${Math.round(this.scroll.progress * 100)}`.padStart(3, '0');
      }

      if (this.renderer && this.heroScene && this.workGridScene && this.fluid) {
        this.renderer.monitorPerformance(dt);

        const fluidTex = this.fluid.update(
          this.renderer.instance,
          this.input.smoothNDC,
          this.input.velocity,
          this.reducedMotion
        );

        this.caseStudyScene.update(dt, this.heroScene);

        this.heroScene.update(
          dt,
          elapsedSec,
          this.input.smoothNDC,
          this.input.velocity,
          this.scroll.progress,
          this.scroll.normalizedVelocity,
          fluidTex,
          {
            w: this.renderer.viewport.w * this.renderer.viewport.dpr,
            h: this.renderer.viewport.h * this.renderer.viewport.dpr,
          },
          this.reducedMotion
        );

        this.workGridScene.update(
          dt,
          elapsedSec,
          this.scroll.normalizedVelocity,
          this.renderer.camera,
          this.renderer.viewport,
          this.reducedMotion
        );

        this.renderer.render(elapsedSec);
      }

      this.rafId = requestAnimationFrame(tick);
    };

    this.rafId = requestAnimationFrame(tick);
  }

  public destroy(): void {
    cancelAnimationFrame(this.rafId);
    this.input.destroy();
    this.scroll.destroy();
    this.fluid?.dispose();
    this.heroScene?.dispose();
    this.workGridScene?.dispose();
    this.renderer?.dispose();
  }
}

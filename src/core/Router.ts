import type { CaseStudyScene } from '../webgl/scenes/CaseStudyScene';
import type { Renderer } from '../webgl/Renderer';
import type { AudioEngine } from './AudioEngine';

export interface CaseStudyDetail {
  slug: string;
  code: string;
  title: string;
  category: string;
  year: string;
  latency: string;
  throughput: string;
  summary: string;
  architecture: string[];
  videoSrc: string;
}

export const CASE_STUDIES: Record<string, CaseStudyDetail> = {
  'neural-telemetry': {
    slug: 'neural-telemetry',
    code: 'SYS // 01',
    title: 'Neural Telemetry Fabric',
    category: 'Autonomous Fleet Observability & Holographic Ops',
    year: '2026',
    latency: '0.42 ms',
    throughput: '1.84M msg/s',
    summary:
      'Real-time spatial observability plane correlating distributed GPU inference telemetry, anomaly prediction vectors, and self-healing circuit routing across multi-region clusters.',
    architecture: [
      'Zero-copy WebGPU / WebGL2 telemetry stream buffers with sub-millisecond frame pacing',
      'Predictive circuit breaker topology with automatic load shedding across 128 edge nodes',
      'Deterministic audit replay with cryptographic state checkpoints',
    ],
    videoSrc: '/assets/media/enkho-neural-telemetry.mp4',
  },
  'synaptic-core': {
    slug: 'synaptic-core',
    code: 'SYS // 02',
    title: 'Synaptic Core Engine',
    category: 'Multi-Agent Cognitive Reasoning & Memory Graph',
    year: '2026',
    latency: '11.8 ms',
    throughput: '99.994% SLA',
    summary:
      'Adaptive cognitive orchestration kernel uniting episodic vector memory, deterministic tool sandboxes, and real-time synaptic routing for mission-critical enterprise automation.',
    architecture: [
      'Hierarchical graph-attention memory fabric with bounded p99 retrieval latency',
      'Hardware-isolated execution enclaves with policy-verified action commits',
      'Live confidence calibration & human-in-the-loop escalation triggers',
    ],
    videoSrc: '/assets/media/enkho-synaptic-core.mp4',
  },
  'genesis-protocol': {
    slug: 'genesis-protocol',
    code: 'SYS // 03',
    title: 'Autonomous Genesis Protocol',
    category: 'Self-Optimizing Industrial & Enterprise Workflows',
    year: '2026',
    latency: '2.10 ms',
    throughput: '420x ROI',
    summary:
      'End-to-end autonomous workflow compiler that translates operational intent into resilient, self-tuning execution pipelines—automating today while innovating tomorrow.',
    architecture: [
      'Declarative intent-to-DAG synthesis with formal safety & schema invariants',
      'Continuous closed-loop latency and cost optimization across hybrid cloud runtimes',
      'Zero-downtime hot-swappable workflow stages with instant rollback',
    ],
    videoSrc: '/assets/media/enkho-hero-genesis.mp4',
  },
};

/**
 * Seamless DOM + 3D Scene Transition Controller (`Router`).
 * Zero hard cuts on pointer navigation; zero animation on keyboard-initiated actions (Escape / Cmd+K).
 */
export class Router {
  private drawerEl: HTMLElement | null;
  private backdropEl: HTMLElement | null;
  private activeSlug: string | null = null;
  private lastTriggerEl: HTMLElement | null = null;
  private wipeRaf = 0;

  // Touch drag-to-dismiss state (velocity-or-distance per Emil Kowalski / animate-expo)
  private dragStartY = 0;
  private dragStartTime = 0;
  private currentDragY = 0;
  private isDragging = false;
  private dragPointerId: number | null = null;

  constructor(
    private renderer: Renderer,
    private caseStudyScene: CaseStudyScene,
    private audio: AudioEngine
  ) {
    this.drawerEl = document.getElementById('case-study-drawer');
    this.backdropEl = document.getElementById('case-study-backdrop');
    this.bindEvents();
    this.syncFromUrl(true);
  }

  private bindEvents(): void {
    document.addEventListener('click', (e) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;

      const openTrigger = target.closest<HTMLElement>('[data-case-slug]');
      if (openTrigger) {
        e.preventDefault();
        const slug = openTrigger.dataset.caseSlug;
        if (slug) {
          this.lastTriggerEl = openTrigger;
          this.openCaseStudy(slug, false);
        }
        return;
      }

      const closeTrigger = target.closest<HTMLElement>('[data-close-case]');
      if (closeTrigger) {
        e.preventDefault();
        this.closeCaseStudy(false);
      }
    });

    // Hard Rule (emil-design-eng): NEVER animate keyboard-initiated actions!
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.activeSlug) {
        e.preventDefault();
        this.closeCaseStudy(true); // instant = true -> 0ms transition!
      }
    });

    window.addEventListener('popstate', () => {
      this.syncFromUrl(false);
    });

    this.bindSheetDragGesture();
  }

  private bindSheetDragGesture(): void {
    const handle = document.getElementById('case-study-drag-handle');
    if (!handle || !this.drawerEl) return;

    handle.addEventListener('pointerdown', (e: PointerEvent) => {
      if (this.isDragging) return;
      this.isDragging = true;
      this.dragPointerId = e.pointerId;
      handle.setPointerCapture(e.pointerId);
      this.dragStartY = e.clientY;
      this.dragStartTime = performance.now();
      this.currentDragY = 0;
      if (this.drawerEl) {
        this.drawerEl.style.transition = 'none';
      }
    });

    handle.addEventListener('pointermove', (e: PointerEvent) => {
      if (!this.isDragging || e.pointerId !== this.dragPointerId || !this.drawerEl) return;
      const rawDelta = e.clientY - this.dragStartY;
      // Rubber-band damping when pulling upward past natural top boundary
      const damped =
        rawDelta >= 0
          ? rawDelta
          : (rawDelta * 320 * 0.45) / (320 + 0.45 * Math.abs(rawDelta));
      this.currentDragY = damped;
      this.drawerEl.style.transform = `translateY(${damped.toFixed(1)}px)`;
    });

    const endDrag = (e: PointerEvent) => {
      if (!this.isDragging || e.pointerId !== this.dragPointerId || !this.drawerEl) return;
      this.isDragging = false;
      this.dragPointerId = null;

      const elapsed = Math.max(1, performance.now() - this.dragStartTime);
      const velocity = this.currentDragY / elapsed; // px/ms

      this.drawerEl.style.transition = '';
      this.drawerEl.style.transform = '';

      // Momentum-based dismissal: quick flick (velocity > 0.11 px/ms) or > 130px travel
      if (this.currentDragY > 130 || velocity > 0.11) {
        this.closeCaseStudy(false);
      }
    };

    handle.addEventListener('pointerup', endDrag);
    handle.addEventListener('pointercancel', endDrag);
  }

  private syncFromUrl(initial: boolean): void {
    const params = new URLSearchParams(window.location.search);
    const slug = params.get('case');
    if (slug && CASE_STUDIES[slug]) {
      this.openCaseStudy(slug, initial);
    } else if (this.activeSlug) {
      this.closeCaseStudy(initial);
    }
  }

  public openCaseStudy(slug: string, instant: boolean): void {
    const data = CASE_STUDIES[slug];
    if (!data || !this.drawerEl || !this.backdropEl) return;

    this.activeSlug = slug;
    this.populateDrawer(data);
    this.caseStudyScene.setCaseStudy(slug);

    const url = new URL(window.location.href);
    url.searchParams.set('case', slug);
    window.history.pushState({ case: slug }, '', url);

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const skipAnim = instant || reducedMotion;

    this.drawerEl.dataset.instant = skipAnim ? 'true' : 'false';
    this.backdropEl.dataset.instant = skipAnim ? 'true' : 'false';
    this.drawerEl.dataset.open = 'true';
    this.backdropEl.dataset.open = 'true';
    this.drawerEl.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';

    if (!skipAnim) {
      this.audio.playTransitionSweep(true);
      this.runShaderWipe(340);
    }

    const closeBtn = this.drawerEl.querySelector<HTMLElement>('[data-close-case]');
    closeBtn?.focus({ preventScroll: true });
  }

  public closeCaseStudy(instant: boolean): void {
    if (!this.drawerEl || !this.backdropEl) return;
    this.activeSlug = null;
    this.caseStudyScene.setCaseStudy(null);

    const url = new URL(window.location.href);
    url.searchParams.delete('case');
    window.history.pushState({}, '', url);

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const skipAnim = instant || reducedMotion;

    this.drawerEl.dataset.instant = skipAnim ? 'true' : 'false';
    this.backdropEl.dataset.instant = skipAnim ? 'true' : 'false';
    this.drawerEl.dataset.open = 'false';
    this.backdropEl.dataset.open = 'false';
    this.drawerEl.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';

    if (!skipAnim) {
      this.audio.playTransitionSweep(false);
    }

    this.lastTriggerEl?.focus({ preventScroll: true });
  }

  private runShaderWipe(durationMs: number): void {
    cancelAnimationFrame(this.wipeRaf);
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs);
      this.renderer.setTransitionProgress(t < 1 ? t : 0);
      if (t < 1) {
        this.wipeRaf = requestAnimationFrame(step);
      }
    };
    this.wipeRaf = requestAnimationFrame(step);
  }

  private populateDrawer(data: CaseStudyDetail): void {
    const set = (id: string, val: string) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };

    set('cs-code', data.code);
    set('cs-title', data.title);
    set('cs-category', data.category);
    set('cs-year', data.year);
    set('cs-latency', data.latency);
    set('cs-throughput', data.throughput);
    set('cs-summary', data.summary);

    const listEl = document.getElementById('cs-architecture');
    if (listEl) {
      listEl.replaceChildren(
        ...data.architecture.map((line, i) => {
          const li = document.createElement('li');
          li.className = 'flex items-start gap-3 text-sm text-slate-300 leading-relaxed';
          const badge = document.createElement('span');
          badge.className = 'font-mono text-xs text-cyan-400 mt-0.5 shrink-0 tabular-nums';
          badge.textContent = `0${i + 1}`;
          const text = document.createElement('span');
          text.className = 'min-w-0 break-words';
          text.textContent = line;
          li.append(badge, text);
          return li;
        })
      );
    }

    const videoEl = document.getElementById('cs-video') as HTMLVideoElement | null;
    if (videoEl && videoEl.getAttribute('src') !== data.videoSrc) {
      videoEl.src = data.videoSrc;
      videoEl.play().catch(() => {});
    }
  }
}

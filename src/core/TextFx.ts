import { animate, createLayout, scrambleText, splitText, stagger } from 'animejs';

/**
 * Rare, first-view editorial text reveals (marketing tier — each element plays once).
 *  - h2: scrambles in through a block-shade cursor (░▒▓█)
 *  - p : words rise out of a clip mask, 50ms stagger
 * Skipped entirely under prefers-reduced-motion (text stays static and readable).
 */
const EASE_OUT = 'cubicBezier(0.23, 1, 0.32, 1)'; // --ease-out

const SKIP_INSIDE = '#telemetry-scroll-viewport, #telemetry-empty-state, .js-project-card, [data-arch-panel], #case-study-drawer, #enkho-cmd-palette, #enkho-preloader';

function appReady(): Promise<void> {
  const root = document.documentElement;
  if (root.dataset.appReady === 'true') return Promise.resolve();
  return new Promise((resolve) => {
    const mo = new MutationObserver(() => {
      if (root.dataset.appReady === 'true') {
        mo.disconnect();
        resolve();
      }
    });
    mo.observe(root, { attributes: true, attributeFilter: ['data-app-ready'] });
  });
}

export function initTextFx(): void {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const headings = Array.from(document.querySelectorAll<HTMLElement>('main h2')).filter(
    (el) => !el.closest(SKIP_INSIDE)
  );
  const paragraphs = Array.from(document.querySelectorAll<HTMLElement>('main p')).filter(
    (el) => !el.closest(SKIP_INSIDE) && !el.classList.contains('font-mono') && (el.textContent || '').trim().length > 24
  );

  type Job = { el: HTMLElement; run: () => void };
  const jobs = new Map<Element, Job>();

  headings.forEach((el) => {
    const finalText = el.textContent || '';
    el.setAttribute('aria-label', finalText); // screen readers never hear the scramble
    el.style.minHeight = `${el.offsetHeight}px`; // scramble can't reflow the layout
    jobs.set(el, {
      el,
      run: () => {
        animate(el, {
          innerHTML: scrambleText({ cursor: '░▒▓█' }),
          duration: 700,
          ease: 'linear',
        });
      },
    });
  });

  paragraphs.forEach((el) => {
    const split = splitText(el, { words: { wrap: 'clip' }, accessible: true });
    // Hidden below the clip edge until its turn — no flash of final text
    (split.words as HTMLElement[]).forEach((w) => (w.style.transform = 'translateY(100%)'));
    jobs.set(el, {
      el,
      run: () => {
        animate(split.words, {
          y: ['100%', '0%'],
          delay: stagger(50),
          duration: 500,
          ease: EASE_OUT,
        });
      },
    });
  });

  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        io.unobserve(entry.target);
        const job = jobs.get(entry.target);
        if (job) appReady().then(job.run);
      });
    },
    { rootMargin: '0px 0px -12% 0px', threshold: 0.15 }
  );

  jobs.forEach((_, el) => io.observe(el));
}

/**
 * Morphs the 3 Flagship Video Cards between Grid and List layout via Anime.js `createLayout`.
 * Respects `prefers-reduced-motion` by toggling `.list` instantaneously without FLIP motion.
 */
export function initCardsLayout(): void {
  const toggleBtn = document.getElementById('systems-layout-toggle');
  const labelEl = document.getElementById('systems-layout-label');
  const cardsEl = document.querySelector<HTMLElement>('.cards');
  if (!toggleBtn || !cardsEl) return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const layout = createLayout('.cards', {
    duration: 900,
    ease: 'inOut(5)',
  });

  toggleBtn.addEventListener('click', () => {
    const applyToggle = (root: HTMLElement) => {
      const isList = root.classList.toggle('list');
      toggleBtn.setAttribute('aria-pressed', String(isList));
      if (labelEl) {
        labelEl.textContent = isList ? 'Grid View' : 'List View';
      }
    };

    if (reducedMotion.matches) {
      applyToggle(cardsEl);
      return;
    }

    layout.update(({ root }) => {
      applyToggle(root as HTMLElement);
    });
  });
}

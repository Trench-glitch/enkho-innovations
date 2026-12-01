import {
  DEMO_DATASET,
  WORST_CASE_DATASET,
  EMPTY_DATASET,
  ONE_DATASET,
  buildHugeDataset,
  type TelemetryDataset,
  type TelemetryNodeRecord,
} from '../data/fixtures';

type FixtureMode = TelemetryDataset['mode'];

const NUMBER_FMT = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });
const LATENCY_FMT = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const PLURAL_RULES = new Intl.PluralRules('en-US');

/** Grapheme-safe initials extractor (`Intl.Segmenter`) — handles ZWJ emoji, diacritics, 1-letter names, suffixes */
export function extractSafeInitials(rawName: string, fallbackEmail: string): string {
  const cleaned = (rawName || '').trim().replace(/\s+/g, ' ');
  const source = cleaned || (fallbackEmail || '?').trim();

  const words = source
    .split(' ')
    .filter((w) => w.length > 0 && !/^(II|III|IV|Jr\.?|Sr\.?)$/i.test(w));

  const firstGrapheme = (str: string): string => {
    if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
      const seg = new Intl.Segmenter('en', { granularity: 'grapheme' });
      const iter = seg.segment(str)[Symbol.iterator]();
      const first = iter.next();
      return first.done ? '' : first.value.segment;
    }
    return Array.from(str)[0] || '';
  };

  if (words.length === 0) return '?';
  if (words.length === 1) return firstGrapheme(words[0]).toUpperCase();

  const a = firstGrapheme(words[0]);
  const b = firstGrapheme(words[words.length - 1]);
  // If first token is an emoji grapheme, return just the emoji cleanly without appending letter
  if (/\p{Extended_Pictographic}/u.test(a)) {
    return a;
  }
  return `${a}${b}`.toUpperCase();
}

export function formatClusterCount(count: number): string {
  const safe = Number.isFinite(count) ? Math.max(0, Math.round(count)) : 0;
  const formatted = NUMBER_FMT.format(safe);
  const rule = PLURAL_RULES.select(safe);
  const noun = rule === 'one' ? 'active cluster' : 'active clusters';
  return `${formatted} ${noun}`;
}

export function formatNodeCount(count: number): string {
  const safe = Number.isFinite(count) ? Math.max(0, Math.round(count)) : 0;
  const formatted = NUMBER_FMT.format(safe);
  const rule = PLURAL_RULES.select(safe);
  const noun = rule === 'one' ? 'telemetry node' : 'telemetry nodes';
  return `${formatted} ${noun}`;
}

/**
 * Renders the Telemetry Registry with lightweight windowed virtualization for 1,000+ rows
 * and wires the dev-only Break-UI dataset toggle (`?data=demo|worst|empty|one|huge`).
 */
export class BreakUIManager {
  private currentDataset: TelemetryDataset = DEMO_DATASET;
  private hugeCache: TelemetryDataset | null = null;

  private viewportEl: HTMLElement | null;
  private spacerEl: HTMLElement | null;
  private rowsHostEl: HTMLElement | null;
  private emptyStateEl: HTMLElement | null;
  private clusterTitleEl: HTMLElement | null;
  private clusterCountBadgeEl: HTMLElement | null;
  private nodeCountLabelEl: HTMLElement | null;
  private uptimeValueEl: HTMLElement | null;
  private toggleRootEl: HTMLElement | null;

  private readonly ROW_HEIGHT = 108;
  private readonly OVERSCAN = 6;

  constructor() {
    this.viewportEl = document.getElementById('telemetry-scroll-viewport');
    this.spacerEl = document.getElementById('telemetry-virtual-spacer');
    this.rowsHostEl = document.getElementById('telemetry-rows-host');
    this.emptyStateEl = document.getElementById('telemetry-empty-state');
    this.clusterTitleEl = document.getElementById('telemetry-cluster-title');
    this.clusterCountBadgeEl = document.getElementById('telemetry-cluster-count');
    this.nodeCountLabelEl = document.getElementById('telemetry-node-count');
    this.uptimeValueEl = document.getElementById('telemetry-uptime-val');
    this.toggleRootEl = document.getElementById('break-ui-dev-toggle');

    this.initFromUrl();
    this.bindEvents();
  }

  private initFromUrl(): void {
    const params = new URLSearchParams(window.location.search);
    const dataParam = params.get('data') as FixtureMode | null;

    // Show toggle in DEV mode or whenever `?data=` is explicitly inspected
    if (this.toggleRootEl && (import.meta.env.DEV || dataParam !== null)) {
      this.toggleRootEl.hidden = false;
    }

    if (dataParam && ['demo', 'worst', 'empty', 'one', 'huge'].includes(dataParam)) {
      this.setMode(dataParam, false);
    } else {
      this.setMode('demo', false);
    }
  }

  private bindEvents(): void {
    this.viewportEl?.addEventListener(
      'scroll',
      () => {
        this.renderVisibleWindow();
      },
      { passive: true }
    );

    window.addEventListener('resize', () => {
      this.renderVisibleWindow();
    });

    this.toggleRootEl?.querySelectorAll<HTMLButtonElement>('[data-fixture-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.fixtureMode as FixtureMode | undefined;
        if (mode) {
          // Instant switch, zero animation on content per /break-ui Phase 3!
          this.setMode(mode, true);
        }
      });
    });
  }

  public setMode(mode: FixtureMode, updateUrl: boolean): void {
    if (mode === 'worst') {
      this.currentDataset = WORST_CASE_DATASET;
    } else if (mode === 'empty') {
      this.currentDataset = EMPTY_DATASET;
    } else if (mode === 'one') {
      this.currentDataset = ONE_DATASET;
    } else if (mode === 'huge') {
      if (!this.hugeCache) this.hugeCache = buildHugeDataset(1284);
      this.currentDataset = this.hugeCache;
    } else {
      this.currentDataset = DEMO_DATASET;
    }

    if (updateUrl) {
      const url = new URL(window.location.href);
      if (mode === 'demo' && !import.meta.env.DEV) {
        url.searchParams.delete('data');
      } else {
        url.searchParams.set('data', mode);
      }
      window.history.replaceState({}, '', url);
    }

    // Update toggle active pill state
    this.toggleRootEl?.querySelectorAll<HTMLButtonElement>('[data-fixture-mode]').forEach((btn) => {
      const active = btn.dataset.fixtureMode === mode;
      btn.setAttribute('aria-pressed', String(active));
      btn.dataset.active = String(active);
    });

    // Update header metrics safely
    if (this.clusterTitleEl) {
      this.clusterTitleEl.textContent = this.currentDataset.clusterLabel;
      this.clusterTitleEl.title = this.currentDataset.clusterLabel;
    }
    if (this.clusterCountBadgeEl) {
      this.clusterCountBadgeEl.textContent = formatClusterCount(
        this.currentDataset.activeClusterCount
      );
    }
    if (this.nodeCountLabelEl) {
      this.nodeCountLabelEl.textContent = formatNodeCount(this.currentDataset.nodes.length);
    }
    if (this.uptimeValueEl) {
      const clampedUptime = Math.min(100, Math.max(0, this.currentDataset.uptimePercent));
      this.uptimeValueEl.textContent = `${LATENCY_FMT.format(clampedUptime)}%`;
    }

    if (this.viewportEl) {
      this.viewportEl.scrollTop = 0;
    }

    const isEmpty = this.currentDataset.nodes.length === 0;
    if (this.emptyStateEl) this.emptyStateEl.hidden = !isEmpty;
    if (this.viewportEl) this.viewportEl.hidden = isEmpty;

    if (!isEmpty) {
      this.renderVisibleWindow();
    }
  }

  private renderVisibleWindow(): void {
    if (!this.viewportEl || !this.spacerEl || !this.rowsHostEl) return;
    const nodes = this.currentDataset.nodes;
    const total = nodes.length;

    const isVirtualized = total > 25;
    if (!isVirtualized) {
      this.spacerEl.style.height = 'auto';
      this.rowsHostEl.style.transform = 'none';
      this.rowsHostEl.style.position = 'static';
      this.rowsHostEl.replaceChildren(...nodes.map((n, i) => this.buildRowElement(n, i)));
      return;
    }

    // Windowed Virtualization for 1,000+ unpaginated rows
    const totalHeight = total * this.ROW_HEIGHT;
    this.spacerEl.style.height = `${totalHeight}px`;
    this.rowsHostEl.style.position = 'absolute';
    this.rowsHostEl.style.top = '0';
    this.rowsHostEl.style.left = '0';
    this.rowsHostEl.style.right = '0';

    const scrollTop = this.viewportEl.scrollTop;
    const viewHeight = this.viewportEl.clientHeight || 460;

    const startIdx = Math.max(0, Math.floor(scrollTop / this.ROW_HEIGHT) - this.OVERSCAN);
    const endIdx = Math.min(
      total,
      Math.ceil((scrollTop + viewHeight) / this.ROW_HEIGHT) + this.OVERSCAN
    );

    this.rowsHostEl.style.transform = `translate3d(0, ${startIdx * this.ROW_HEIGHT}px, 0)`;

    const slice = nodes.slice(startIdx, endIdx);
    this.rowsHostEl.replaceChildren(
      ...slice.map((n, idx) => this.buildRowElement(n, startIdx + idx, true))
    );
  }

  private buildRowElement(
    node: TelemetryNodeRecord,
    index: number,
    fixedVirtualHeight = false
  ): HTMLElement {
    const row = document.createElement('article');
    row.className =
      'group flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 px-4 py-3.5 border-b border-slate-800/70 hover:bg-slate-900/45 transition-colors';
    if (fixedVirtualHeight) {
      row.style.height = `${this.ROW_HEIGHT}px`;
      row.classList.add('overflow-hidden');
    }

    // Left group: shrink-0 Avatar + min-w-0 Text Column
    const left = document.createElement('div');
    left.className = 'flex items-start gap-3.5 min-w-0 flex-1 w-full';

    const avatarBox = document.createElement('div');
    avatarBox.className =
      'w-10 h-10 rounded-full bg-sky-950/90 border border-cyan-400/30 flex items-center justify-center text-xs font-semibold text-cyan-200 shrink-0 overflow-hidden select-none mt-0.5';

    const initials = extractSafeInitials(node.operatorName, node.operatorEmail);

    if (node.avatarUrl) {
      const img = document.createElement('img');
      img.src = node.avatarUrl;
      img.alt = '';
      img.className = 'w-full h-full object-cover';
      img.onerror = () => {
        avatarBox.textContent = initials;
      };
      avatarBox.appendChild(img);
    } else {
      avatarBox.textContent = initials;
    }

    const textCol = document.createElement('div');
    textCol.className = 'min-w-0 flex-1 space-y-0.5';

    // Top row: Operator Name (dir="auto", wraps cleanly up to 2 lines, loosening line-height for diacritics) + Region code
    const nameLine = document.createElement('div');
    nameLine.className = 'flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0';

    const nameEl = document.createElement('h4');
    nameEl.dir = 'auto';
    nameEl.className =
      'text-sm font-medium text-slate-100 leading-normal break-words line-clamp-2 min-w-0';
    const safeName = (node.operatorName || '').trim() || node.operatorEmail;
    nameEl.textContent = safeName;
    nameEl.title = safeName;

    const regionChip = document.createElement('span');
    regionChip.className =
      'font-mono text-[11px] text-cyan-300/85 bg-cyan-950/50 border border-cyan-500/20 rounded px-1.5 py-0.5 max-w-[200px] truncate shrink-0';
    regionChip.textContent = node.clusterRegion;
    regionChip.title = node.clusterRegion;

    nameLine.append(nameEl, regionChip);
    textCol.appendChild(nameLine);

    // Optional Role — omitted cleanly when blank/missing (no orphaned dash!)
    const cleanRole = (node.roleTitle || '').trim();
    if (cleanRole.length > 0) {
      const roleEl = document.createElement('p');
      roleEl.dir = 'auto';
      roleEl.className = 'text-xs text-slate-400 leading-normal truncate';
      roleEl.textContent = cleanRole;
      roleEl.title = cleanRole;
      textCol.appendChild(roleEl);
    }

    // Email + Tag Overflow (+N badge so 8+ tags never turn into a multi-line wall)
    const metaLine = document.createElement('div');
    metaLine.className = 'flex flex-wrap items-center gap-x-2.5 gap-y-1 min-w-0 pt-0.5';

    const emailEl = document.createElement('span');
    emailEl.className = 'font-mono text-[11px] text-slate-400/90 [overflow-wrap:anywhere] line-clamp-1';
    emailEl.textContent = node.operatorEmail;
    emailEl.title = node.operatorEmail;
    metaLine.appendChild(emailEl);

    if (node.tags && node.tags.length > 0) {
      const visibleTags = node.tags.slice(0, 2);
      visibleTags.forEach((tag) => {
        const tagSpan = document.createElement('span');
        tagSpan.className =
          'text-[10px] font-mono text-slate-300 bg-slate-800/80 rounded px-1.5 py-0.5 max-w-[150px] truncate shrink-0';
        tagSpan.textContent = `#${tag}`;
        tagSpan.title = tag;
        metaLine.appendChild(tagSpan);
      });
      if (node.tags.length > 2) {
        const overflowBadge = document.createElement('span');
        overflowBadge.className =
          'text-[10px] font-mono text-cyan-300 bg-cyan-950/70 border border-cyan-500/25 rounded px-1.5 py-0.5 shrink-0 tabular-nums';
        overflowBadge.textContent = `+${node.tags.length - 2}`;
        overflowBadge.title = node.tags.slice(2).join(', ');
        metaLine.appendChild(overflowBadge);
      }
    }

    textCol.appendChild(metaLine);
    left.append(avatarBox, textCol);

    // Right group: shrink-0 Status Badge + Tabular-Nums RPS & Latency (never truncated!)
    const right = document.createElement('div');
    right.className =
      'flex items-center justify-between sm:justify-end gap-3 shrink-0 w-full sm:w-auto pl-[54px] sm:pl-0';

    const statusStyles: Record<TelemetryNodeRecord['status'], string> = {
      active: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30',
      calibrating: 'bg-sky-500/10 text-sky-300 border-sky-500/30',
      invited: 'bg-amber-500/10 text-amber-300 border-amber-500/30',
      expired: 'bg-rose-500/10 text-rose-300 border-rose-500/30',
    };

    const badge = document.createElement('span');
    badge.className = `text-[11px] font-medium px-2.5 py-0.5 rounded-full border whitespace-nowrap shrink-0 max-w-[190px] truncate ${statusStyles[node.status]}`;
    badge.textContent = node.statusLabel;
    badge.title = node.statusLabel;

    const metrics = document.createElement('div');
    metrics.className = 'text-right font-mono tabular-nums shrink-0 min-w-[104px]';

    const rpsVal = Number.isFinite(node.throughputRps) ? node.throughputRps : 0;
    const latVal = Number.isFinite(node.latencyMs) ? node.latencyMs : 0;

    const rpsEl = document.createElement('div');
    rpsEl.className = 'text-xs text-slate-200';
    rpsEl.textContent = `${NUMBER_FMT.format(rpsVal)} rps`;

    const latEl = document.createElement('div');
    latEl.className = 'text-[11px] text-cyan-400/85';
    latEl.textContent = `${LATENCY_FMT.format(latVal)} ms · #${index + 1}`;

    metrics.append(rpsEl, latEl);
    right.append(badge, metrics);

    row.append(left, right);
    return row;
  }
}

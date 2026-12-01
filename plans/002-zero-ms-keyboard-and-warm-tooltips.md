# 002 — Guarantee 0ms keyboard actions and instant warm tooltips

- **Status**: DONE
- **Commit**: `61befbc`
- **Severity**: HIGH
- **Category**: Purpose, frequency & origin
- **Estimated scope**: 3 files (`src/core/App.ts`, `src/core/Router.ts`, `src/styles/global.css`)

## Problem

Keyboard-initiated actions (`Cmd+K` / `Ctrl+K` command palette, `Escape` dismissal, and `ArrowLeft` / `ArrowRight` tab switching) are high-frequency power-user actions (100+ times/day). Animating them introduces perceived latency. Furthermore, adjacent toolbar tooltips must skip both hover delay and scale transition once the first tooltip is warm.

```ts
/* src/core/Router.ts:100 — verified keyboard bypass */
if (e.key === 'Escape' && this.activeSlug) {
  e.preventDefault();
  this.closeCaseStudy(true); // instant = true -> 0ms transition!
}
```

## Target

1. `Cmd+K` / `Ctrl+K` toggles `#enkho-cmd-palette` via `hidden` attribute with `0ms` animation (`src/core/App.ts:183-199`).
2. `Escape` closes `#case-study-drawer` with `data-instant="true"` (`transition-duration: 0ms !important`).
3. `.enkho-tooltip` scales from `var(--transform-origin)` (`top center`) starting at `scale(0.96)` + `opacity: 0` in `140ms cubic-bezier(0.23, 1, 0.32, 1)` after a `240ms` initial delay, and switches to `0ms` duration + `0ms` delay (`data-instant="true"`) when moving across adjacent header buttons within `420ms`.

## Repo conventions to follow

- Tooltip state attributes (`data-open`, `data-instant`) are managed in `src/core/App.ts:116-132` and styled in `src/styles/global.css:101-123`.

## Steps

1. Verify `#enkho-cmd-palette` in `src/components/CommandPalette.astro` has zero CSS entrance/exit transitions.
2. Verify `ArrowLeft` / `ArrowRight` on `[data-arch-tab]` calls `updateTabClip(next, true)` (`0ms` clip-path duration).
3. Verify `.enkho-tooltip[data-instant="true"]` sets `transition-duration: 0ms` and `transition-delay: 0ms`.

## Boundaries

- Do NOT remove pointer-triggered transitions on `#case-study-drawer` or `[data-arch-tab]`.
- Do NOT add npm packages.

## Verification

- **Mechanical**: `npm run build` succeeds with zero TypeScript or Astro warnings.
- **Feel check**:
  - Press `Ctrl+K` / `Cmd+K` repeatedly: palette appears and disappears on the exact keypress frame.
  - Hover `INDEX ⌘K` until tooltip opens, then slide cursor immediately onto `SOUND OFF`: second tooltip opens instantaneously with zero animation.
- **Done when**: All keyboard actions execute in `0ms` and warm tooltips skip delay and transition.

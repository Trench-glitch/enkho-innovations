# 003 — Asymmetric sheet choreography, velocity dismissal & reduced motion

- **Status**: DONE
- **Commit**: `61befbc`
- **Severity**: MEDIUM
- **Category**: Interruptibility & accessibility
- **Estimated scope**: 2 files (`src/core/Router.ts`, `src/styles/global.css`)

## Problem

Sheets and drawers feel heavy if dismissal requires dragging past 50% height, jarring if upward drag hits a hard stop, sluggish if exit uses the same duration as entry, and motion-sickening if spatial transforms run when `prefers-reduced-motion: reduce` is enabled.

```ts
/* src/core/Router.ts:146-149 — verified momentum & threshold dismissal */
const elapsed = Math.max(1, performance.now() - this.dragStartTime);
const velocity = this.currentDragY / elapsed; // px/ms
if (this.currentDragY > 130 || velocity > 0.11) {
  this.closeCaseStudy(false);
}
```

## Target

- **Asymmetric enter/exit**: `#case-study-drawer` enters over `320ms cubic-bezier(0.32, 0.72, 0, 1)` (`--ease-drawer`) and exits ~34% faster over `210ms cubic-bezier(0.23, 1, 0.32, 1)` (`--ease-out`).
- **Boundary rubber-banding**: Upward drag past `0px` applies hyperbolic damping `(rawDelta * 320 * 0.45) / (320 + 0.45 * Math.abs(rawDelta))`.
- **Hover gating & reduced motion**: Hover transforms live inside `@media (hover: hover) and (pointer: fine)` and `@media (prefers-reduced-motion: reduce)` drops spatial transforms while keeping `180ms ease` opacity comprehension.

## Repo conventions to follow

- Sheet styles live in `src/styles/global.css:166-205`.
- Pointer capture & single-pointer lock (`dragPointerId`) live in `src/core/Router.ts:110-156`.

## Steps

1. Confirm `#case-study-drag-handle` captures pointer events (`setPointerCapture`) and ignores secondary touch points (`dragPointerId`).
2. Confirm `@media (hover: hover) and (pointer: fine)` wraps `.enkho-card-hover:hover` and `#enkho-cursor`.
3. Confirm `@media (prefers-reduced-motion: reduce)` disables WebGL fluid/mesh warp (`App.ts` + `WorkGridScene.ts`) and CSS transforms while retaining opacity transitions.

## Boundaries

- Do NOT animate `height` or CSS custom properties on parent containers during drag; mutate `drawerEl.style.transform` directly.

## Verification

- **Mechanical**: `npm run build` exits with `0`.
- **Feel check**:
  - Open any Case Study (`Inspect 3D Spec`), flick the grabber handle downward quickly over ~30px: sheet dismisses immediately via velocity (`> 0.11 px/ms`).
  - Toggle `Emulate CSS media feature prefers-reduced-motion: reduce` in DevTools Rendering panel: verify WebGL planes switch to crisp static video and sheet crossfades cleanly without sliding.
- **Done when**: Sheet drag, velocity flick, hover media query, and reduced-motion behaviors all pass visual inspection.

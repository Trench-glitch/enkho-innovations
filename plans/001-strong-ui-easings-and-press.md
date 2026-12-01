# 001 — Enforce custom strong easing curves and 140ms press feedback

- **Status**: DONE
- **Commit**: `61befbc`
- **Severity**: HIGH
- **Category**: Easing, duration & physicality
- **Estimated scope**: 2 files (`src/styles/global.css`, `src/pages/index.astro`)

## Problem

Built-in CSS `ease` / `ease-in` curves feel sluggish on interactive UI controls, and buttons without subtle `:active` scale feedback feel unresponsive to touch and pointer presses. Additionally, elements entering from `scale(0)` look unnatural.

```css
/* src/styles/global.css:11 — verified implementation */
--ease-out: cubic-bezier(0.23, 1, 0.32, 1);
--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1);
--ease-drawer: cubic-bezier(0.32, 0.72, 0, 1);
```

## Target

Every interactive control uses `.enkho-pressable` with explicit GPU-friendly properties (`transform`, `background-color`, `border-color`, `color`), a `140ms` `--ease-out` press response to `scale(0.97)`, and entry states starting at `scale(0.96–0.985)` + `opacity: 0`:

```css
.enkho-pressable {
  touch-action: manipulation;
  user-select: none;
  transition:
    transform 140ms cubic-bezier(0.23, 1, 0.32, 1),
    background-color 200ms ease,
    border-color 200ms ease,
    color 200ms ease;
}

.enkho-pressable:active {
  transform: scale(0.97);
}
```

## Repo conventions to follow

- Shared motion tokens live in `:root` inside `src/styles/global.css:10-19`.
- Exemplar: `src/components/Header.astro:9` applies `.enkho-pressable` with `min-h-11` (44px touch target).

## Steps

1. Confirm `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)`, `--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1)`, and `--ease-drawer: cubic-bezier(0.32, 0.72, 0, 1)` are defined in `src/styles/global.css`.
2. Ensure zero occurrences of `transition: all`, `ease-in` (alone), or `scale(0)` exist in `src/`.
3. Verify `.enkho-stagger-item` uses `30–80ms` stagger (`0ms`, `50ms`, `100ms`, `150ms`) without blocking pointer interaction.

## Boundaries

- Do NOT modify WebGL shader physics in `src/shaders/`.
- Do NOT add external animation libraries.

## Verification

- **Mechanical**: `npm run build` exits with code `0`.
- **Feel check**:
  - Press and release any header pill or CTA button; confirm immediate `scale(0.97)` depression within `140ms` and clean release.
  - Set Chrome DevTools Animations panel to `10%` speed and verify hero stagger enters from `scale(0.985)` + `translateY(10px)` with zero layout shift.
- **Done when**: All interactive controls exhibit crisp `scale(0.97)` active feedback and zero `transition: all` rules exist.

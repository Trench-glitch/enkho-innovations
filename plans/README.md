# ENKHO Platform — Animation Audit & Execution Plans

Stamped against commit `61befbc` and verified to Emil Kowalski's design engineering standards (`improve-animations` + `emil-design-eng`).

| Plan | Title | Severity | Category | Status |
| --- | --- | --- | --- | --- |
| [001](./001-strong-ui-easings-and-press.md) | Enforce custom strong easing curves and 140ms press feedback | HIGH | Easing, duration & physicality | DONE |
| [002](./002-zero-ms-keyboard-and-warm-tooltips.md) | Guarantee 0ms keyboard actions and instant warm tooltips | HIGH | Purpose, frequency & origin | DONE |
| [003](./003-sheet-velocity-handoff-and-reduced-motion.md) | Asymmetric sheet choreography, velocity dismissal & reduced motion | MEDIUM | Interruptibility & accessibility | DONE |

## Recommended Execution Order

1. **001** — Establishes global CSS tokens (`--ease-out`, `--ease-in-out`, `--ease-drawer`), eliminates any generic `transition: all` or `scale(0)`, and enforces `scale(0.97)` tactile press feedback across all interactive controls.
2. **002** — Depends on token baseline in `001`; ensures `Cmd+K`, `Escape`, and arrow-key tab navigation execute in `0ms`, and toolbar tooltips skip delay + transition once warm.
3. **003** — Verifies asymmetric enter/exit sheet curves, `velocity > 0.11` momentum dismissal with upward rubber-banding, fine-pointer hover gating, and `prefers-reduced-motion: reduce` compliance.

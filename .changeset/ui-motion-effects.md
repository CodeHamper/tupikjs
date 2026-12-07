---
'@tupik/ui-motion': patch
---

New effects, all opt-in and off under reduced motion: pointer spotlight (`.motion-spotlight`), a border that lights up near the pointer (`.motion-glow`), focus cards (`.motion-focus`), a magnetic wrapper (`.motion-magnetic`), an odometer (`data-odometer`), a sliding indicator for tabs, pill tabs and the segmented control (`.motion-indicator`), word reveal with blur (`data-motion-text="blur"`), parallax columns driven by the scroll (`.motion-columns`) and animated icons (`.motion-icon-ring`, `-spin`, `-bounce`, `-nudge`, `-draw`). Pointer effects only run with a mouse or pen, through one delegated listener. The script gains `TupikMotion.use(plugin)`, and the first `init()` now runs after the whole file has loaded.

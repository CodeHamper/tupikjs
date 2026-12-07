# @tupik/ui-blocks

## 0.1.2

### Patch Changes

- dfb68d1: The login template fills the screen: the brand panel runs the full height with the quote, ratings and numbers, the form shows the brand on small screens, and the password label sits opposite its "forgot" link. The blog post header and the auth card, not-found and featured testimonial blocks wrap `container-narrow` in `container`, so their text no longer touches the left edge.

## 0.1.1

No changes in this release.

## 0.1.0

### Minor Changes

- 26eb247: Tupik UI, first release: `@tupik/ui` (tokens, components, layout and utilities in one CSS file, with an optional script), `@tupik/ui-motion` (entrances, stagger, scroll and micro animations), `@tupik/ui-charts` (SVG charts as a web component), `@tupik/ui-icons` (stroke icon sprite) and `@tupik/ui-blocks` (ready sections and page templates). Docs at https://tupik.org/ui/.
- 26eb247: Deduplication (redesign Task 7): motion has a single owner and marketing patterns have a single home. Hard removals at `0.0.0`, no compatibility aliases (author decision).
  
  `@tupik/ui` removals:
  
  - `marketing.css` left the package (`hero`, `hero-*`, `display`, `headline`, `lead`, `eyebrow`, `title`, `pill`, `section-header*`, `bento*`, `feature*`, `check-list`, `price-*`, `testimonial`, `stars`, `metric`, `cta-band*`, `footer*`, `logo-cloud`, `screenshot`, `browser-bar`, `text-gradient`, `text-highlight` are gone from `dist/ui.css` and `dist/classes.txt`). The `.prose .lead` rule and the `.cta-band` inverse-token overrides moved with them, rules unchanged.
  - `.reveal` is gone (CSS and the `IntersectionObserver` block in `ui.js`): entrances belong to `@tupik/ui-motion` via `data-motion` (for example `data-motion="fade-up"`). Migration: delete the `reveal` class and add `data-motion`; content stays visible without JavaScript and under `prefers-reduced-motion`, as before.
  - `.card-spotlight` is gone (`effects.css` and the pointermove block in `ui.js`), with no replacement: use the remaining effects (`border-beam`, `surface-glass`, `bg-*`) at most one per area.
  
  `@tupik/ui-blocks` is now the single home of those patterns: the moved stylesheet ships as `dist/blocks.css` (export `@tupik/ui-blocks/css`, class list in `dist/classes.txt`). Load it after `ui.css`:
  
  ```html
  <link rel="stylesheet" href="https://tupik.org/ui/assets/ui.css">
  <link rel="stylesheet" href="https://tupik.org/ui/assets/blocks.css">
  ```
  
  The block/template validator now also rejects, citing file and class, any class that is not in `@tupik/ui` `dist/classes.txt`, `@tupik/ui-motion`, `@tupik/ui-charts` or this package's `src/blocks.css`.

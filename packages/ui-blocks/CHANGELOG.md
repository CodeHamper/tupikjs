# @tupik/ui-blocks

## 0.14.1

No changes in this release.

## 0.14.0

No changes in this release.

## 0.13.0

No changes in this release.

## 0.12.0

No changes in this release.

## 0.11.0

No changes in this release.

## 0.10.0

No changes in this release.

## 0.9.2

No changes in this release.

## 0.9.1

No changes in this release.

## 0.9.0

No changes in this release.

## 0.8.0

No changes in this release.

## 0.7.2

### Patch Changes

- d1e30cf: `import '@tupik/ui/css'` compiles with TypeScript 6 and 7, which refuse a side-effect import of a file without types (TS2882).
  Every CSS entry of these packages now has a type. The CSS files and their paths are the same.

## 0.7.1

### Patch Changes

- ac324a1: READMEs checked against the code. `@tupik/ui`: the plain page example uses only classes of the package. `@tupik/ui-charts`:
  `legend`, `label`, `value` and `values` are described as they work, and the accessible name comes from the `<caption>` of
  the table. `@tupik/ui-blocks`: the extra files that the landing and dashboard templates load. No code changed.

## 0.7.0

### Minor Changes

- 216ba95: App templates that work on phones, and three new blocks with the components of Tupik UI 0.6.
  
  - **Templates** (`dashboard`, `inbox`, `account`, `settings`, in English and Portuguese): the "Open menu" button did nothing, and `settings` had none. It now opens a drawer from the start side with the same links as the sidebar. `dashboard` gets a command palette (Ctrl K) in place of a search box with a `/` shortcut that did not exist, and "New invoice" opens a form with a customer combobox and a date field. In `inbox`, the list and the conversation are resizable panes and Enter sends the message.
  - **New blocks**: `testimonials-carousel`, `file-browser` (a tree beside the detail, with a divider) and `refreshing` (a list covered by `loading-overlay` while new data arrives). There are now 50 blocks.
  - **Changed blocks**: `navbar-search` opens a command palette, `table-filters` has a bottom sheet with dates and city, `chat-thread` uses `composer`.
  - **Accessibility**: tables that scroll sideways take the focus and have a name, the sidebar sections and the announcement bar have names, and the names in `logo-cloud` reach 4.5:1 (the class loses its `opacity`).
  
  Pages that copied `navbar-search` or an app template keep working. To update one, copy the new markup, including the `<dialog>` elements at the end.

## 0.6.1

No changes in this release.

## 0.6.0

No changes in this release.

## 0.5.0

### Patch Changes

- ffc0d09: Subtle text on the inverse surfaces (hero, banners, footers, the call-to-action band) is 60% of the inverse text colour instead of 55%. In the dark theme the 55% value gave 4.35:1 for captions, under the 4.5:1 for text; 60% gives 5.2:1.

## 0.4.0

No changes in this release.

## 0.3.0

No changes in this release.

## 0.2.0

No changes in this release.

## 0.1.8

No changes in this release.

## 0.1.7

### Patch Changes

- 639f54a: A testimonial inside a `.card` gets the card padding, so the quote no longer touches the border.

## 0.1.6

### Patch Changes

- 1a3585b: `@tupik/ui-blocks` and `@tupik/ui-charts` now publish minified CSS (`dist/blocks.min.css` and `dist/charts.min.css`, exported as `./min`), with a licence banner. The four UI packages share one CSS minifier that keeps quoted strings and licence comments intact.

## 0.1.5

No changes in this release.

## 0.1.4

No changes in this release.

## 0.1.3

### Patch Changes

- ec62dab: App blocks and templates. New blocks: verify code, forgot password, check your email and two-step verification (auth); account menu, active sessions and organization switcher (account); activity feed, message thread and notification center (activity); kanban board and table with filters (data); hold to confirm, undo after delete and file upload (interactions). The sign-up card now has a show/hide password. New templates in English and Portuguese: `account.html` (profile, security with sessions and password, notifications), `verify.html` (code screen next to the login) and `inbox.html` (messages and notifications). New app patterns in `dist/blocks.css` (`src/app.css`): `kanban`, `chat`, `notification-list`, `feed`, `hold-confirm` and `undo-timer`, all with tokens only and reduced-motion support. The settings template now has real Company and Billing panels behind its tabs, and the inbox shows the conversation list above the thread on small screens (`inbox-list`). `hold-confirm` also fills while `data-holding` is set, so the app can wire Enter. The validator now also rejects a repeated `id`, any `for`, `aria-controls`, `aria-labelledby`, `aria-describedby` or `href="#id"` that points at no element, `aria-label` on a `div` or `span` without a role, `<style>` elements and named colors, and it reads single-quoted attributes.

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

# @tupik/ui

## 0.5.0

### Minor Changes

- ffc0d09: New CSS entries per group: `@tupik/ui/css/base`, `actions`, `forms`, `navigation`, `overlays`, `data`, `chat`, `effects` and `utilities`, each also as `/min`. A page loads only the groups it uses; every entry declares the same cascade layers, and together the groups hold the same rules as `@tupik/ui/css`. Only `base` carries the tokens, so import it first. The current entries (`./css`, `./min`, `./tokens`, `./classes`, `./manifest`) are unchanged.
  
  The behaviour script is minified: `@tupik/ui/js` now loads `dist/ui.min.js` (8.6 kB gzip, down from 13.9 kB), and the readable source is `@tupik/ui/js/readable`. Names and behaviour are unchanged; the licence comment is kept.

### Patch Changes

- ffc0d09: Dark theme contrast: the primary button uses dark text on the brighter brand blue (white text on the old fill was 3.15:1, 2.41:1 on hover). Field, checkbox, button and switch borders are solid in the dark theme (1.55:1 before, now 3:1 or more). Status text, badge and alert text, the focus ring and the danger button text meet WCAG AA in both themes. Menu items get a visible `:focus-visible` outline that survives forced colors. The utilities `text-success` and `text-info` use the readable `-fg` tone. A test in the package checks every pair the components use in both themes.

## 0.4.0

### Minor Changes

- e205c5f: New components for screens where a person talks to an assistant, new small components and missing states on existing ones. Nothing was renamed or removed.
  
  New components (CSS in `src/components/chat.css`, all described in the manifest and on the new "Chat and assistant" docs page):
  
  - `.chat` and `.message`: the list of messages. `data-role="user|assistant|system"` sets the side and the bubble, `aria-busy="true"` draws a caret while the answer arrives and `data-state="error"` marks a failed message. `chat-bubbles` and `chat-compact` change the look.
  - `.composer`: the box to write in, a `<form>` with a textarea that grows with the text (`--composer-max`), attachments and a toolbar. Focus, error and disabled states are drawn on the whole box. With `data-composer`, `ui.js` submits on Enter, keeps Shift+Enter as a line break, does not send an empty message, leaves Enter alone on touch screens and sends nothing while the form has `aria-busy="true"`.
  - `.tool-call`: one step taken by the assistant, on `<details>` or `<div>`, with `data-state="running|done|error"`.
  - `.typing`, `.citation` and `.sources`: the typing indicator, a numbered reference in the text and the list of sources it points to.
  - `.diff` and `.diff-line`: changed lines, with `data-diff="add|del|hunk"`.
  - `.status`: a live state with a dot (`data-status`, `status-pulse`).
  - Copy button: `data-copy="<selector>"` or `data-copy-text` on any button. `ui.js` copies, sets `data-copied` for two seconds, announces the confirmation in a `role="status"` region and fires `tk:copy` (`{ text }`).
  
  Improvements to existing components:
  
  - Progress: `progress-sm`, `progress-lg` and `progress-indeterminate`.
  - Steps: `steps-vertical`, and `aria-current="step"` now draws the current step on its own.
  - Field: `data-valid="true"` on a control, `.field-success`, and `.field-count` with `data-count-for` (character count against `maxlength` or `data-max`, with `data-state="near|over"`).
  - Tooltip: `data-tooltip-pos="left|right"`, and Escape hides the visible tip until the pointer or the focus leaves.
  - Accordion: animated opening where the browser can interpolate a height to `auto`, and a focus ring with rounded corners on the summary.
  - Menu button, combobox and `.menu-item`: `aria-disabled="true"` (and `disabled` on a `.menu-item`) is now dimmed.
  
  Every new animation has a `prefers-reduced-motion` block, and every color comes from the existing tokens, so light, dark and the brand presets apply without extra work.

## 0.3.0

### Minor Changes

- 737d58f: New export `@tupik/ui/manifest` (`dist/manifest.json`): one JSON file that describes the package for tools and agents.
  
  - `tokens`: every custom property of the tokens layer, with its light value and the dark one where the theme changes it.
  - `components`: one entry per component and layout primitive, sorted by `id`, with its public classes and their role (`base`, `variant`, `size`, `modifier`, `part`, `state`), the states its selectors style, its attributes, the custom properties and tokens its rules read, accessibility notes (or `applicable: false` with the reason), usage rules and links to the docs page and its Markdown twins. Texts come in English and Portuguese.
  - `format` (`1`), `package`, `links`, `layers`, `breakpoints`, `brandPresets` and `themes`.
  
  Classes, states, tokens and custom properties are read from the CSS; the written part lives in `specs/*.mjs` and the build checks it against the code, so a class without a spec or a spec that names a class or attribute the code does not have stops the build.

## 0.2.0

### Minor Changes

- 20f4d9a: Readability defaults: `.prose` now defaults to 18px with line height 1.7 and a 68ch measure (`--tk-measure`), with balanced headings and pretty paragraphs. Validation styles cover `aria-invalid="true"`, native `:user-invalid`, and the `[data-field-error]` / `[data-error-for]` message elements created by `@tupik/pages` `enhanceForms()`, with select focus rings included.

## 0.1.8

### Patch Changes

- dc97176: Syntax highlighting with no dependency. `@tupik/pages/highlight` exports `highlight(code, language)`, `canHighlight` and `HIGHLIGHT_LANGUAGES`: a small linear lexer per language (Rust, TypeScript and JavaScript, Bash, TOML, YAML, JSON, HTML, CSS, Python, Go, SQL) that wraps tokens in `<span class="tok-*">`. Markdown takes `highlight: true` to color fenced code and mark `data-language` on `<pre>`. `@tupik/ui` styles the `tok-*` classes with new `--tk-code-*` tokens for both themes.

## 0.1.7

No changes in this release.

## 0.1.6

### Patch Changes

- f7a806f: `@tupik/pages`: `defineCollection` takes `unknownFields: 'error' | 'strip'`. With `'error'`, a frontmatter field the schema does not declare throws at startup, naming the file and the field; the default is `'error'` in dev and `'strip'` otherwise, so production builds keep working. `draft` is never reported.
  
  A custom `render` in `defineCollection` may return `{ html, toc }` as well as a string, so the table of contents can come from your own Markdown pipeline. The README documents a synchronous remark/rehype example and the sanitizing duty that comes with a custom renderer.
  
  Page and layout heads accept `scripts` as `{ src, type?: 'module' }` files whose `src` is a path on the site starting with `/` (not `//`). Inline scripts stay in the global `createPages({ head })`, which is now typed as `GlobalHead`; page and layout heads reject them at compile time and at runtime. Scripts from the global head, layouts and the page accumulate in that order.
  
  `@tupik/ui`: the README gains a versioning and stability section.
- 1a3585b: `@tupik/ui-blocks` and `@tupik/ui-charts` now publish minified CSS (`dist/blocks.min.css` and `dist/charts.min.css`, exported as `./min`), with a licence banner. The four UI packages share one CSS minifier that keeps quoted strings and licence comments intact.

## 0.1.5

No changes in this release.

## 0.1.4

No changes in this release.

## 0.1.3

### Patch Changes

- 1f50936: New form fields and choices: one-time code (`.otp`), number stepper (`.stepper`), dual range (`.range-dual`, with `<output for>` values), password show/hide (`.password`), star rating (`.rating`, `.rating-display`), progress ring (`.progress-ring`), chips (`.chip`), tag input (`.tag-input`) and file upload (`.dropzone`, `.file-list`). Every field works without JS; `dist/ui.js` now also carries the field behaviors.
  
  Fix: the selected option of `.segmented` gets rounded corners again (its label now carries the radius its `::before` inherits).
  
  Fixes from review: field buttons no longer submit forms, the stepper works with `step="any"` and keeps focus at its limits, fields added later are set up on first use (or with `tk:init`), and rejected drops emit `tk:files-rejected`. In `ui.js`: picking a combobox option fires `input` and `change`, Escape restores the selection and Tab closes the list; toasts are announced once, pause on hover or focus and accept long timeouts; disabled menu items do nothing; the theme toggle shows `aria-pressed`; sorting follows `<html lang>`, keeps empty numbers last and ignores nested tables.

## 0.1.2

No changes in this release.

## 0.1.1

### Patch Changes

- 357f388: Export `dist/tokens.css` as `@tupik/ui/tokens` so the design tokens can be imported without the component CSS.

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

### Patch Changes

- 26eb247: Dark theme: `--tk-fg-subtle` now reaches WCAG AA (4.5:1) on the canvas and on surfaces; it was 4.1:1 and 3.8:1.
- 26eb247: Revisão dos pacotes de UI:
  
  - `@tupik/ui`: `data-open` não chama `showModal()` num `<dialog>` que já está aberto (lançava `InvalidStateError`).
  - `@tupik/ui-charts`: o valor do ponto focado pelo teclado é anunciado numa região `aria-live` (o tooltip visual segue `aria-hidden`).
  - `@tupik/ui-motion`: `destroy()` cancela os quadros dos contadores (mostrando o valor final) e remove as cópias do marquee; cópias de `<svg>` ficam `inert` como as de HTML.
- 26eb247: A `.sidebar` on its own now shows at every width. Only `.app-shell > .sidebar` hides below 64rem and takes the full window height.

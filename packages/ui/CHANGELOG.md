# @tupik/ui

## 0.14.1

### Patch Changes

- 7dd3f13: Rewrite the escaping and validation steps flagged by static analysis in the build scripts as single linear passes. `@tupik/ui` escapes utility class names for CSS selectors character by character and now also escapes a backslash; `@tupik/ui-icons` collects the markup left outside well-formed shape elements with one left-to-right scan instead of a global replace; `@tupik/ui-native` escapes props table cells in one pass and keeps a pipe escaped when backslashes precede it. The generated output (CSS, icon files, the ui-native README tables) is byte-identical.

## 0.14.0

### Minor Changes

- 483afae: QR code generator and scoped base reset.
  
  New opt-in script entry `@tupik/ui/js/qr` (`dist/qr.min.js`, readable `@tupik/ui/js/qr/readable` / `dist/qr.js`): a zero-dependency QR code generator that adds `TupikUI.qr` and touches no element when it loads, so it also runs on the server. `encode(text, options)` returns `{ version, ecc, mask, size, modules }`, `matrix(text, options)` returns the rows of modules (`true` is dark, no quiet zone), `svg(text, options)` returns an `SVGSVGElement` built with `createElementNS` and `textContent` (never `innerHTML`), and `svgMarkup(text, options)` returns the same SVG as text with every user string escaped. Options: `ecc` (`'L'`, `'M'` default, `'Q'`, `'H'`), `mask` (0 to 7, default the lowest penalty), `scale` (pixels per module, default 4), `margin` (quiet zone in modules, default 4), `color` (default `#000`), `background` (default `#fff`; `transparent` or `none` draws no background) and `label` (`aria-label` and `<title>`, default the encoded text with control characters turned into spaces; an explicit label with a character XML 1.0 does not allow is refused); the SVG has `role="img"`. Text is encoded as UTF-8 in byte mode in the smallest version from 1 to 40 that fits, with Reed-Solomon error correction, finder, timing, alignment, format and version patterns and mask selection by the four penalty rules. Invalid input throws `TypeError` (not a string, unpaired surrogate, unknown option, wrong type, `null` for any option) or `RangeError` (empty, too long, out of range). The script is 3857 bytes gzip measured on the build, with its own budget entry of 3900 bytes (`test/budgets.json`). `ui.js` now merges `setErrors` and `clearErrors` into an existing `TupikUI` instead of replacing it, so both scripts work in either load order; its budget is unchanged.
  
  New CSS entry `@tupik/ui/css/base/scoped` (`dist/css/base.scoped.css`, minified `@tupik/ui/css/base/scoped/min`) for pages that embed Tupik UI in a host page or region. It carries the custom properties of `@tupik/ui/css/base` on the same theme and brand selectors, but never sets `color-scheme` outside `.tk-scope` (on `:root` it would make the browser ignore the page's `<meta name="color-scheme">`): those selectors set `--tk-color-scheme`, and `:where(.tk-scope, .tk-scope [data-theme], .tk-scope [data-brand])` applies it, so the region follows its theme and the rest of the page keeps its own color scheme. It also carries the reset, typography and layout primitives generated at build time from the same `src/base.css` and `src/layout.css`, rewritten so that every selector matches only `.tk-scope` or its descendants, with the specificity of the original (zero through `:where()` for the reset; layout classes keep their own), in the same `tk.base` and `tk.layout` layers and with the reduced-motion safety net. The `.tk-scope` element takes the box-sizing reset, `tab-size`, font, line height, letter spacing, text colour, canvas background, font smoothing and `overflow-wrap` that `html` and `body` set on a page; page-level settings (`text-size-adjust`, `scroll-padding-top`, smooth scrolling, `min-height: 100dvh`) are left out. `tk-scope` is listed in `dist/classes.txt`. The layout classes apply to descendants of `.tk-scope`, not to the `.tk-scope` element itself. The entry is 4312 bytes gzip, with a new budget entry of 4500 bytes; `@tupik/ui/css/base` and every existing budget are unchanged. Documentation updated in `packages/ui/README.md`, `packages/ui/AGENTS.md` and the site docs (EN/PT).

## 0.13.0

No changes in this release.

## 0.12.0

### Minor Changes

- a804f3b: Bottom tab bar, and markup that a component tree can control.
  
  - `.tab-bar`, with `.tab-bar-item` and `.tab-bar-label`: the main destinations of an application at the bottom of a phone screen. It stays in
    the flow, leaves room for the safe area, and inside `.app-shell` gives way to the sidebar from 64rem up.
  - `ui.js` leaves a `[role="tablist"]` with `data-controlled` alone. `.combobox` has the look of `[data-combobox]` without the behavior,
    and `.dropdown` opens with `data-state="open"` when it is not a `<details>`. `Tabs`, `Combobox` and `Menu` of `@tupik/ui-react` use them.
  - `.tab:disabled` is dimmed. Under `pointer: coarse`, tabs, menu items and combobox options are at least 44px tall.
  
  The gzip budget of the `navigation` CSS group goes from 3700 to 4000 bytes (3890 measured, 3608 before): the group had 92 bytes left, and the tab bar
  and the second selector of the combobox rules take 282. No other budget changes.

## 0.11.0

### Minor Changes

- 30bd597: Masked input fields. New opt-in script entry `@tupik/ui/js/mask` (`dist/mask.min.js`, readable `@tupik/ui/js/mask/readable` / `dist/mask.js`) formats text-like `input[data-mask]` fields: presets `cpf`, `cnpj`, `cep`, `phone` (Brazilian 10-digit landline and 11-digit mobile, with deterministic partial formatting) and `money` (digits from the right in Brazilian decimal with thousands, no currency symbol, capped at 15 digits), plus literal patterns with `0` for digits, `A` for letters and separators. It works with or without `ui.js`, declares no global, adds the `tk-js` class, ignores unknown masks and invalid patterns safely, formats existing values on load, handles input/paste/cut/drop, preserves the caret (including Backspace over a separator), skips IME composition, formats reset values on the next microtask, skips disabled/readonly fields, supports `tk:init` and event delegation for fields inserted later, and never changes `type`, `inputmode`, `autocomplete` or `aria-*`. The script is 1587 bytes gzip measured on the build, with its own budget entry of 1700 bytes (`test/budgets.json`); the `ui.js` budget stays at 13000 bytes and `ui.min.js` is unchanged at 12659 bytes gzip. Documentation updated in `packages/ui/README.md`, `packages/ui/AGENTS.md` and the site docs (EN/PT) with examples and limitations: progressive enhancement without validation (length/checksum remains application validation), the submitted value is formatted text, no date/time preset, and only text-like inputs (`type="text"`, `tel`, `search`; not `type="number"`).

## 0.10.0

### Minor Changes

- 519a5c8: Add the danger text action combo (`btn btn-link btn-danger`), disabled states and 44px touch targets for chips, and the CSS-only `.period-nav` period navigation component with its live label.
  
  Chips marked `aria-disabled="true"` (or native disabled toggle buttons) keep the remove button dimmed and inert; `ui.js` ignores clicks and Backspace on disabled chips. ARIA state is read through `getAttribute`/`setAttribute` rather than `Element.aria*` properties so it also works in browsers without ARIAMixin (Firefox < 119). The `js.min` gzip budget rises from 12600 to 13000 bytes to keep that compatibility and the disabled-chip guards without relaxing the minifier or dropping behavior.

## 0.9.2

### Patch Changes

- 70b7721: `ui.js` ignores a saved theme that it does not know. Any value under `tupik-theme` in `localStorage` used to go to `<html data-theme>`,
  so `purple` left a page with `data-theme="auto"` light on a dark system. Now only `light`, `dark` and `auto` are applied; with
  anything else the page keeps the theme of its HTML, and the next click on `data-theme-toggle` saves a valid value. The inline script in
  the README of `@tupik/ui-react` does the same.

## 0.9.1

### Patch Changes

- f4f9d2a: A row header stays visible in a `data-responsive` table on a phone. Below 40rem the CSS hid every `th` without a button or a
  checkbox, and that included a `<th scope="row">` in the `tbody`: the name of the row disappeared. Now only the headers in the
  `thead` are hidden, and a row header is a line of the block of its row, with the spacing of the other cells, and it wraps.
  
  The gzip budget of the `data` CSS group goes from 3700 to 3800 bytes (3709 measured, 3696 before). The group had 4 bytes left, and
  the selectors that tell a row header from a column header take 13. No other budget changes.

## 0.9.0

### Minor Changes

- dbdcaee: A data table with a script of its own, `@tupik/ui/js/data` (`dist/data.min.js`, 1.5 kB gzip; readable source at
  `@tupik/ui/js/data/readable`). It works with or without `ui.js`, which does not change.
  
  - Put `data-tk-table` on a table. A `<button class="th-sort" data-sort="...">` in a `th` goes through ascending, descending and the
    original order, keeps `aria-sort` on the `th` and announces the change in a live region (`data-live-ascending`,
    `data-live-descending` and `data-live-none` change the text). Rows sort by `data-sort-value`, `data-value` or the text, as numbers
    when they are numbers in the language of the page.
  - Checkboxes with `data-tk-select`, one per `tr[data-key]` and one in the header, keep `aria-selected` and the mixed state, and
    show a `.table-bulk-bar` with the count.
  - A `.pagination` with `data-tk-for="<table id>"` moves `aria-current` and respects `aria-disabled` in the remote mode. Elsewhere its
    links are plain links. The current page stays in `data-page` on the `.pagination`, so previous and next work in a shortened list.
  - Events on the table: `tupik:sort` (`{ column, direction }`), `tupik:selection` (`{ keys }`) and `tupik:page` (`{ page }`). With
    `data-tk-table="remote"` the script does not move the rows and page links do not navigate: your code answers the events.
  - `th[data-sortable]` still belongs to `ui.js`. Each script ignores the headers of the other.
  - New attributes for any `.table`, in CSS only: `data-density="compact"`, `data-align`, `data-sticky-header`, `data-sticky-col` and
    `data-responsive`, which turns each row into a block on a phone with the names from `data-label`.
  - The highlight of a selected row now also shows on the even rows of `table-striped`.
  
  The gzip budget of the `data` CSS group goes from 3500 to 3700 bytes (3696 measured). The group had 152 bytes left, and the rules
  above need about 340 after sharing what they could with `.toolbar`, `table-compact`, `table-sticky` and the sort arrows. No other
  budget changes. The new script has its own, 1540 bytes (1525 measured): it first had 1500, and keeping the page of a shortened list,
  accepting a `lang` that `Intl` refuses, telling a row header from the header row and running once when loaded twice did not fit.

## 0.8.0

### Minor Changes

- 8bdbcf4: `ui.js` manages the focus of the modals and shows the errors of a form.
  
  - A `dialog.modal` opened by `data-open` or by your own `showModal()` starts with the focus on `[data-autofocus]`, or on the first
    control that does not close it (in a group of radios, the checked one), or on the dialog itself. With `data-confirm` on the
    dialog or on the destructive button (or `data-danger` on the form), it starts on Cancel: the first `data-close` button that is
    not `btn-primary`, `btn-danger` or marked. A modal already open when the script loads keeps its focus.
  - Closing it in any way (Escape, backdrop, `data-close`, `close()`) returns the focus to the element that opened it, unless the app
    already moved the focus.
  - A modal without `aria-labelledby` or `aria-label` is named by its `.modal-title`, and `.modal-description` goes to
    `aria-describedby`. Attributes already there are kept.
  - Escape closes one layer at a time: a menu open inside the modal first, then the modal. A dropdown left open behind the modal no
    longer takes the key.
  - New `window.TupikUI.setErrors(form, errors)` and `clearErrors(form)`: they mark each field, link its message, fill an optional
    `[data-error-summary]` and move the focus, then put everything back. `errors` is an object, a `Map` or pairs, with
    one message or a list per field. They run only when your code calls them.
  
  The script stays under the same size budget.

## 0.7.2

### Patch Changes

- d1e30cf: `import '@tupik/ui/css'` compiles with TypeScript 6 and 7, which refuse a side-effect import of a file without types (TS2882).
  Every CSS entry of these packages now has a type. The CSS files and their paths are the same.

## 0.7.1

### Patch Changes

- ac324a1: READMEs checked against the code. `@tupik/ui`: the plain page example uses only classes of the package. `@tupik/ui-charts`:
  `legend`, `label`, `value` and `values` are described as they work, and the accessible name comes from the `<caption>` of
  the table. `@tupik/ui-blocks`: the extra files that the landing and dashboard templates load. No code changed.
- 4034d5e: `@tupik/ui-charts`: a table without `<thead>` keeps its first row of data, which was read as a header and lost. A first row made
  only of `<th>`, or only of text, is still the header. Without a header the series have no names, or are numbered when there is
  more than one, and rows in `<tfoot>` are left out as in a table with `<thead>`.
  
  `@tupik/ui`: the page skeleton in `AGENTS.md` uses only classes of this package.

## 0.7.0

No changes in this release.

## 0.6.1

### Patch Changes

- 257f160: Accessibility and overlay fixes:
  
  - The page behind an open `dialog.modal` (drawer, bottom sheet and command palette included) no longer scrolls, and it is in the same place when the dialog closes. The space of the scrollbar stays reserved (`scrollbar-gutter: stable`), so a page that scrolls does not move sideways. An app whose `<html>` never scrolls can write `html { scrollbar-gutter: auto; }`.
  - **Date field**: Tab and Shift+Tab stay inside the open calendar and go around the month buttons and the day. Before, the focus went to the page behind and left the calendar open.
  - The documented markup of a conversation puts `role="log"` on a wrapper: `<div role="log" aria-label="…"><ol class="chat">…</ol></div>`. On the `<ol>` itself the role replaces the list role and leaves the messages as items without a list. Nothing changes in the CSS: the old markup keeps its look.
  - Contrast of text raised to at least 4.5:1 in both themes: the position line of a diff (`.diff-line[data-diff="hunk"]`, was 4.35:1 in the dark theme) and the text of a file already sent (`.file-item[data-state="done"] .file-item-meta`, was 4.40:1 in the light theme). A link in a `.banner` takes the text color of the banner; it had the color of links on the page, down to 2.3:1 on the inverted background.
  
  No budget changes: the `overlays` entry goes from 2.7 kB to 2.8 kB gzip and the other entries stay the same size.

## 0.6.0

### Minor Changes

- ff3f1ca: Six new components for application screens. Each one is plain HTML that works without JavaScript, and `ui.js` adds the behaviour:
  
  - **Date field** (`.date-field`, `data-date-field`): a native `<input type="date">` with a calendar in place of the browser picker. Full keyboard support, `min` and `max`, blocked weekdays and dates (`data-disabled-days`, `data-disabled-dates`), first day of the week (`data-week-start`) and names in the language of the closest `lang`. The input keeps the value, so forms do not change.
  - **Command palette** (`.modal.command`, `data-command`): search over links and actions that ignores accents, with `data-keywords`, the `tk:command` event and `data-command="remote"` for server search. `data-hotkey="mod+k"` gives a keyboard shortcut to any button, link or field.
  - **Bottom sheet** (`.modal.sheet`) and `drawer-start`, a drawer that comes from the start side.
  - **Tree** (`.tree`, `data-tree`): nested lists that collapse, with the tree roles and keyboard added by the script, `tk:tree-select` and `tk:tree-toggle`.
  - **Resizable panels** (`.resizable`, `data-resizable`): two panels with a divider to drag or move with the arrow keys, and `tk:resize`.
  - **Carousel** (`.carousel`, `data-carousel`): native scrolling with snap, buttons and a count. No autoplay.
  
  `data-combobox-filter` on a combobox opens and filters the list as people type.
  
  Sizes: the script goes from 8.6 kB to 11.9 kB gzip and the full CSS from 34.2 kB to 35.9 kB. To offset part of the new code, `ui.min.js` now shortens its local names, which saves about 2 kB; the script declares nothing on the page, so no reachable name changes. The gzip budgets of `forms`, `navigation`, `overlays`, `data`, the full CSS and the script rise to the new measured sizes plus about 3%. The new CSS is in the group of each component: a page that loads only `base` and `actions` receives none of it.
- ff3f1ca: New loading component, CSS only:
  
  - **Loading state** (`.loading`): a ring and a visible text in one element, for a region with no known shape. `loading-inline` sits in a line of text; `loading-overlay`, inside a `.loading-region`, covers content that is being refreshed. `--loading-min` sets the height and `--size` the ring.
  - **Loading bar** (`.loading-bar`): a thin bar on the top edge of the window for a page or a view on its way. It is idle while it has the `hidden` attribute and appears only after `--loading-delay` (150ms), so a fast load does not flash. `loading-bar-local` puts it on the top edge of a `.loading-region`.
  
  Under `prefers-reduced-motion` the ring and the bar stay still and visible, and both use system colors in forced colors mode. The docs page says when to use `loading`, `skeleton`, `progress` or `spinner`.
  
  Sizes: the `overlays` entry goes from 2.3 kB to 2.7 kB gzip and the full CSS from 35.9 kB to 36.2 kB. The `overlays` budget rises to the new measured size plus about 3%; the budgets of the full CSS and of the script do not change, and the script is the same.

### Patch Changes

- ff3f1ca: Fixes in the behaviours of `ui.js`:
  
  - Selecting the text of a field and releasing the pointer outside a modal no longer closes it. Only a click that starts and ends on the backdrop does.
  - Escape in an open dropdown closes the dropdown and not also the modal around it, and it no longer takes the focus away from another field.
  - The arrow keys work in tabs added to the page after `ui.js` loads, and follow `aria-orientation="vertical"`.
  - The combobox scrolls its list to the option the arrow keys reach, and that option has an outline that survives forced colors.
  - `data-open` on a link opens the dialog without following the `href`, which stays as the way without JavaScript.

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

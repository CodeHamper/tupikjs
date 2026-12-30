# @tupik/ui

Tupik UI is a zero-dependency CSS framework: design tokens, components, layout primitives, utilities and a few optional behaviors in plain JavaScript. It is written so that people and AI agents can build interfaces that look designed, with light and dark themes, brand presets and motion that respects the user's settings.

- Documentation: https://tupik.org/ui/
- Index for AI agents: https://tupik.org/ui/llms.txt
- Rules for agents that generate screens: [AGENTS.md](./AGENTS.md)

## Install

Via npm (bundlers, build tools):

```bash
npm install @tupik/ui
```

```js
import '@tupik/ui/css';   // dist/ui.css: everything
import '@tupik/ui/tokens'; // dist/tokens.css (custom properties only)
import '@tupik/ui/js';    // dist/ui.min.js (optional behaviors)
import '@tupik/ui/js/data'; // dist/data.min.js (optional, the data table)
import '@tupik/ui/js/mask'; // dist/mask.min.js (optional, masked fields)
import '@tupik/ui/js/qr';   // dist/qr.min.js (optional, QR code generator: TupikUI.qr)
```

A page that uses only some components can load the groups it needs instead of the whole file (see [CSS entries](#css-entries)):

```js
import '@tupik/ui/css/base';    // tokens, reset, layout: always first
import '@tupik/ui/css/actions'; // buttons, badges, alerts, cards
import '@tupik/ui/css/forms';   // fields, checkboxes, switches, dates, upload
import '@tupik/ui/js';          // behaviors
```

Via a plain `<link>` (no build step):

```html
<!doctype html>
<html lang="en" data-theme="light">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Hello · Tupik UI</title>
  <link rel="stylesheet" href="https://tupik.org/ui/assets/ui.css">
</head>
<body>
  <main class="container section">
    <span class="badge badge-brand">New</span>
    <h1 class="text-4xl font-bold text-balance">Ship interfaces that look finished</h1>
    <p class="text-lg text-muted">Tokens, components and motion, with no dependencies.</p>
    <div class="cluster">
      <button class="btn btn-primary btn-shine">Get started</button>
      <button class="btn">Read the docs</button>
    </div>
  </main>
  <script src="https://tupik.org/ui/assets/ui.js" defer></script>
</body>
</html>
```

The package exports `./css` (`dist/ui.css`), `./tokens` (`dist/tokens.css`, just the custom properties), `./min` (`dist/ui.min.css`), `./js` (`dist/ui.min.js`, the behaviors minified; the readable source is `./js/readable`, `dist/ui.js`), `./js/data` (`dist/data.min.js`, the data table; the readable source is `./js/data/readable`, `dist/data.js`), `./js/mask` (`dist/mask.min.js`, field masks; the readable source is `./js/mask/readable`, `dist/mask.js`), `./js/qr` (`dist/qr.min.js`, the QR code generator; the readable source is `./js/qr/readable`, `dist/qr.js`), `./css/base/scoped` (`dist/css/base.scoped.css`, the base entry with its reset and layout limited to `.tk-scope`; minified as `./css/base/scoped/min`), `./classes` (`dist/classes.txt`, every valid class name), `./manifest` (`dist/manifest.json`), `./config` (`ui.config.mjs`) and `./agents` (`AGENTS.md`).

### CSS entries

Each group is also a subpath: `@tupik/ui/css/<group>` (readable) and `@tupik/ui/css/<group>/min` (minified). Every entry declares the cascade layers in the same order (`tk.tokens < tk.base < tk.layout < tk.components < tk.motion < tk.utilities`), so the order of your imports never changes which layer wins. Together the groups hold the same rules as `./css`.

Only `base` carries the design tokens (`--tk-*`). The other groups read them, so import `base` first, or `tokens`. Sizes are the minified files, gzip, in KiB (1024 bytes), measured on the build of this version:

| Entry | Holds | gzip |
| --- | --- | --- |
| `css/base` | tokens, reset and typography, layout primitives (`container`, `stack`, `cluster`...) | 4.1 KiB |
| `css/base/scoped` | the same tokens, with the reset, typography and layout applied only inside `.tk-scope` (use it instead of `css/base`; see [Scoped base](#scoped-base)) | 4.2 KiB |
| `css/actions` | `button`, `badge`, `alert`, `avatar`, `card` | 3.2 KiB |
| `css/forms` | `forms`, `fields` (OTP, stepper, password, range), `date`, `picks` (rating, chips), `upload` | 4.7 KiB |
| `css/navigation` | `navigation` (nav bars, bottom tab bar, breadcrumb, pagination, steps, combobox, menus), `tabs`, `menu`, `tree`, `app-shell`, `resizable` | 3.8 KiB |
| `css/overlays` | `modal` (dialog, drawer, bottom sheet, popover), `command` (command palette), `feedback` (toast, skeleton, progress), `loading` (loading state, page bar) | 2.8 KiB |
| `css/data` | `table`, `data` (stats, lists, timeline, empty state), `content` (prose, accordion, code blocks), `carousel` | 3.6 KiB |
| `css/chat` | `chat` (conversation, composer, tool calls, citations) | 2.4 KiB |
| `css/effects` | `effects` (glass, gradient borders, backgrounds) | 1.5 KiB |
| `css/utilities` | every utility class (`mt-4`, `md:grid-cols-3`, `text-muted`, `hover:`...) | 16.8 KiB |
| `./css` (all of it) | everything above | 36.8 KiB |

A simple page with buttons, forms and a navigation bar, loaded with `base`, `actions`, `forms` and `navigation`, sends about 15.5 KiB of CSS before the utilities it uses. The utilities are one entry; they are the largest part. Blocks (`@tupik/ui-blocks`) and charts (`@tupik/ui-charts`) are other packages with their own files: a page that does not import them loads neither.

The script: `dist/ui.min.js` is 12.3 KiB gzip (the readable `ui.js` is 25.0 KiB gzip). Minifying removes whitespace and comments, shortens local names and keeps the licence comment. The only name the script declares on the page is `window.TupikUI`, with `setErrors(form, errors)` and `clearErrors(form)`.

The data table has its own script, `dist/data.min.js` (1.5 KiB gzip), which nothing in `ui.js` depends on (see [Data table](#data-table)). It declares no name on the page.

The field masks have their own script too, `dist/mask.min.js` (1.5 KiB gzip), which nothing in `ui.js` depends on (see [Masked fields](#masked-fields)). Load it only on pages with masked fields; it declares no name on the page and adds the `tk-js` class.

The QR code generator has its own script, `dist/qr.min.js` (3.7 KiB gzip), which nothing in `ui.js` depends on (see [QR codes](#qr-codes)). It touches no element when it loads: it only adds `TupikUI.qr`.

The budgets (gzip bytes per entry, a little above the measured size) are in `test/budgets.json`, and `test/entries.test.mjs` fails when an entry goes over its budget, when a class is missing from every group, or when the groups stop holding the same rules as `./css`.

## Scoped base

`@tupik/ui/css/base` resets the whole page: `*`, `html`, `body` and bare elements such as `h1`, `a`, `ul` and `button`. That is what a site built with Tupik UI wants, and what a widget or a region embedded in someone else's page does not. `@tupik/ui/css/base/scoped` (`dist/css/base.scoped.css`, minified at `@tupik/ui/css/base/scoped/min`) is the same entry limited to an ancestor with the class `tk-scope`:

```js
import '@tupik/ui/css/base/scoped'; // instead of @tupik/ui/css/base
import '@tupik/ui/css/actions';     // the groups you use, as usual
```

```html
<div class="tk-scope" data-theme="light">
  <h2>Your order</h2>
  <div class="stack">
    <p>Plain HTML here gets the Tupik UI reset and typography; the page around it keeps its own.</p>
    <button class="btn btn-primary">Pay</button>
  </div>
</div>
```

- Generated by the build from the same `src/base.css` and `src/layout.css` as `css/base`, so the two never drift. `css/base` itself is unchanged.
- Every reset and layout selector matches only `.tk-scope` or what is inside it. Specificity stays what `base.css` has: zero through `:where()` (a pseudo-element such as `::selection` counts as in the original), and the layout classes keep their own (`:where(.tk-scope) .stack`). Rules stay in the `tk.base` and `tk.layout` layers, including the reduced-motion safety net.
- The `.tk-scope` element takes what `html` and `body` set on a page: the box-sizing reset, `tab-size`, font family, size and line height, letter spacing, text colour and the canvas background, font smoothing and `overflow-wrap`. It does not take the page-level settings: `text-size-adjust`, `scroll-padding-top`, smooth scrolling and `min-height: 100dvh`.
- The layout primitives (`container`, `section`, `stack`, `cluster`, `grid-auto`, `split`...) are included and work on descendants of `.tk-scope`, so a host class with the same name (a `.container` of its own) is not touched. They do not apply to the `.tk-scope` element itself: `<div class="tk-scope stack">` is not a stack, so put the `stack` on an element inside it.
- The tokens are the custom properties of `css/base`, on the same `:root`, `[data-theme]` and `[data-brand]` selectors; custom properties change nothing until a rule reads them. `color-scheme` is the exception: on `:root` it would make the browser ignore the page's `<meta name="color-scheme">`, so here those selectors set `--tk-color-scheme` instead, and only `.tk-scope` and the `[data-theme]` and `[data-brand]` elements inside it turn it into `color-scheme` (zero specificity). The region follows the theme of its tokens (light by default, dark under `data-theme="dark"`); the rest of the page keeps the color scheme it had. Put `data-theme` or `data-brand` on the `.tk-scope` element to theme only the region.
- Component groups and utilities are not scoped: they are class-based. Keep overlays (toasts, popovers, dialogs) inside the scope if they should get the reset. `css/overlays` still sets `html:has(dialog.modal:modal) { overflow: hidden }`, so an open modal stops the host page from scrolling.

## QR codes

`@tupik/ui/js/qr` draws QR codes in the browser or on the server, with no dependency and no network request. It is a script of its own, with or without `ui.js`: it adds `TupikUI.qr` to the global object (`window` in a page, `globalThis` in Node) and touches nothing else when it loads.

```js
import '@tupik/ui/js/qr'; // dist/qr.min.js
const { qr } = globalThis.TupikUI;

// In a page: an <svg> element, built with createElementNS (never innerHTML).
document.querySelector('#site-qr').append(qr.svg('https://tupik.org/ui/', { label: 'Tupik UI site' }));

// On the server or in a file: the same SVG as text, with every user string escaped.
const markup = qr.svgMarkup('https://tupik.org/ui/', { ecc: 'Q', scale: 6 });

// Just the symbol: rows from the top, true is a dark module, no quiet zone.
const code = qr.encode('HELLO WORLD'); // { version: 1, ecc: 'M', mask: 4, size: 21, modules }
qr.matrix('HELLO WORLD')[0];           // the first row: [true, true, true, true, true, true, true, false, ...]
```

| Option | Values | Default | Used by |
| --- | --- | --- | --- |
| `ecc` | `'L'`, `'M'`, `'Q'`, `'H'` (about 7, 15, 25 and 30% of the symbol can be damaged) | `'M'` | all |
| `mask` | integer 0 to 7 | the mask with the lowest penalty | all |
| `scale` | integer 1 to 64: pixels per module, for `width` and `height` | `4` | `svg`, `svgMarkup` |
| `margin` | integer 0 to 32: the quiet zone, in modules | `4` | `svg`, `svgMarkup` |
| `color` | a CSS colour or `var(--x)` | `'#000'` | `svg`, `svgMarkup` |
| `background` | a CSS colour; `'transparent'` or `'none'` draws no background | `'#fff'` | `svg`, `svgMarkup` |
| `label` | non-empty text for `aria-label` and `<title>`, without control characters other than tab and line breaks | the encoded text, with those characters turned into spaces | `svg`, `svgMarkup` |

- The SVG has `role="img"`, an `aria-label` and a `<title>`, a `viewBox` in modules (it scales with CSS) and `shape-rendering="crispEdges"`. Pass a short `label` when the text is long or should not be read aloud.
- Text is encoded in byte mode as UTF-8, in the smallest version (1 to 40) that holds it at the chosen level, with Reed-Solomon error correction, all function patterns (finders, timing, alignment, format and, from version 7, version information) and the mask chosen by the four penalty rules of the standard. Capacity: 2953 bytes at `L`, 2331 at `M`, 1663 at `Q`, 1273 at `H`.
- Errors throw at once: `TypeError` for text that is not a string or has an unpaired surrogate, for an unknown option, for an option of the wrong type (`null` included: only `undefined` means the default) and for a `label` with a character XML does not allow; `RangeError` for empty text, text that does not fit in version 40 and numbers out of range.
- Keep dark modules on a light background: many readers fail on inverted codes, so the default colours ignore the theme. `svg()` needs a `document`; use `svgMarkup()` where there is none.
- Not in this scope: numeric, alphanumeric and kanji modes (digits take a little more room in byte mode), an ECI header (current readers detect UTF-8), Micro QR and structured append.

## Manifest

`dist/manifest.json` (`@tupik/ui/manifest`, also served at <https://tupik.org/ui/manifest.json>) describes the package for tools and agents in one JSON file:

- `format` (the version of the file layout, `1`), `package` (name and version), `links` (docs, `llms.txt`, class list, CSS and script), `layers`, `breakpoints`, `brandPresets` and `themes`.
- `tokens`: every custom property of the tokens layer, in the order the CSS declares them, with its light value and the dark one where the theme changes it.
- `components`: one entry per component and layout primitive, sorted by `id`. Each has its public classes with a role (`base`, `variant`, `size`, `modifier`, `part`, `state`) and the states its selectors style, its attributes, the custom properties and tokens its rules read, accessibility notes (or `applicable: false` with the reason), usage rules and the links to its docs page and Markdown twins. Texts come in English and Portuguese (`{ en, pt }`).

```js
import manifest from '@tupik/ui/manifest' with { type: 'json' };

const button = manifest.components.find((component) => component.id === 'button');
button.classes.filter((cls) => cls.role === 'variant').map((cls) => cls.name);
// ['btn-primary', 'btn-secondary', 'btn-soft', 'btn-ghost', 'btn-danger', 'btn-inverse', 'btn-link']
```

Classes, states, files, tokens and custom properties are read from the CSS. The written part (descriptions, the role of each class, accessibility, usage) lives in `specs/*.mjs`, one file per docs page, and the build checks it against the code: a class that is not in the CSS, a class no spec claims, an attribute the CSS styles and the spec forgot, or an attribute neither the CSS nor the scripts know stops the build with the name of the component.

## Cascade layers

The CSS is split into layers, declared in this order:

```css
@layer tk.tokens, tk.base, tk.layout, tk.components, tk.motion, tk.utilities;
```

- `tk.tokens`: custom properties (`--tk-*`), palettes, themes and brand presets.
- `tk.base`: reset and HTML defaults. Every selector has zero specificity.
- `tk.layout`: primitives such as `container`, `section`, `stack`, `cluster`, `grid-auto` and `split`.
- `tk.components`: buttons, forms, cards, navigation, overlays, tables and effects. Marketing patterns (hero, pricing, footer) live only in `@tupik/ui-blocks` (`blocks.css`, loaded after `ui.css`).
- `tk.motion`: reserved for `@tupik/ui-motion`, which puts its entrances and scroll effects there. `@tupik/ui` declares
  the layer and has no rules in it, so utilities keep winning over motion.
- `tk.utilities`: single-purpose classes such as `mt-8`, `md:grid-cols-3` and `text-muted`.

A class in a later layer wins without `!important`. To override a component, write your own CSS in an unlayered block or in a layer declared after `tk.components`.

## Theming

Light is the default. Switch the theme with the `data-theme` attribute on `<html>`:

```html
<html data-theme="light">   <!-- light (default) -->
<html data-theme="dark">    <!-- dark: deep ink canvas, surfaces step up, low-alpha borders -->
<html data-theme="auto">    <!-- follows prefers-color-scheme -->
```

Components only use semantic tokens such as `--tk-canvas`, `--tk-surface`, `--tk-fg`, `--tk-fg-muted`, `--tk-border`, `--tk-primary` and `--tk-danger`. Change a value in `ui.config.mjs` and run the build to change the whole system.

With `ui.js` loaded, `<button data-theme-toggle>` switches the theme and remembers the choice in `localStorage`, under
`tupik-theme`. When the page loads, a saved `light`, `dark` or `auto` replaces the `data-theme` of the HTML; any other saved
value is ignored.

## Form fields

Beyond `.input`, `.select` and `.textarea`, the framework ships the fields apps keep rebuilding. Each one is a native control first, so it works without JS; `ui.js` adds the comfort.

| Class | What it is | `ui.js` adds |
| --- | --- | --- |
| `.otp` + `data-otp` | One-time code, one real input (paste and SMS autofill work) | Drawn slots, `data-otp-group`, `tk:otp-complete` event |
| `.stepper` + `data-stepper` | Number field with − and + buttons | Buttons that respect `min`, `max` and `step` |
| `.range-dual` + `data-range-dual` | Two-handle range | Handles never cross; `<output for>` shows the values |
| `.password` | Password with show/hide | The toggle button (`aria-pressed`) |
| `.rating`, `.rating-display` | Star rating with radios; read-only score with fractions | Nothing: pure CSS |
| `.progress-ring` | Circular progress with `--value` | Nothing: pure CSS |
| `.chip`, `.tag-input` + `data-tag-input` | Filter and removable chips; tag field | Enter or comma adds a tag with a hidden input |
| `.dropzone` + `data-dropzone`, `.file-list` | File upload area and file list | Drag and drop, file list with remove |
| `.date-field` + `data-date-field` | Native date input | A calendar with keyboard support, blocked days (`data-disabled-days`, `data-disabled-dates`) and `data-week-start` |

Fields added to the page later (SPA, htmx, islands) are set up on first focus, touch or drag. To set them all up at once, run `document.dispatchEvent(new Event('tk:init'))`; running it twice is safe.

Events, all bubbling: `tk:otp-complete` (`{ value }`), `tk:tags` (`{ values }`), `tk:files-rejected` (`{ names }`, files outside `accept`) and `tk:copy` (`{ text }`, from a copy button). Dropping files on a dropzone replaces the selection, like picking again in the file dialog. Buttons get `type="button"` and the password toggle gets a label when the markup leaves them out; `AGENTS.md` has copy-ready markup for the most common fields.

## Application components

| Class | What it is without `ui.js` | `ui.js` adds |
| --- | --- | --- |
| `.modal.command` + `data-command` | A `<dialog>` with a search field and a list of links and actions | Filtering that ignores accents, arrow keys, `tk:command` (`{ value, item }`). `data-command="remote"` leaves the filtering to you |
| `.modal.sheet`, `.modal.drawer.drawer-start` | Dialogs from the bottom edge and from the start side | Opening and closing, as in any modal |
| `.tree` + `data-tree` | Nested lists, all open | Tree roles, collapse, keyboard, `tk:tree-select` (`{ value }`) and `tk:tree-toggle` (`{ value, expanded }`) |
| `.resizable` + `data-resizable` | Two panels with a fixed `--pane` size | A divider to drag or move with the arrow keys, `tk:resize` (`{ value }`) |
| `.carousel` + `data-carousel` | A strip that scrolls and snaps, with its scrollbar | Previous and next buttons and the count |

`data-hotkey="mod+k"` on a button, link or field gives it a keyboard shortcut (Cmd on a Mac, Ctrl elsewhere). A shortcut without `mod` or `alt` is ignored.

## Loading

| Class | Use it when |
| --- | --- |
| `.loading` | A region is loading and the shape of the result is unknown: ring and visible text in one element |
| `.loading.loading-inline` | The wait belongs to a line: next to a field, in a list item |
| `.loading.loading-overlay` in a `.loading-region` | Content already on screen is being refreshed |
| `.loading-bar`, `.loading-bar-local` | A page or a view is loading (top edge of the window), or a region is (its top edge) |
| `.skeleton` | The shape of the content is known: a list, a table, a card |
| `.progress` | The amount is known |
| `.spinner` | Only the ring, inside another component |

```html
<div class="loading" role="status">Loading invoices…</div>
<div class="loading-bar" role="progressbar" aria-label="Loading page" hidden></div>
```

It is CSS only. Your code removes `hidden` from the bar when a wait starts and puts it back when it ends. The bar shows after `--loading-delay` (150ms), so a fast load does not flash.

## Chat and assistant screens

Screens where a person talks to an assistant are built from plain HTML with state in attributes:

| Class | What it is | State |
| --- | --- | --- |
| `.chat`, `.message` | The list of messages (`<ol class="chat">` inside a `<div role="log" aria-label="…">`) and one message | `data-role="user\|assistant\|system"`, `aria-busy="true"` while the answer arrives, `data-state="error"` |
| `.composer` + `data-composer` | The box to write in: a `<form>` with a textarea that grows with the text | `aria-invalid`, `disabled`, `aria-busy="true"` while an answer is generated |
| `.tool-call` | One step the assistant took, on `<details>` or `<div>` | `data-state="running\|done\|error"` |
| `.typing` | Three dots before the first word of an answer | None |
| `.citation`, `.sources` | A numbered reference in the text and the list of sources it points to | The source that is the target of the link is highlighted |

`ui.js` adds the keyboard to the composer: Enter submits, Shift+Enter breaks the line, an empty message is not sent, and on touch screens Enter keeps breaking the line. Where the browser does not support `field-sizing: content`, it also grows the textarea with the text.

## Data table

`@tupik/ui/js/data` sorts, selects and pages a `table[data-tk-table]`, with or without `ui.js`. Load it with `defer` or from a bundler.

```html
<div class="table-bulk-bar" data-tk-for="invoices" hidden><strong data-selected-count>0</strong> selected</div>
<div class="table-wrap">
  <table class="table" id="invoices" data-tk-table data-responsive>
    <caption class="sr-only">Invoices</caption>
    <thead>
      <tr>
        <th scope="col"><input class="checkbox" type="checkbox" data-tk-select aria-label="Select all"></th>
        <th scope="col"><button class="th-sort" type="button" data-sort="customer">Customer</button></th>
        <th scope="col" class="num"><button class="th-sort" type="button" data-sort="amount">Amount</button></th>
      </tr>
    </thead>
    <tbody>
      <tr data-key="1042">
        <td><input class="checkbox" type="checkbox" data-tk-select aria-label="Select Studio Lume"></td>
        <td data-label="Customer">Studio Lume</td>
        <td data-label="Amount" class="num" data-value="1200">$1,200.00</td>
      </tr>
    </tbody>
  </table>
</div>
<nav class="pagination" data-tk-for="invoices" aria-label="Pages">
  <a class="page-link" aria-current="page" href="?page=1">1</a>
  <a class="page-link" href="?page=2">2</a>
</nav>
```

| Event, on the table | `event.detail` |
| --- | --- |
| `tupik:sort` | `{ column, direction }`, with `ascending`, `descending` or `none` |
| `tupik:selection` | `{ keys }`, the `data-key` of the selected rows |
| `tupik:page` | `{ page }`, only with `data-tk-table="remote"` |

With `data-tk-table="remote"` the script does not move the rows and page links do not navigate: your code answers the events. The script keeps the current page in `data-page` on the `.pagination`, so previous and next also work on a page that has no link in a shortened list; if you draw the links again, mark yours with `aria-current="page"` and it wins. Without the remote mode, the rows are sorted in the page and the links are plain links. The older `th[data-sortable]` belongs to `ui.js`; the two scripts ignore each other's headers, so do not mix both in one table. The script needs Chrome 85, Safari 14 or Firefox 119: the first two for the `??=` operator, Firefox for ARIA through element properties (`ariaSort`).

CSS only, on any `.table`: `data-density="compact"`, `data-align="center|end"` on a cell, `data-sticky-header`, `data-sticky-col` on the cells of a column (from 40rem up) and `data-responsive` with `data-label` on the cells (each row becomes a block below 40rem; a `<th scope="row">` stays visible at its place in the block).

## Masked fields

`@tupik/ui/js/mask` formats a text-like `<input data-mask>` as people type, paste or cut. It is a script of its own, with or without `ui.js`: load it only on pages that have masked fields, with `defer` or from a bundler. A field with no supported `data-mask` is left untouched, and without JavaScript the field is an ordinary input: formatting is an enhancement, not validation.

```js
import '@tupik/ui/js/mask'; // dist/mask.min.js
```

```html
<div class="field">
  <label class="label" for="cpf">CPF</label>
  <input class="input" id="cpf" type="text" inputmode="numeric" autocomplete="off" maxlength="14" data-mask="cpf">
</div>
<div class="field">
  <label class="label" for="total">Total</label>
  <div class="input-group">
    <span class="input-addon">R$</span>
    <input class="input" id="total" type="text" inputmode="numeric" data-mask="money" value="123456">
  </div>
  <p class="hint">The field submits the formatted text, without the symbol.</p>
</div>
```

Use a text-like input (`type="text"`, `tel` or `search`, or no `type`). `type="number"` is not supported and is left alone; set `inputmode="numeric"` and `autocomplete` yourself when they help, because the script never changes `type`, `inputmode`, `autocomplete` or `aria-invalid`. Disabled and readonly fields are skipped, and `aria-*` attributes are never edited.

| `data-mask` | Result |
| --- | --- |
| `cpf` | up to 11 digits: `000.000.000-00` |
| `cnpj` | up to 14 digits: `00.000.000/0000-00` |
| `cep` | up to 8 digits: `00000-000` |
| `phone` | Brazilian phone, digits only, up to 11 digits: 10 digits `(00) 0000-0000`, 11 digits `(00) 00000-0000` |
| `money` | digits from the right in Brazilian format: `5` → `0,05`, `1234` → `12,34`, `123456` → `1.234,56`; empty stays empty; up to 15 digits (larger digit counts are ignored) |
| any other pattern | `0` is a digit, `A` is a letter, other characters are literal separators: `00000-000`, `AA-0000` |

`phone` while typing is deterministic: up to 2 digits `(DD`; from 3 to 6 digits `(DD) NNNN`; from 7 to 10 digits `(DD) NNNN-NNNN` (landline); the 11th digit switches to `(DD) NNNNN-NNNN` (mobile), and 10 digits stays landline. `money` inserts no currency symbol: use `.input-group` with an `.input-addon` for `R$`, and remember the form sends the formatted text. Invalid characters are ignored (never accepted into the value); fixed-length presets and patterns clamp to their length. Unknown mask names or patterns that are neither a preset nor a valid `0`/`A` pattern are ignored safely, leaving the field alone.

Existing values are formatted when the script loads. While editing, the caret stays after the same number of accepted characters; Backspace over a separator deletes the digit next to it instead of only the separator; a pasted formatted value is normalized. IME composition (`compositionstart`/`compositionend`) is not formatted mid-composition. A form `reset` formats the reset values again on the next microtask. Fields inserted later are handled by event delegation on their first input, paste or reset; dispatch `document.dispatchEvent(new Event('tk:init'))` to format their existing values immediately. The script has no public global, adds the `tk-js` class to `<html>` (as `ui.js` and `data.js` do), and in React a plain `<input data-mask>` works once the script loads.

Limitations: a mask formats, it does not validate (length and checksum like CPF or CNPJ remain application or business validation); the submitted value is formatted text; there is no date or time preset in this scope; only text-like `type` values are supported.

## Small behaviors

- `<button data-copy="#id">` copies the text or the value of an element (`data-copy-text` copies a fixed text), marks itself with `data-copied` for two seconds, announces the confirmation and fires `tk:copy` (`{ text }`).
- `<span class="field-count" data-count-for="id">` shows the length of a field against its `maxlength`, or against `data-max` for a limit that warns without blocking.
- `data-combobox-filter` on a `[data-combobox]` opens and filters the list as people type.
- `<a data-open="id" href="/page">` opens the dialog, and goes to the page when there is no JavaScript.
- Escape hides a visible `data-tooltip` without moving the pointer or the focus.

Also in the package: `.status` (a live state with a dot, `status-pulse` while in progress), `.diff` (changed lines with `data-diff="add|del|hunk"`), `progress-indeterminate`, `steps-vertical`, `data-valid="true"` with `.field-success` on a checked field, and `aria-disabled="true"` on menu items and options.

## Brands

Brand presets change only the hue and chroma of the brand palette:

```html
<html data-brand="signal">   <!-- default -->
<html data-brand="violet">
<html data-brand="emerald">
<html data-brand="rose">
<html data-brand="ember">
<html data-brand="graphite">
```

Combine them with any theme: `<html data-theme="dark" data-brand="violet">`. To add a brand, add an entry to `brandPresets` in `ui.config.mjs`.

## Effects

Optional primitives for one featured element per area: `surface-glass`, `border-gradient`, `border-beam`, the backgrounds `bg-grid`, `bg-dots`, `bg-mesh`, `bg-noise` and `glow`, plus `segmented`, `divider-label`, `text-shimmer` and `btn-shine`. Every animated effect stops under `prefers-reduced-motion: reduce`. The live examples are on the Effects page of the documentation. Entrances belong to `@tupik/ui-motion` (`data-motion`); this package observes nothing on scroll.

## Motion

- Overlays (`dialog.modal`, `.drawer`, `.popover`, `.dropdown-menu`, `.toast`) enter with `@starting-style` and `allow-discrete` transitions. Browsers without support show them without the transition.
- A global rule under `prefers-reduced-motion: reduce` cuts animation and transition durations to 0.01ms, and each animated component has its own block.

## Build and test

```bash
pnpm --filter @tupik/ui build       # writes dist/ui.css, ui.min.css, ui.js, ui.min.js, data.js, data.min.js, mask.js, mask.min.js, qr.js, qr.min.js, css/<group>(.min).css, css/base.scoped(.min).css, classes.txt, manifest.json
pnpm --filter @tupik/ui test        # build checks: layers, tokens only, effects, reduced motion
pnpm --filter @tupik/ui typecheck   # the scripts with // @ts-check
```

`ui.config.mjs` holds every token (spacing, radii, shadows, type scale, palettes, themes and brand presets). The components live in `src/components/*.css`; the order of the files is set by `COMPONENTS` in `scripts/build.mjs`.

## Versioning and stability

`@tupik/ui` is 0.x. Within it:

- A minor release (0.1 to 0.2) may change behaviour, class names and tokens, and may remove what an earlier minor announced.
- A patch release (0.1.5 to 0.1.6) never breaks a documented class, token or script.
- A removal is announced one minor ahead: the release before it notes the deprecation in the CHANGELOG, and the next minor removes it.
- Version 1.0 comes when its public components and tokens are stable. From then on they change only in a major release.

## License

MIT

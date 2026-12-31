# @tupik/ui-motion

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

No changes in this release.

## 0.6.1

No changes in this release.

## 0.6.0

No changes in this release.

## 0.5.0

No changes in this release.

## 0.4.0

No changes in this release.

## 0.3.0

No changes in this release.

## 0.2.0

### Patch Changes

- 4b4662c: Write the built CSS and JS files atomically (temporary file + rename), so parallel builds and tests never read a half-written or truncated file.

## 0.1.8

No changes in this release.

## 0.1.7

No changes in this release.

## 0.1.6

### Patch Changes

- 1a3585b: `@tupik/ui-blocks` and `@tupik/ui-charts` now publish minified CSS (`dist/blocks.min.css` and `dist/charts.min.css`, exported as `./min`), with a licence banner. The four UI packages share one CSS minifier that keeps quoted strings and licence comments intact.

## 0.1.5

No changes in this release.

## 0.1.4

No changes in this release.

## 0.1.3

### Patch Changes

- b8d8297: New effects, all opt-in and off under reduced motion: pointer spotlight (`.motion-spotlight`), a border that lights up near the pointer (`.motion-glow`), focus cards (`.motion-focus`), a magnetic wrapper (`.motion-magnetic`), an odometer (`data-odometer`), a sliding indicator for tabs, pill tabs and the segmented control (`.motion-indicator`), word reveal with blur (`data-motion-text="blur"`), parallax columns driven by the scroll (`.motion-columns`) and animated icons (`.motion-icon-ring`, `-spin`, `-bounce`, `-nudge`, `-draw`). Pointer effects only run with a mouse or pen, through one delegated listener. The script gains `TupikMotion.use(plugin)` and `TupikMotion.auto` (the handle of the automatic `init()`), and the first `init()` now runs after the whole file has loaded. `destroy()` now leaves the page readable: entrances that never came into view are shown, word-split text goes back to plain text, and a later `init()` sets the elements up again. `.motion-tilt` now runs through the same delegated pointer listener, `data-magnetic-strength` is clamped between 0 and 1, and `readMs` is also exposed as `readNonNegative`.

## 0.1.2

No changes in this release.

## 0.1.1

No changes in this release.

## 0.1.0

### Minor Changes

- 26eb247: Tupik UI, first release: `@tupik/ui` (tokens, components, layout and utilities in one CSS file, with an optional script), `@tupik/ui-motion` (entrances, stagger, scroll and micro animations), `@tupik/ui-charts` (SVG charts as a web component), `@tupik/ui-icons` (stroke icon sprite) and `@tupik/ui-blocks` (ready sections and page templates). Docs at https://tupik.org/ui/.

### Patch Changes

- 26eb247: Revelação em salto de scroll: um elemento que passa do viewport para cima dele sem nunca intersectar (link com âncora, posição de scroll restaurada, tecla End ou toque rápido) ficava invisível para sempre. O IntersectionObserver não entrega entrada nesse salto, então o `motion.js` passou a revelar também o que já passou: na primeira entrada, quando ela chega com o retângulo acima da tela, e por uma varredura passiva de scroll/resize (no máximo uma por quadro), que também cobre a página aberta já rolada.
- 26eb247: Revisão dos pacotes de UI:
  
  - `@tupik/ui`: `data-open` não chama `showModal()` num `<dialog>` que já está aberto (lançava `InvalidStateError`).
  - `@tupik/ui-charts`: o valor do ponto focado pelo teclado é anunciado numa região `aria-live` (o tooltip visual segue `aria-hidden`).
  - `@tupik/ui-motion`: `destroy()` cancela os quadros dos contadores (mostrando o valor final) e remove as cópias do marquee; cópias de `<svg>` ficam `inert` como as de HTML.

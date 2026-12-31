# @tupik/ui-charts

## 0.14.1

No changes in this release.

## 0.14.0

No changes in this release.

## 0.13.0

### Minor Changes

- ee6834e: Add mixed bar/line/area series (`data-type`), a secondary right-hand value axis (`data-axis="right"`), dashed and dotted line styles (`data-dash`), opt-in value labels (`value-labels`), and guarded custom-element registration so the module can be imported in Node or server-side rendering without a DOM. Document imperative mounting for Preact and React.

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
- 4034d5e: `@tupik/ui-charts`: a table without `<thead>` keeps its first row of data, which was read as a header and lost. A first row made
  only of `<th>`, or only of text, is still the header. Without a header the series have no names, or are numbered when there is
  more than one, and rows in `<tfoot>` are left out as in a table with `<thead>`.
  
  `@tupik/ui`: the page skeleton in `AGENTS.md` uses only classes of this package.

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

No changes in this release.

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

### Patch Changes

- 2fe7aed: Fix an endless redraw loop in `<tk-chart>`: after a resize or attribute change, replacing the SVG (or updating the tooltip or live region) was read as a data change, so the chart redrew every frame and keyboard navigation snapped back to the last point. Mutations are now classified by where they happen. Changing a cell's `data-value` now redraws the chart.

## 0.1.3

No changes in this release.

## 0.1.2

No changes in this release.

## 0.1.1

No changes in this release.

## 0.1.0

### Minor Changes

- 26eb247: Tupik UI, first release: `@tupik/ui` (tokens, components, layout and utilities in one CSS file, with an optional script), `@tupik/ui-motion` (entrances, stagger, scroll and micro animations), `@tupik/ui-charts` (SVG charts as a web component), `@tupik/ui-icons` (stroke icon sprite) and `@tupik/ui-blocks` (ready sections and page templates). Docs at https://tupik.org/ui/.

### Patch Changes

- 26eb247: Revisão dos pacotes de UI:
  
  - `@tupik/ui`: `data-open` não chama `showModal()` num `<dialog>` que já está aberto (lançava `InvalidStateError`).
  - `@tupik/ui-charts`: o valor do ponto focado pelo teclado é anunciado numa região `aria-live` (o tooltip visual segue `aria-hidden`).
  - `@tupik/ui-motion`: `destroy()` cancela os quadros dos contadores (mostrando o valor final) e remove as cópias do marquee; cópias de `<svg>` ficam `inert` como as de HTML.

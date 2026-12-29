# @tupik/ui-charts

Charts for Tupik UI: line, area, bar, donut, pie, gauge and sparkline as a zero-dependency custom element. Each chart is drawn from a plain HTML `<table>` placed inside it, so the data stays readable without JavaScript, and the colors come from the Tupik theme tokens.

- Documentation: https://tupik.org/ui/docs/charts/
- Part of [Tupik UI](https://tupik.org/ui/) (`@tupik/ui`); it is optional and loads on its own.

## Install

Via npm (bundlers, build tools):

```bash
npm install @tupik/ui-charts
```

```js
import '@tupik/ui-charts';        // dist/charts.js, registers <tk-chart> and <tk-sparkline>
import '@tupik/ui-charts/css';    // dist/charts.css
```

Via a plain `<link>` and `<script>` (no build step):

```html
<link rel="stylesheet" href="https://tupik.org/ui/assets/charts.css">
<script type="module" src="https://tupik.org/ui/assets/charts.js"></script>
```

The table is the data source. The element draws an SVG next to it and hides the table visually, but keeps it for screen readers and for copying.

## Chart types

The first column holds the labels and each other column is one series, named by its header. Put the header in `<thead>`. Without one, a first row made only of `<th>`, or only of text, is still read as the header; any other first row is data, and the series have no names (they are numbered when there is more than one). Rows in `<tfoot>` are not drawn. The `type` attribute chooses the chart. Give a table a `<caption>` to name the chart for screen readers (see [Accessibility](#accessibility)).

### Line

```html
<tk-chart type="line">
  <table>
    <caption>Visits per month</caption>
    <thead><tr><th>Month</th><th>Visits</th></tr></thead>
    <tbody>
      <tr><td>Jan</td><td>1200</td></tr>
      <tr><td>Feb</td><td>1850</td></tr>
      <tr><td>Mar</td><td>1640</td></tr>
    </tbody>
  </table>
</tk-chart>
```

Lines are smoothed by default; add `curve="linear"` for straight segments. Use `format="compact"` for values such as 1.2K. With several series, the legend with their names is shown by default.

### Area

Same markup as the line chart, with `type="area"`. Each series is filled from the line down to the baseline. Use `stacked` to stack the series.

```html
<tk-chart type="area" stacked>
  <table>...</table>
</tk-chart>
```

### Bar

Vertical bars by default. Use `layout="horizontal"` for horizontal bars and `stacked` to stack the series; without `stacked` the series are grouped side by side.

```html
<tk-chart type="bar" colors="success danger">
  <table>
    <caption>Orders</caption>
    <thead><tr><th>Week</th><th>Delivered</th><th>Returned</th></tr></thead>
    <tbody>
      <tr><td>W1</td><td>42</td><td>3</td></tr>
      <tr><td>W2</td><td>51</td><td>5</td></tr>
    </tbody>
  </table>
</tk-chart>
```

### Mixed series (combo)

On a `line`, `area` or `bar` chart, a series column can choose its own type with `data-type="bar|line|area"` on its header cell; the chart's `type` is the default for series without `data-type`. Bars and lines/areas share the same category axis and plot. The JSON form accepts `type`, `axis` and `dash` on each series object.

```html
<tk-chart type="bar" height="280">
  <table>
    <caption>Revenue and conversion rate</caption>
    <thead>
      <tr>
        <th>Month</th>
        <th>Revenue</th>
        <th data-type="line" data-axis="right" data-dash="dashed">Conversion</th>
      </tr>
    </thead>
    <tbody>
      <tr><td>Jan</td><td>18400</td><td>0.12</td></tr>
      <tr><td>Feb</td><td>19850</td><td>0.15</td></tr>
      <tr><td>Mar</td><td>22300</td><td>0.18</td></tr>
    </tbody>
  </table>
</tk-chart>
```

Mixed charts use the vertical layout: `layout="horizontal"` applies only when every series is a bar, and mixed charts fall back to vertical. With `stacked`, bars stack with bars and areas stack with areas; lines are never stacked. Per-series options are ignored by sparklines, donuts, pies and gauges.

### Secondary (right-hand) axis

Add `data-axis="right"` to a series header cell (or `"axis": "right"` in JSON) to put that series on a right-hand value axis with its own ticks and scale. Left and right series share the category axis and are scaled independently. Both axes use the chart's `format`, `currency` and page locale. When no series asks for the right axis, only the left axis is drawn; when every series asks for the right axis, only the right axis is drawn. The right axis is not used on horizontal bars, sparklines or radial charts.

### Dashed lines

Add `data-dash="dashed"` or `data-dash="dotted"` to a `line` or `area` series header cell (or `"dash": "dashed" | "dotted"` in JSON); an empty `data-dash` means `dashed`. The line and the area's top stroke use distinct dash patterns, and legend and tooltip swatches carry the same pattern, so series do not rely on color alone. Name series clearly in the table header; the table stays available to screen readers. Bars, sparklines and radial charts ignore `data-dash`.

### Value labels

Add the boolean `value-labels` attribute to a `bar`, `line` or `area` chart to draw the formatted value near each bar end or point. Labels use `format`, `currency` and the page locale, skip missing values, and are thinned or skipped when the category spacing is too narrow. The default is off, so existing charts do not change.

### Donut and pie

The first column names the slices and the first value column gives their sizes. `type="donut"` draws a ring with the total in the center, and `label` is written under the total; `type="pie"` draws a full disc.

```html
<tk-chart type="donut" label="Traffic sources">
  <table>
    <thead><tr><th>Source</th><th>Share</th></tr></thead>
    <tbody>
      <tr><td>Search</td><td>48</td></tr>
      <tr><td>Social</td><td>32</td></tr>
      <tr><td>Direct</td><td>20</td></tr>
    </tbody>
  </table>
</tk-chart>
```

### Gauge

A single value on a scale. It takes the value from the `value` attribute and the scale from `min` and `max`; there is no table.

```html
<tk-chart type="gauge" value="72" min="0" max="100" label="Goal completed"></tk-chart>
```

### Sparkline

A small line with no axes, meant for cards and table rows. `<tk-sparkline>` is the same as `<tk-chart type="sparkline">`.

```html
<tk-sparkline>
  <table>
    <caption>Last 7 days</caption>
    <thead><tr><th>Day</th><th>Visits</th></tr></thead>
    <tbody>
      <tr><td>Mon</td><td>12</td></tr>
      <tr><td>Tue</td><td>18</td></tr>
      <tr><td>Wed</td><td>15</td></tr>
    </tbody>
  </table>
</tk-sparkline>
```

## Attributes

| Attribute | Applies to | Values | Default |
| --- | --- | --- | --- |
| `type` | all | `line`, `area`, `bar`, `donut`, `pie`, `gauge`, `sparkline` | `line` |
| `label` | donut, gauge | Text drawn under the total of a donut or under the value of a gauge. Not drawn on other types, and not part of the accessible name (use a `<caption>`) | Empty |
| `height` | all | Pixels, from 24 to 1000 | 280 (gauge 180, sparkline 48) |
| `layout` | bar | `vertical`, `horizontal` | `vertical` |
| `stacked` | area, bar | Boolean attribute | Grouped or separate |
| `curve` | line, area | `smooth`, `linear` | `smooth` |
| `format` | all | `number`, `compact`, `percent`, `currency` | `number` |
| `currency` | format `currency` | ISO code, such as `BRL` or `USD` | `USD` |
| `legend` | all but gauge | `none` hides the legend | Shown with several series, and for donut and pie |
| `colors` | all | Space-separated palette names: `brand`, `accent`, `success`, `warning`, `danger`, `info`, `neutral` | Tokens `--tk-chart-1` to `--tk-chart-8` in order |
| `area` | line | Boolean attribute, fills the series under the line | Off |
| `min`, `max` | gauge | Numbers | 0 and 100 |
| `value` | gauge | Number. Without it the gauge draws nothing | None |
| `values` | all | Comma, semicolon or space-separated numbers, for a single series. Read before the table, so it wins when both are present | None |
| `value-labels` | bar, line, area | Boolean attribute, draws formatted values near bars and points, thinned when crowded | Off |

Numbers in the table may use `1,234.56` or `1.234,56`; the element reads both, as well as values with currency symbols and percent signs.

Per-series options live on the series header cell in the table, or on each series object in JSON:

| Where | Table header attribute | JSON field | Values |
| --- | --- | --- | --- |
| Series type | `data-type` | `type` | `bar`, `line`, `area` (defaults to the chart `type`) |
| Value axis | `data-axis` | `axis` | `left`, `right` |
| Stroke pattern | `data-dash` | `dash` | `dashed`, `dotted` (empty attribute and `true` mean `dashed`) |

## Data sources

The element looks for data in this order:

1. `values` attribute: a list of numbers for a single series.
2. `value` attribute: only for `type="gauge"`.
3. A `<script type="application/json">` child, for data built by a server or script.
4. The child `<table>`, which is the normal case.

Dates in the first column are shown with the page language. ISO labels such as `2026-03` or `2026-03-15` are formatted automatically.

## Theming

Each series uses the tokens `--tk-chart-1` to `--tk-chart-8`, defined in `charts.css` for light and dark themes. Change them in your own CSS to match a brand:

```css
:root {
  --tk-chart-1: #165a84;
  --tk-chart-2: #2889c6;
}
```

The `colors` attribute picks named palette entries instead, so the same chart follows the theme when it changes. Helper classes are included: `.chart-card`, `.chart-card-head`, `.chart-card-title`, `.chart-card-meta` and `.chart-legend`.

Charts redraw when their size changes (ResizeObserver) and when the table content or a cell's `data-value` changes (MutationObserver). The chart's own updates (tooltip, legend, the SVG itself) never trigger a redraw. Animations are drawn in only when the user has not asked for reduced motion.

## Accessibility

- Each chart's SVG has `role="img"` and an `aria-label`: the table's `<caption>` (if any), then a summary of the type, the number of points and the first and last value of each series. A donut or pie lists the share of each slice, and a gauge gives its value and scale. An `aria-label` on the element replaces the summary.
- The table stays in the document for screen readers and is visually hidden once the chart is drawn.
- The chart takes keyboard focus (its SVG has `tabindex="0"`). Arrow keys move between points or slices, Home and End jump to the first and last, and Escape hides the tooltip.
- The tooltip itself is `aria-hidden`. When the keyboard moves focus, the value of the current point (title and one line per series) goes to a visually hidden `aria-live="polite"` region, so screen readers announce it. Pointer movement does not announce, to keep the queue quiet.
- Tooltips and legends use `textContent`, so table data is never interpreted as HTML.
- Dashed and dotted series use distinct stroke and swatch patterns in addition to color; keep the series name in the table header and tooltip, and use `value-labels` when values need to be read next to the marks.

## Preact and React

`<tk-chart>` manages its own light DOM: it appends `.chart-view` (with the SVG), the tooltip, the live region and the legend as children of the custom element. Framework reconciliation must not own those children, or it will remove or overwrite them on the next render. Render an empty host and mount the chart imperatively in a ref/effect; do not add a framework dependency to this package.

```jsx
import { useEffect, useRef } from 'preact/hooks';
import '@tupik/ui-charts';

export function SalesChart() {
  const host = useRef(null);
  useEffect(() => {
    const chart = document.createElement('tk-chart');
    chart.setAttribute('type', 'bar');
    chart.setAttribute('value-labels', '');
    const table = document.createElement('table');
    const head = document.createElement('thead');
    head.innerHTML = '<tr><th>Month</th><th>Revenue</th></tr>';
    const body = document.createElement('tbody');
    body.innerHTML = '<tr><td>Jan</td><td>18400</td></tr><tr><td>Feb</td><td>19850</td></tr>';
    table.append(head, body);
    chart.append(table);
    host.current?.replaceChildren(chart);
  }, []);
  return <div ref={host} />;
}
```

In React, use the same pattern with `useEffect` and `useRef` from `react`: return an empty `<div ref={host} />` and call `host.current.replaceChildren(chart)` inside the effect. Build table cells with DOM APIs (`textContent`) when the data comes from users.

## Browser support

Modern evergreen browsers with custom elements, ResizeObserver and `Intl.NumberFormat`. Without JavaScript the table still shows the data. Importing the module in Node or during server-side rendering is safe: custom element registration is guarded when `customElements` or `HTMLElement` is absent; instantiating `<tk-chart>` still requires a browser DOM.

## License

MIT

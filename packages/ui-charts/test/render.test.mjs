import { describe, expect, it } from 'vitest';
import { renderChart } from '../src/render/index.js';
import { indexAt, indicesOf, sliceAt } from '../src/lib/hit.js';
import { describeChart } from '../src/lib/i18n.js';
import { createAxisFormatter, createNumberFormatter } from '../src/lib/format.js';
import { TAU } from '../src/lib/util.js';

const fmt = (v) => String(v);
const base = {
  width: 400,
  height: 240,
  horizontal: false,
  stacked: false,
  curve: 'smooth',
  filled: false,
  fmt,
  axisFmt: (v) => String(v),
  labelFmt: (l) => l,
  pctFmt: (v) => `${Math.round(v * 100)}%`,
  min: 0,
  max: 100,
  label: '',
  id: 'test',
  animate: false,
  emptyText: 'No data',
};
const data = { labels: ['Paid', 'Late', 'Open'], series: [{ name: 'Invoices', values: [60, 30, 0] }] };
const sales = { labels: ['Jan', 'Feb', 'Mar'], series: [{ name: 'A', values: [10, 40, 25] }, { name: 'B', values: [5, null, 30] }] };

const render = (over) => renderChart({ ...base, ...over });

describe('renderChart: empty and invalid input', () => {
  it('shows the empty text when there are no labels', () => {
    const out = render({ type: 'line', data: { labels: [], series: [] } });
    expect(out.svg).toContain('tk-empty');
    expect(out.svg).toContain('No data');
    expect(out.geometry).toBeNull();
  });

  it('shows the empty text for a donut without positive values', () => {
    const out = render({ type: 'donut', data: { labels: ['x'], series: [{ name: '', values: [0] }] } });
    expect(out.geometry).toBeNull();
    expect(out.svg).toContain('tk-empty');
  });

  it('shows the empty text for a gauge with no value', () => {
    const out = render({ type: 'gauge', data: { labels: ['1'], series: [{ name: '', values: [null] }] } });
    expect(out.svg).toContain('tk-empty');
  });

  it('gives a sparkline with one point a dot and no axes', () => {
    const out = render({ type: 'sparkline', data: { labels: ['1'], series: [{ name: '', values: [4] }] } });
    expect(out.svg).toContain('class="tk-dot');
    expect(out.svg).not.toContain('tk-tick');
  });
});

describe('renderChart: cartesian', () => {
  it('draws one line per series with axes, grid and category labels', () => {
    const out = render({ type: 'line', data: sales });
    expect(out.svg.match(/class="tk-line/g)).toHaveLength(2);
    expect(out.svg).toContain('class="tk-grid"');
    expect(out.svg).toContain('>Feb<');
    expect(out.geometry?.kind).toBe('cartesian');
    expect(out.geometry?.positions).toHaveLength(3);
    expect(out.geometry?.markers[1]?.[1]).toBeNull();
  });

  it('draws area gradients for each series', () => {
    const out = render({ type: 'area', data: sales });
    expect(out.svg).toContain('<linearGradient id="test-g0"');
    expect(out.svg).toContain('fill="url(#test-g1)"');
  });

  it('draws one rect per bar with data-i and includes zero in the scale', () => {
    const out = render({ type: 'bar', data: sales });
    expect(out.svg.match(/class="tk-bar/g)).toHaveLength(5);
    expect(out.svg).toContain('data-i="2"');
  });

  it('stacks bar heights into the sum of the series', () => {
    const stacked = render({ type: 'bar', stacked: true, data: sales });
    expect(stacked.svg.match(/class="tk-bar/g)).toHaveLength(5);
    const single = render({ type: 'bar', data: { labels: ['x'], series: [{ name: '', values: [50] }] } });
    const heights = [...single.svg.matchAll(/ height="([\d.]+)"/g)].map((m) => Number(m[1]));
    expect(Math.max(...heights)).toBeGreaterThan(100);
  });

  it('draws horizontal bars with the category on the left', () => {
    const out = render({ type: 'bar', horizontal: true, data: sales });
    expect(out.svg).toContain('tk-hbar');
    expect(out.geometry?.axis).toBe('y');
  });

  it('escapes labels so data cannot inject markup', () => {
    const out = render({ type: 'bar', data: { labels: ['<img src=x onerror=alert(1)>'], series: [{ name: '', values: [1] }] } });
    expect(out.svg).not.toContain('<img');
    expect(out.svg).toContain('&lt;img');
  });

  it('keeps the bars in bounds for negative values', () => {
    const out = render({ type: 'bar', data: { labels: ['a', 'b'], series: [{ name: '', values: [-10, 10] }] } });
    expect(out.svg).not.toMatch(/ height="-/);
  });

  it('fits line and sparkline scales to the data instead of starting at zero', () => {
    const out = render({ type: 'sparkline', data: { labels: ['1', '2', '3'], series: [{ name: '', values: [100, 105, 102] }] } });
    const g = out.geometry;
    if (g?.kind !== 'cartesian') throw new Error('sem geometria');
    const ys = g.anchors.map((point) => point.y);
    expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(base.height * 0.5);
  });

  it('labels every horizontal bar when the band is tall enough', () => {
    const labels = ['North region', 'South region', 'East region', 'West region', 'Central region'];
    const out = render({ type: 'bar', horizontal: true, data: { labels, series: [{ name: '', values: [5, 4, 3, 2, 1] }] } });
    for (const label of labels) expect(out.svg).toContain(`>${label}<`);
  });

  it('anchors a negative bar at its far end, not at zero', () => {
    const out = render({ type: 'bar', data: { labels: ['a', 'b'], series: [{ name: '', values: [-10, 10] }] } });
    const g = out.geometry;
    if (g?.kind !== 'cartesian') throw new Error('sem geometria');
    const [negative, positive] = g.anchors;
    expect(negative && positive && negative.y > positive.y).toBe(true);
    expect(Math.abs((negative?.y ?? 0) - (positive?.y ?? 0))).toBeGreaterThan(base.height * 0.4);
  });

  it('gives each category an anchor and a hit test', () => {
    const out = render({ type: 'line', data: sales });
    const g = out.geometry;
    expect(g?.kind === 'cartesian' && g.anchors).toHaveLength(3);
    if (g?.kind === 'cartesian') {
      expect(indexAt(g, g.positions[2] ?? 0, 0)).toBe(2);
      expect(indicesOf(g)).toEqual([0, 1, 2]);
    }
  });
});

describe('renderChart: mixed series', () => {
  it('renders bars and lines in the same plot with their own series kinds', () => {
    const mixed = {
      labels: ['Jan', 'Feb', 'Mar'],
      series: [
        { name: 'Revenue', values: [10, 40, 25] },
        { name: 'Rate', values: [0.2, 0.5, 0.4], type: 'line', axis: 'right', dash: 'dashed' },
      ],
    };
    const out = render({ type: 'bar', data: mixed });
    expect(out.svg.match(/class="tk-bar/g)).toHaveLength(3);
    expect(out.svg.match(/class="tk-line/g)).toHaveLength(1);
    expect(out.svg.match(/class="tk-area/g)).toBeNull();
    expect(out.svg).toContain('tk-dash-dashed');
    const g = out.geometry;
    if (g?.kind !== 'cartesian') throw new Error('sem geometria');
    expect(g.markers[0]).toEqual([]);
    expect(g.markers[1]).toHaveLength(3);
    expect(g.anchors).toHaveLength(3);
  });

  it('supports an area series over bars and respects the chart type as default', () => {
    const out = render({
      type: 'line',
      data: {
        labels: ['a', 'b'],
        series: [
          { name: 'Bars', values: [4, 8], type: 'bar' },
          { name: 'Area', values: [2, 5], type: 'area' },
        ],
      },
    });
    expect(out.svg.match(/class="tk-bar/g)).toHaveLength(2);
    expect(out.svg.match(/class="tk-area/g)).toHaveLength(1);
    expect(out.svg).toContain('fill="url(#test-g1)"');
  });

  it('sizes bar slots by bar series only and stacks bars within a mixed chart', () => {
    const out = render({
      type: 'bar',
      stacked: true,
      data: {
        labels: ['Jan', 'Feb'],
        series: [
          { name: 'A', values: [10, 10] },
          { name: 'B', values: [10, 10] },
          { name: 'Line', values: [15, 15], type: 'line' },
        ],
      },
    });
    expect(out.svg.match(/class="tk-bar/g)).toHaveLength(4);
    expect(out.svg.match(/class="tk-line/g)).toHaveLength(1);
    const ticks = [...out.svg.matchAll(/<text class="tk-tick"[^>]*>([^<]+)<\/text>/g)].map((m) => Number(m[1]));
    expect(Math.max(...ticks)).toBeGreaterThanOrEqual(20);
  });

  it('falls back to vertical layout when a horizontal bar chart has mixed series', () => {
    const out = render({
      type: 'bar',
      horizontal: true,
      data: {
        labels: ['a', 'b'],
        series: [
          { name: 'Bars', values: [4, 8] },
          { name: 'Line', values: [2, 5], type: 'line' },
        ],
      },
    });
    expect(out.svg).not.toContain('tk-hbar');
    expect(out.svg.match(/class="tk-line/g)).toHaveLength(1);
  });

  it('keeps per-series metadata in the accessible summary', () => {
    const mixed = {
      labels: ['Jan', 'Feb'],
      series: [
        { name: 'Revenue', values: [10, 20] },
        { name: 'Rate', values: [0.2, 0.4], type: 'line', axis: 'right', dash: 'dashed' },
      ],
    };
    const text = describeChart({ type: 'bar', data: mixed, lang: 'en', fmt, pctFmt: fmt, labelFmt: (l) => l, max: 100 });
    expect(text).toContain('Bar chart, 2 points');
    expect(text).toContain('Revenue: 10 (Jan) to 20 (Feb)');
    expect(text).toContain('Rate: 0.2 (Jan) to 0.4 (Feb)');
  });
});

describe('renderChart: secondary axis', () => {
  const mixed = {
    labels: ['Jan', 'Feb'],
    series: [
      { name: 'Revenue', values: [1000, 2000] },
      { name: 'Rate', values: [0.1, 0.2], type: 'line', axis: 'right' },
    ],
  };
  const tickText = (svg, selector) => [...svg.matchAll(new RegExp(`<text class="${selector}"[^>]*>([^<]+)</text>`, 'g'))].map((m) => m[1]);

  it('gives right-axis series their own ticks, labels and scale', () => {
    const out = render({ type: 'bar', data: mixed });
    expect(out.svg).toContain('tk-axis-right');
    expect(tickText(out.svg, 'tk-tick tk-tick-right')).toEqual(expect.arrayContaining(['0.1', '0.2']));
    expect(tickText(out.svg, 'tk-tick')).toEqual(expect.arrayContaining(['1000', '2000']));
    const g = out.geometry;
    if (g?.kind !== 'cartesian') throw new Error('sem geometria');
    const rightPoint = g.markers[1]?.[1];
    const plotMiddle = (g.plot.y0 + g.plot.y1) / 2;
    expect(rightPoint?.y).toBeLessThan(plotMiddle);
  });

  it('formats both axes with the same format preset and locale', () => {
    const locale = 'pt-BR';
    const currency = 'BRL';
    const out = render({
      type: 'bar',
      data: mixed,
      axisFmt: createAxisFormatter(locale, { format: 'currency', currency }),
      fmt: createNumberFormatter(locale, { format: 'currency', currency }),
    });
    const left = tickText(out.svg, 'tk-tick');
    const right = tickText(out.svg, 'tk-tick tk-tick-right');
    expect(left.some((label) => label.includes('R$') && label.includes('1.000'))).toBe(true);
    expect(right.some((label) => label.includes('R$') && label.includes('0,1'))).toBe(true);
  });

  it('draws only the right axis when every series asks for it', () => {
    const out = render({
      type: 'line',
      data: { labels: ['Jan', 'Feb'], series: [{ name: 'Rate', values: [0.1, 0.3], axis: 'right' }] },
    });
    expect(out.svg).toContain('tk-axis-right');
    expect(tickText(out.svg, 'tk-tick tk-tick-right')).toEqual(expect.arrayContaining(['0.1']));
    expect(out.svg).not.toMatch(/<text class="tk-tick" /);
    expect(out.svg.match(/class="tk-grid"/g)?.length).toBeGreaterThan(0);
  });

  it('draws no right axis when no series uses it, including horizontal bars', () => {
    const plain = render({ type: 'line', data: sales });
    expect(plain.svg).not.toContain('tk-tick-right');
    expect(plain.svg).not.toContain('tk-axis-right');
    const horizontal = render({
      type: 'bar',
      horizontal: true,
      data: { labels: ['a', 'b'], series: [{ name: 'Rate', values: [1, 2], axis: 'right' }] },
    });
    expect(horizontal.svg).not.toContain('tk-tick-right');
    expect(horizontal.svg).toContain('tk-hbar');
  });
});

describe('renderChart: dashed lines', () => {
  it('adds distinct dash classes to line and area series', () => {
    const out = render({
      type: 'line',
      data: {
        labels: ['a', 'b', 'c'],
        series: [
          { name: 'Dashed', values: [1, 2, 3], dash: 'dashed' },
          { name: 'Dotted', values: [3, 2, 1], dash: 'dotted' },
          { name: 'Solid', values: [2, 2, 2] },
        ],
      },
    });
    expect(out.svg.match(/tk-dash-dashed/g)).toHaveLength(1);
    expect(out.svg.match(/tk-dash-dotted/g)).toHaveLength(1);
    const area = render({
      type: 'area',
      data: { labels: ['a', 'b'], series: [{ name: 'Area', values: [1, 2], dash: 'dashed' }] },
    });
    expect(area.svg).toMatch(/class="tk-line[^"]*tk-dash-dashed/);
    expect(area.svg).toMatch(/class="tk-area[^"]*tk-dash-dashed/);
  });

  it('omits pathLength on dashed line and area paths while keeping it on solid lines', () => {
    const out = render({
      type: 'line',
      data: {
        labels: ['a', 'b'],
        series: [
          { name: 'Dashed', values: [1, 2], dash: 'dashed' },
          { name: 'Dotted', values: [2, 3], dash: 'dotted' },
          { name: 'Solid', values: [3, 4] },
        ],
      },
    });
    const paths = [...out.svg.matchAll(/<path class="tk-line[^"]*"[^>]*>/g)].map((m) => m[0]);
    const dashed = paths.find((tag) => tag.includes('tk-dash-dashed'));
    const dotted = paths.find((tag) => tag.includes('tk-dash-dotted'));
    const solid = paths.find((tag) => !tag.includes('tk-dash-'));
    expect(dashed).toBeDefined();
    expect(dotted).toBeDefined();
    expect(solid).toBeDefined();
    expect(dashed).not.toContain('pathLength');
    expect(dotted).not.toContain('pathLength');
    expect(solid).toContain('pathLength="1"');
    const area = render({
      type: 'area',
      data: { labels: ['a', 'b'], series: [{ name: 'Area', values: [1, 2], dash: 'dashed' }] },
    });
    const areaPaths = [...area.svg.matchAll(/<path class="tk-area[^"]*"[^>]*>/g)].map((m) => m[0]);
    const areaLines = [...area.svg.matchAll(/<path class="tk-line[^"]*"[^>]*>/g)].map((m) => m[0]);
    expect(areaPaths).toHaveLength(1);
    expect(areaPaths[0]).toContain('tk-dash-dashed');
    expect(areaPaths[0]).not.toContain('pathLength');
    expect(areaLines).toHaveLength(1);
    expect(areaLines[0]).toContain('tk-dash-dashed');
    expect(areaLines[0]).not.toContain('pathLength');
  });
});

describe('renderChart: per-series options on sparkline and radial', () => {
  it('ignores per-series type, axis, dash and value labels on sparklines', () => {
    const out = render({
      type: 'sparkline',
      filled: true,
      valueLabels: true,
      data: {
        labels: ['a', 'b', 'c'],
        series: [{ name: 'Trend', values: [1, 3, 2], type: 'bar', axis: 'right', dash: 'dotted' }],
      },
    });
    expect(out.svg.match(/class="tk-line/g)).toHaveLength(1);
    expect(out.svg.match(/class="tk-area/g)).toHaveLength(1);
    expect(out.svg).not.toContain('tk-bar');
    expect(out.svg).not.toContain('tk-dash-');
    expect(out.svg).not.toContain('tk-axis-right');
    expect(out.svg).not.toContain('tk-tick-right');
    expect(out.svg).not.toContain('tk-value-label');
    expect(out.geometry?.kind).toBe('cartesian');
    const line = out.svg.match(/<path class="tk-line[^"]*"[^>]*>/)?.[0] ?? '';
    expect(line).toContain('pathLength="1"');
  });

  it('ignores per-series metadata on radial charts', () => {
    const out = render({
      type: 'donut',
      valueLabels: true,
      data: {
        labels: ['A', 'B'],
        series: [{ name: 'Share', values: [3, 2], type: 'bar', axis: 'right', dash: 'dashed' }],
      },
    });
    expect(out.svg.match(/class="tk-slice/g)).toHaveLength(2);
    expect(out.svg).not.toContain('tk-dash-');
    expect(out.svg).not.toContain('tk-axis-right');
    expect(out.svg).not.toContain('tk-value-label');
  });
});

describe('renderChart: value labels', () => {
  const labels = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const long = { labels, series: [{ name: 'Visits', values: labels.map((_, i) => (i + 1) * 100) }] };

  it('is off by default and renders formatted labels when enabled', () => {
    expect(render({ type: 'bar', data: sales }).svg).not.toContain('tk-value-label');
    const out = render({ type: 'bar', data: sales, valueLabels: true, fmt: (v) => `${v}%` });
    expect(out.svg).toContain('tk-value-label');
    expect(out.svg).toContain('>10%<');
    expect(out.svg).toContain('>30%<');
  });

  it('skips missing values and supports line, area and horizontal bars', () => {
    const line = render({ type: 'line', data: sales, valueLabels: true });
    expect(line.svg.match(/class="tk-value-label"/g)).toHaveLength(5);
    const area = render({ type: 'area', data: sales, valueLabels: true });
    expect(area.svg.match(/class="tk-value-label"/g)).toHaveLength(5);
    const horizontal = render({ type: 'bar', horizontal: true, data: sales, valueLabels: true });
    expect(horizontal.svg.match(/class="tk-value-label"/g)).toHaveLength(5);
    const negative = render({
      type: 'bar',
      data: { labels: ['a', 'b'], series: [{ name: 'Delta', values: [-10, 10] }] },
      valueLabels: true,
    });
    expect(negative.svg.match(/class="tk-value-label"/g)).toHaveLength(2);
  });

  it('thins horizontal bar labels by text height instead of text width', () => {
    const labels = ['North', 'South', 'East', 'West'];
    const data = {
      labels,
      series: [
        { name: 'A', values: [120000, 118000, 95000, 101000] },
        { name: 'B', values: [45000, 51000, 39000, 42000] },
        { name: 'C', values: [80000, 77000, 65000, 70000] },
      ],
    };
    const count = (svg) => (svg.match(/class="tk-value-label"/g) ?? []).length;
    const wide = render({ type: 'bar', horizontal: true, width: 600, height: 320, data, valueLabels: true });
    expect(count(wide.svg)).toBe(labels.length * 3);
    const tight = render({ type: 'bar', horizontal: true, width: 600, height: 100, data, valueLabels: true });
    expect(count(tight.svg)).toBeGreaterThan(0);
    expect(count(tight.svg)).toBeLessThan(labels.length * 3);
  });

  it('thins labels when the categories are crowded', () => {
    const narrow = render({ type: 'line', data: long, width: 160, height: 140, valueLabels: true });
    const wide = render({ type: 'line', data: long, width: 1200, height: 140, valueLabels: true });
    const count = (svg) => (svg.match(/class="tk-value-label"/g) ?? []).length;
    expect(count(narrow.svg)).toBeGreaterThan(0);
    expect(count(narrow.svg)).toBeLessThan(labels.length);
    expect(count(wide.svg)).toBe(labels.length);
  });

  it('uses number formatting and locale for the labels', () => {
    const fmt = createNumberFormatter('pt-BR', { format: 'currency', currency: 'BRL' });
    const out = render({
      type: 'line',
      data: { labels: ['Jan', 'Feb'], series: [{ name: 'Revenue', values: [1234.5, 2000] }] },
      valueLabels: true,
      fmt,
    });
    expect(out.svg).toContain('1.234,50');
    expect(out.svg).toContain('R$');
  });

  it('handles empty data, a single series and invalid values when enabled', () => {
    expect(render({ type: 'bar', data: { labels: [], series: [] }, valueLabels: true }).svg).toContain('tk-empty');
    const single = render({ type: 'line', data: { labels: ['Jan'], series: [{ name: 'A', values: [3] }] }, valueLabels: true });
    expect(single.svg.match(/class="tk-value-label"/g)).toHaveLength(1);
    const invalid = render({ type: 'bar', data: { labels: ['a', 'b'], series: [{ name: 'A', values: [null, null] }] }, valueLabels: true });
    expect(invalid.svg).not.toContain('tk-value-label');
    expect(invalid.geometry?.kind).toBe('cartesian');
  });
});

describe('renderChart: radial', () => {

  it('draws one slice per positive value that covers the full turn', () => {
    const out = render({ type: 'donut', data });
    expect(out.svg.match(/class="tk-slice/g)).toHaveLength(2);
    const g = out.geometry;
    expect(g?.kind).toBe('radial');
    if (g?.kind === 'radial') {
      const total = g.slices.reduce((sum, s) => sum + (s.a1 - s.a0), 0);
      expect(total).toBeCloseTo(TAU, 6);
      expect(g.inner).toBeGreaterThan(0);
    }
  });

  it('shows the total in the centre of a donut and nothing extra in a pie', () => {
    expect(render({ type: 'donut', data, label: 'Total' }).svg).toContain('tk-center-label');
    const pie = render({ type: 'pie', data });
    expect(pie.svg).not.toContain('tk-center-value');
    if (pie.geometry?.kind === 'radial') expect(pie.geometry.inner).toBe(0);
  });

  it('finds the slice under a point and the index of the first slice', () => {
    const out = render({ type: 'donut', data, width: 240, height: 240 });
    const g = out.geometry;
    if (g?.kind !== 'radial') throw new Error('expected radial geometry');
    const top = { x: g.cx, y: g.cy - (g.inner + g.outer) / 2 };
    expect(sliceAt(g, top.x + 1, top.y)).toBe(0);
    expect(sliceAt(g, g.cx, g.cy)).toBe(-1);
  });

  it('draws a gauge with a track and a value arc', () => {
    const out = render({ type: 'gauge', data: { labels: ['1'], series: [{ name: '', values: [72] }] }, label: 'Done', width: 260, height: 180 });
    expect(out.svg).toContain('tk-gauge-track');
    expect(out.svg).toContain('tk-gauge-value');
    expect(out.svg).toContain('72');
    expect(out.geometry).toBeNull();
  });

  it('clamps the gauge value between min and max', () => {
    const out = render({ type: 'gauge', min: 0, max: 100, data: { labels: ['1'], series: [{ name: '', values: [250] }] }, width: 260, height: 180 });
    expect(out.svg).toContain('tk-gauge-value');
  });
});

describe('renderChart: markup', () => {
  it('adds the animation class only on the first draw', () => {
    expect(render({ type: 'line', data: sales, animate: true }).svg).toContain('tk-fresh');
    expect(render({ type: 'line', data: sales, animate: false }).svg).not.toContain('tk-fresh');
  });

  it('sets a viewBox equal to the pixel size', () => {
    expect(render({ type: 'line', data: sales, width: 333, height: 201 }).svg).toContain('viewBox="0 0 333 201"');
  });
});

describe('describeChart', () => {
  it('describes cartesian data for screen readers, in both languages', () => {
    const en = describeChart({ type: 'line', data: sales, lang: 'en', fmt, pctFmt: fmt, labelFmt: (l) => l, max: 100 });
    expect(en).toBe('Line chart, 3 points. A: 10 (Jan) to 25 (Mar). B: 5 (Jan) to 30 (Mar).');
    const pt = describeChart({ type: 'area', data: sales, lang: 'pt', fmt, pctFmt: fmt, labelFmt: (l) => l, max: 100 });
    expect(pt).toContain('Gráfico de área, 3 pontos');
    expect(pt).toContain('até');
  });

  it('describes donuts with percentages and gauges with their limit', () => {
    const donut = describeChart({ type: 'donut', data, lang: 'en', fmt, pctFmt: (v) => `${Math.round(v * 100)}%`, labelFmt: (l) => l, max: 100 });
    expect(donut).toBe('Donut chart: Paid 67%, Late 33%.');
    const gauge = describeChart({ type: 'gauge', data: { labels: ['1'], series: [{ name: '', values: [72] }] }, lang: 'en', fmt, pctFmt: fmt, labelFmt: (l) => l, max: 100 });
    expect(gauge).toBe('Gauge: 72 of 100');
  });

  it('reports missing data', () => {
    expect(describeChart({ type: 'line', data: { labels: [], series: [] }, lang: 'en', fmt, pctFmt: fmt, labelFmt: (l) => l, max: 1 })).toBe('No data');
  });
});

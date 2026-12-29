// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { legendItems, tooltipContent } from '../src/element/overlay.js';
import { buildLegend, fillTooltip } from '../src/element/tooltip.js';

const data = {
  labels: ['Jan', 'Feb'],
  series: [
    { name: 'Revenue', values: [10, 20] },
    { name: 'Rate', values: [0.2, 0.4], type: 'line', axis: 'right', dash: 'dashed' },
  ],
};
const geometry = { kind: 'cartesian', axis: 'x', positions: [10, 20], anchors: [], markers: [[], []], plot: { x0: 0, x1: 30, y0: 0, y1: 30 } };
const fmt = (value) => String(value);
const pctFmt = (value) => `${Math.round(value * 100)}%`;

describe('series metadata in tooltips and legends', () => {
  it('keeps the series name, value and dash on tooltip rows', () => {
    const content = tooltipContent({ type: 'bar', data, geometry, fmt, pctFmt, labelLong: (label) => label, noValue: '–' }, 1);
    expect(content).toEqual({
      title: 'Feb',
      rows: [
        { cls: 'tk-c0', name: 'Revenue', value: '20' },
        { cls: 'tk-c1', name: 'Rate', value: '0.4', dash: 'dashed' },
      ],
    });
  });

  it('propagates dash to legend items and to the rendered legend and tooltip swatches', () => {
    const items = legendItems({ type: 'bar', data, geometry, pctFmt });
    expect(items).toEqual([
      { cls: 'tk-c0', name: 'Revenue' },
      { cls: 'tk-c1', name: 'Rate', dash: 'dashed' },
    ]);
    const legend = buildLegend(items);
    expect(legend.querySelectorAll('li')).toHaveLength(2);
    expect(legend.querySelector('li[data-dash="dashed"] .chart-swatch')?.classList.contains('tk-dash-dashed')).toBe(true);
    const tooltip = document.createElement('div');
    fillTooltip(tooltip, 'Feb', tooltipContent({ type: 'bar', data, geometry, fmt, pctFmt, labelLong: (l) => l, noValue: '–' }, 1).rows);
    expect(tooltip.querySelector('.chart-tooltip-row .tk-dash-dashed')).not.toBeNull();
    expect(tooltip.querySelectorAll('.chart-tooltip-row')).toHaveLength(2);
  });

  it('ignores dash on bar series in tooltips and legends, including mixed charts', () => {
    const mixed = {
      labels: ['Jan', 'Feb'],
      series: [
        { name: 'Revenue', values: [10, 20], dash: 'dashed' },
        { name: 'Rate', values: [1, 2], type: 'line', dash: 'dotted' },
      ],
    };
    const content = tooltipContent({ type: 'bar', data: mixed, geometry, fmt, pctFmt, labelLong: (label) => label, noValue: '–' }, 1);
    expect(content.rows).toEqual([
      { cls: 'tk-c0', name: 'Revenue', value: '20' },
      { cls: 'tk-c1', name: 'Rate', value: '2', dash: 'dotted' },
    ]);
    expect(legendItems({ type: 'bar', data: mixed, geometry, pctFmt })).toEqual([
      { cls: 'tk-c0', name: 'Revenue' },
      { cls: 'tk-c1', name: 'Rate', dash: 'dotted' },
    ]);
    const explicit = legendItems({
      type: 'line',
      data: {
        labels: ['a', 'b'],
        series: [
          { name: 'Bars', values: [1, 2], type: 'bar', dash: 'dashed' },
          { name: 'Trend', values: [3, 4], dash: 'dotted' },
        ],
      },
      geometry,
      pctFmt,
    });
    expect(explicit).toEqual([
      { cls: 'tk-c0', name: 'Bars' },
      { cls: 'tk-c1', name: 'Trend', dash: 'dotted' },
    ]);
  });

  it('renders dotted swatches in the legend and tooltip', () => {
    const dotted = {
      labels: ['Jan', 'Feb'],
      series: [
        { name: 'A', values: [1, 2] },
        { name: 'B', values: [2, 3], dash: 'dotted' },
      ],
    };
    const legend = buildLegend(legendItems({ type: 'line', data: dotted, geometry, pctFmt }));
    expect(legend.querySelector('li[data-dash="dotted"] .chart-swatch')?.classList.contains('tk-dash-dotted')).toBe(true);
    const tooltip = document.createElement('div');
    fillTooltip(
      tooltip,
      'Jan',
      tooltipContent({ type: 'line', data: dotted, geometry, fmt, pctFmt, labelLong: (l) => l, noValue: '–' }, 0).rows,
    );
    expect(tooltip.querySelector('.chart-tooltip-row .tk-dash-dotted')).not.toBeNull();
  });

  it('ignores dash metadata on sparkline and radial series', () => {
    const spark = {
      labels: ['a', 'b'],
      series: [
        { name: 'Trend', values: [1, 2], dash: 'dashed' },
        { name: 'Other', values: [2, 3], dash: 'dotted' },
      ],
    };
    expect(legendItems({ type: 'sparkline', data: spark, geometry, pctFmt })).toEqual([
      { cls: 'tk-c0', name: 'Trend' },
      { cls: 'tk-c1', name: 'Other' },
    ]);
    const content = tooltipContent({ type: 'sparkline', data: spark, geometry, fmt, pctFmt, labelLong: (l) => l, noValue: '–' }, 0);
    expect(content.rows).toEqual([
      { cls: 'tk-c0', name: 'Trend', value: '1' },
      { cls: 'tk-c1', name: 'Other', value: '2' },
    ]);
  });

  it('omits dash metadata for plain series and keeps radial tooltips unchanged', () => {
    expect(legendItems({ type: 'line', data: { labels: ['a', 'b'], series: [{ name: 'A', values: [1, 2] }, { name: 'B', values: [3, 4] }] }, geometry, pctFmt })).toEqual([
      { cls: 'tk-c0', name: 'A' },
      { cls: 'tk-c1', name: 'B' },
    ]);
    const radial = tooltipContent(
      { type: 'donut', data: { labels: ['A'], series: [{ name: 'Share', values: [5] }] }, geometry: { kind: 'radial', cx: 0, cy: 0, inner: 0, outer: 1, slices: [{ index: 0, a0: 0, a1: 1, anchor: { x: 0, y: 0 } }] }, fmt, pctFmt, labelLong: (l) => l, noValue: '–' },
      0,
    );
    expect(radial).toEqual({ title: 'A', rows: [{ cls: 'tk-c0', name: 'Share', value: '5 (100%)' }] });
  });
});

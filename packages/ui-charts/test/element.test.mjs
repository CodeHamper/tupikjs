// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../src/charts.js';

const tick = () => new Promise((resolve) => setTimeout(resolve, 25));

function mount(html) {
  const el = document.createElement('tk-chart');
  Object.defineProperty(el, 'clientWidth', { configurable: true, value: 420 });
  el.innerHTML = html;
  document.body.append(el);
  return el;
}

describe('tk-chart element integration', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
      },
    );
    vi.stubGlobal('requestAnimationFrame', (cb) => setTimeout(() => cb(performance.now()), 0));
    vi.stubGlobal('cancelAnimationFrame', (id) => clearTimeout(id));
    document.documentElement.lang = 'en';
  });

  afterEach(() => {
    document.body.replaceChildren();
    vi.unstubAllGlobals();
  });

  it('renders mixed series, right axis, dash and value labels from the table, and redraws on mutations', async () => {
    const el = mount(`<table>
      <caption>Revenue and rate</caption>
      <thead><tr><th>Month</th><th>Revenue</th><th data-type="line" data-axis="right" data-dash="dashed">Rate</th></tr></thead>
      <tbody><tr><td>Jan</td><td>100</td><td>0.2</td></tr><tr><td>Feb</td><td>200</td><td>0.4</td></tr></tbody>
    </table>`);
    el.setAttribute('type', 'bar');
    el.setAttribute('value-labels', '');
    await tick();
    let svg = el.querySelector('svg');
    expect(svg).not.toBeNull();
    expect(el.hasAttribute('data-drawn')).toBe(true);
    expect(svg.getAttribute('role')).toBe('img');
    expect(svg.getAttribute('aria-label')).toContain('Revenue and rate');
    expect(svg.getAttribute('aria-label')).toContain('Rate');
    expect(svg.querySelectorAll('.tk-bar')).toHaveLength(2);
    expect(svg.querySelectorAll('.tk-line')).toHaveLength(1);
    expect(svg.querySelector('.tk-line')?.classList.contains('tk-dash-dashed')).toBe(true);
    expect(svg.querySelector('.tk-axis-right')).not.toBeNull();
    expect(svg.querySelectorAll('.tk-value-label').length).toBeGreaterThan(0);
    expect(el.querySelector('table')).not.toBeNull();
    expect(el.querySelector('.chart-legend li[data-dash="dashed"]')).not.toBeNull();

    // A mutation in the header switches the line series to bars and redraws.
    const header = el.querySelector('th[data-type="line"]');
    header?.setAttribute('data-type', 'bar');
    await tick();
    svg = el.querySelector('svg');
    expect(svg?.querySelectorAll('.tk-line')).toHaveLength(0);
    expect(svg?.querySelectorAll('.tk-bar')).toHaveLength(4);
    expect(el.querySelector('.chart-legend li[data-dash]')).toBeNull();

    // Observed attribute changes redraw as well.
    el.removeAttribute('value-labels');
    await tick();
    expect(el.querySelectorAll('.tk-value-label')).toHaveLength(0);
  });

  it('redraws when header data-dash and data-axis mutate', async () => {
    const el = mount(`<table>
      <caption>Revenue and rate</caption>
      <thead><tr><th>Month</th><th>Revenue</th><th data-type="line" data-axis="right" data-dash="dashed">Rate</th></tr></thead>
      <tbody><tr><td>Jan</td><td>100</td><td>0.2</td></tr><tr><td>Feb</td><td>200</td><td>0.4</td></tr></tbody>
    </table>`);
    el.setAttribute('type', 'bar');
    await tick();
    let svg = el.querySelector('svg');
    expect(svg?.querySelector('.tk-axis-right')).not.toBeNull();
    expect(svg?.querySelector('.tk-line')?.classList.contains('tk-dash-dashed')).toBe(true);
    const header = el.querySelector('th[data-type="line"]');
    header?.setAttribute('data-dash', 'dotted');
    await tick();
    svg = el.querySelector('svg');
    expect(svg?.querySelector('.tk-line')?.classList.contains('tk-dash-dotted')).toBe(true);
    expect(svg?.querySelector('.tk-line')?.classList.contains('tk-dash-dashed')).toBe(false);
    expect(el.querySelector('.chart-legend li[data-dash="dotted"]')).not.toBeNull();
    header?.setAttribute('data-axis', 'left');
    await tick();
    svg = el.querySelector('svg');
    expect(svg?.querySelector('.tk-axis-right')).toBeNull();
    expect(svg?.querySelector('.tk-tick-right')).toBeNull();
    expect(svg?.querySelector('.tk-line')?.classList.contains('tk-dash-dotted')).toBe(true);
  });

  it('renders an empty state without data and registers tk-sparkline', async () => {
    const empty = document.createElement('tk-chart');
    Object.defineProperty(empty, 'clientWidth', { configurable: true, value: 300 });
    empty.innerHTML = '<table></table>';
    document.body.append(empty);
    await tick();
    expect(empty.querySelector('svg')?.textContent).toBe('No data');
    const spark = document.createElement('tk-sparkline');
    Object.defineProperty(spark, 'clientWidth', { configurable: true, value: 300 });
    spark.setAttribute('values', '1 2 3');
    document.body.append(spark);
    await tick();
    expect(spark.querySelector('svg')?.querySelectorAll('.tk-line')).toHaveLength(1);
  });
});

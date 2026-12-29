import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
import { buildCharts } from '../scripts/build.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
let out;

beforeAll(() => {
  out = buildCharts();
});

describe('@tupik/ui-charts build', () => {
  it('writes dist/charts.js, dist/charts.css and dist/charts.min.css', () => {
    expect(existsSync(join(dist, 'charts.js'))).toBe(true);
    expect(readFileSync(join(dist, 'charts.css'), 'utf8')).toBe(out.css);
    expect(readFileSync(join(dist, 'charts.min.css'), 'utf8')).toBe(out.min);
  });

  it('minifies the CSS and keeps the licence banner', () => {
    expect(out.css.startsWith('/*! @tupik/ui-charts ')).toBe(true);
    expect(out.min.startsWith('/*! @tupik/ui-charts ')).toBe(true);
    expect(out.min.length).toBeLessThan(out.css.length * 0.85);
    expect(out.min).not.toMatch(/\/\*(?!!)/);
  });

  it('registers the tk-chart and tk-sparkline elements', () => {
    expect(out.js).toMatch(/customElements\.define\(\s*'tk-chart'/);
    expect(out.js).toMatch(/customElements\.define\(\s*'tk-sparkline'/);
  });

  it('bundles everything into one module with no import or export left', () => {
    expect(out.js).not.toMatch(/^import\s/m);
    expect(out.js).not.toMatch(/^export\s/m);
  });

  it('parses as a valid ES module', () => {
    expect(() => execFileSync(process.execPath, ['--check', join(dist, 'charts.js')], { stdio: 'pipe' })).not.toThrow();
  });

  it('imports the bundle in Node without a DOM', () => {
    const url = pathToFileURL(join(dist, 'charts.js')).href;
    expect(() =>
      execFileSync(process.execPath, ['--input-type=module', '-e', `await import(${JSON.stringify(url)});`], { stdio: 'pipe' }),
    ).not.toThrow();
  });

  it('keeps the CSS to tokens only: no hard-coded colors', () => {
    expect(out.css.match(/#[0-9a-f]{3,8}\b/gi) ?? []).toEqual([]);
    expect(out.css).toContain('--tk-chart-1');
    expect(out.css).toContain('[data-theme="dark"]');
    expect(out.css).toContain('tk-dash-dashed');
    expect(out.css).toContain('stroke-dasharray: 6 4');
    expect(out.css).toContain('tk-dash-dotted');
    expect(out.css).toContain('stroke-dasharray: 2 4');
    expect(out.css).toContain('.chart-swatch.tk-dash-dotted');
    expect(out.css).toContain('tk-value-label');
  });
});

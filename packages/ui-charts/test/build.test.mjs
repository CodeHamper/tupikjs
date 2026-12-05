import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
import { buildCharts } from '../scripts/build.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
let out;

beforeAll(() => {
  out = buildCharts();
});

describe('@tupik/ui-charts build', () => {
  it('writes dist/charts.js and dist/charts.css', () => {
    expect(existsSync(join(dist, 'charts.js'))).toBe(true);
    expect(existsSync(join(dist, 'charts.css'))).toBe(true);
    expect(readFileSync(join(dist, 'charts.css'), 'utf8')).toBe(out.css);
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

  it('keeps the CSS to tokens only: no hard-coded colors', () => {
    expect(out.css.match(/#[0-9a-f]{3,8}\b/gi) ?? []).toEqual([]);
    expect(out.css).toContain('--tk-chart-1');
    expect(out.css).toContain('[data-theme="dark"]');
  });
});

import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import uiPackage from '@tupik/ui/package.json';
import { UI_CDN_RANGE, uiCdn } from '../src/data/ui/shared.js';
import { pinnedUiFile } from '../src/lib/ui-integrity.js';

const DATA = new URL('../src/data/', import.meta.url).pathname;

/** Todos os .ts de src/data, para conferir os exemplos de uso. */
function dataFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? dataFiles(join(dir, entry.name)) : entry.name.endsWith('.ts') ? [join(dir, entry.name)] : [],
  );
}

describe('UI files on the public CDN', () => {
  it('points at jsDelivr on the current minor range', () => {
    expect(UI_CDN_RANGE).toBe(uiPackage.version.split('.').slice(0, 2).join('.'));
    expect(uiCdn('ui.min.css')).toBe(`https://cdn.jsdelivr.net/npm/@tupik/ui@${UI_CDN_RANGE}/dist/ui.min.css`);
    expect(uiCdn('charts.js')).toBe(`https://cdn.jsdelivr.net/npm/@tupik/ui-charts@${UI_CDN_RANGE}/dist/charts.js`);
  });

  it('usage examples load CSS and JS from the CDN, not from tupik.org', () => {
    for (const file of dataFiles(DATA)) {
      expect(readFileSync(file, 'utf8'), file).not.toMatch(/tupik\.org\/ui\/assets\/[\w.-]+\.(css|js)\b/);
    }
  });

  it('pins the exact installed version with a sha384 integrity hash', () => {
    const pinned = pinnedUiFile('ui.min.css');
    expect(pinned.href).toBe(`https://cdn.jsdelivr.net/npm/@tupik/ui@${uiPackage.version}/dist/ui.min.css`);
    expect(pinned.integrity).toMatch(/^sha384-[A-Za-z0-9+/]{64}$/);
  });
});

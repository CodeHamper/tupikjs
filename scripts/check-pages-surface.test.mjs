// Unit tests of the @tupik/pages public surface check (scripts/check-pages-surface.mjs).
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, it } from 'node:test';
import { diffSurface, exportedNames, readSurface } from './check-pages-surface.mjs';

describe('pages surface', () => {
  const dirs = [];
  after(() => {
    for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
  });

  /** A fake package with the given exports map and dist files. */
  function fakePackage(exportsMap, files) {
    const dir = mkdtempSync(join(tmpdir(), 'pages-surface-'));
    dirs.push(dir);
    writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: '@tupik/pages', exports: exportsMap }));
    for (const [file, text] of Object.entries(files)) {
      mkdirSync(join(dir, file, '..'), { recursive: true });
      writeFileSync(join(dir, file), text);
    }
    return dir;
  }

  it('reads the exported names of every export form a bundled declaration file uses', () => {
    const text = [
      "import { VNode } from 'preact';",
      "export { A as ActionError, d as ActionInputs } from './shared/pages.X.mjs';",
      'declare function local(): void;',
      'export { createPages, local as renamed };',
      'export type { PagesOptions,',
      '  Island };',
      'export declare const VERSION: string;',
      'export default createPages;',
    ].join('\n');
    assert.deepEqual(exportedNames(text, 'index.d.mts'), ['ActionError', 'ActionInputs', 'Island', 'PagesOptions', 'VERSION', 'createPages', 'default', 'renamed']);
  });

  it('refuses export * so a re-export cannot hide names from the snapshot', () => {
    assert.throws(() => exportedNames("export * from './x.mjs';", 'index.d.mts'), /export \* in index\.d\.mts/);
  });

  it('reads each subpath of the exports map from its .d.mts and skips ambient declarations outside dist', () => {
    const dir = fakePackage(
      {
        '.': { types: './dist/index.d.ts', import: './dist/index.mjs' },
        './image': { types: './dist/image.d.ts', import: './dist/image.mjs' },
        './virtual': { types: './virtual.d.ts' },
      },
      { 'dist/index.d.mts': 'export { b, a };', 'dist/image.d.mts': 'export type { ImageProps };\nexport { Image };' },
    );
    assert.deepEqual(readSurface(dir), { '.': ['a', 'b'], './image': ['Image', 'ImageProps'] });
  });

  it('says to build first when the dist file is missing', () => {
    const dir = fakePackage({ '.': { types: './dist/index.d.ts', import: './dist/index.mjs' } }, {});
    assert.throws(() => readSurface(dir), /dist\/index\.d\.mts does not exist: build the package first \(pnpm --filter @tupik\/pages build\)/);
  });

  it('lists added and removed names and subpaths, and nothing when equal', () => {
    const before = { '.': ['a', 'b'], './image': ['Image'], './old': ['x'] };
    const now = { '.': ['a', 'c'], './image': ['Image'], './new': ['y'] };
    assert.deepEqual(diffSurface(before, now), ['- . b', '+ . c', '- ./old (whole subpath: x)', '+ ./new (whole subpath: y)']);
    assert.deepEqual(diffSurface(now, structuredClone(now)), []);
  });
});

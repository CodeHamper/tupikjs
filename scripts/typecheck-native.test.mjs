import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import { compareMistakes, diagnosticsOf, difference, projects } from './typecheck-native.mjs';

const tsc = resolve(fileURLToPath(new URL('..', import.meta.url)), 'node_modules/typescript/bin/tsc');

describe('typecheck-native', () => {
  it('reads file, line and code, and the errors without a file', () => {
    const output = "src/b.ts(3,8): error TS2882: Cannot find module.\nsrc/a.ts(12,1): error TS2322: Type.\n  Type 'x' is not y.\nerror TS5102: Option removed.\n";
    assert.deepEqual(diagnosticsOf(output), ['TS5102', 'src/a.ts(12): TS2322', 'src/b.ts(3): TS2882']);
  });

  it('names what only one compiler reports', () => {
    assert.deepEqual(difference(['a', 'b'], ['b', 'c']), ['only the current one: a', 'only the native one: c']);
    assert.deepEqual(difference(['a'], ['a']), []);
  });

  it('has one mistake that is refused for each strict option', () => {
    const { current } = compareMistakes(tsc);
    assert.deepEqual(current.diagnostics.map((entry) => entry.split(' ')[1]), ['TS7006', 'TS2322', 'TS2322', 'TS2375', 'TS4114', 'TS7030', 'TS7029']);
  });

  it('notices a compiler that accepts everything', () => {
    const dir = mkdtempSync(join(tmpdir(), 'tupik-fake-tsc-'));
    try {
      writeFileSync(join(dir, 'tsc'), '');
      const { current, native } = compareMistakes(join(dir, 'tsc'), tsc);
      assert.equal(native.ok, true);
      assert.equal(difference(current.diagnostics, native.diagnostics).length, 7);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('covers the packages, the site and the examples', () => {
    const found = projects();
    for (const folder of ['packages/core', 'packages/pages', 'apps/docs', 'examples/pages-preact']) assert.ok(found.includes(folder), folder);
    assert.ok(!found.includes('examples/ui-native-demo'));
  });
});

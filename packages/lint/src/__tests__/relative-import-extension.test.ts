import { describe, expect, it } from 'vitest';
import { lintSource } from '../lint.js';
import { findings } from './helpers.js';

const RULE = 'tupik/relative-import-extension';

describe('tupik/relative-import-extension', () => {
  const positives: ReadonlyArray<readonly [string, string, string]> = [
    ['a named import', `import { user } from './user';`, './user.js'],
    ['a default import from a parent folder', `import shared from '../shared';`, '../shared.js'],
    ['a type-only import', `import type { User } from './types';`, './types.js'],
    ['a named re-export', `export { a } from './a';`, './a.js'],
    ['a type-only re-export', `export type { B } from './b';`, './b.js'],
    ['an export-all', `export * from './barrel';`, './barrel.js'],
    ['a namespace re-export', `export * as ns from './ns';`, './ns.js'],
    ['a side-effect import', `import './polyfill';`, './polyfill.js'],
    ['a dynamic import', `const mod = await import('./lazy');`, './lazy.js'],
    ['a dynamic import with a template literal', 'const mod = import(`./lazy`);', './lazy.js'],
    ['a type query on an import', `type T = typeof import('./types');`, './types.js'],
    ['a deep path', `import { x } from './nested/deep/file';`, './nested/deep/file.js'],
    ['a dotted folder name', `import { c } from './v1.2/config';`, './v1.2/config.js'],
    ['a query on an extensionless path', `import icon from './icon?inline';`, './icon.js?inline'],
    ['a bare dot', `import index from '.';`, './index.js'],
    ['a bare double dot', `import index from '..';`, '../index.js'],
    ['a folder with a trailing slash', `import { x } from './utils/';`, './utils/index.js'],
  ];

  it.each(positives)('flags %s', (_name, source, suggestion) => {
    const result = findings(RULE, source);
    expect(result).toHaveLength(1);
    expect(result[0]?.message).toContain(`'${suggestion}'`);
    expect(result[0]?.message).toMatch(/native ESM/);
  });

  it('reports the source literal, not the whole statement', () => {
    const [diagnostic] = lintSource(`import { user } from './user';`, { filename: 'a.ts' }).filter((d) => d.ruleId === RULE);
    expect(diagnostic).toMatchObject({ line: 1, column: 22, endColumn: 30 });
  });

  it('reports every relative specifier in one file', () => {
    expect(findings(RULE, `import a from './a';\nexport * from './b';\nconst c = import('./c');`).map((f) => f.line)).toEqual([1, 2, 3]);
  });

  const negatives: ReadonlyArray<readonly [string, string]> = [
    ['a JavaScript extension', `import { user } from './user.js';`],
    ['a module extension', `import { x } from './x.mjs';`],
    ['a JSON file', `import data from './data.json' with { type: 'json' };`],
    ['a stylesheet', `import './styles.css';`],
    ['an SVG with a query', `import icon from './icon.svg?raw';`],
    ['a TSX file', `import { Button } from './Button.tsx';`],
    ['a declaration file', `import type { Env } from './env.d.ts';`],
    ['an extension before a hash', `import x from './x.js#frag';`],
    ['a bare package', `import { createModule } from '@tupik/core';`],
    ['a subpath package', `import { x } from 'some-lib/sub';`],
    ['a node builtin', `import { readFile } from 'node:fs/promises';`],
    ['a dynamic import with a variable', `const mod = await import(path);`],
    ['a dynamic import with an interpolation', 'const mod = await import(`./locale/${lang}`);'],
    ['a dynamic import of a bare package', `const mod = await import('some-lib');`],
    ['a CommonJS require (not ESM)', `const x = require('./x');`],
    ['a string that only looks like an import', `const text = "import x from './x'";`],
  ];

  it.each(negatives)('does not flag %s', (_name, source) => {
    expect(findings(RULE, source)).toHaveLength(0);
  });
});

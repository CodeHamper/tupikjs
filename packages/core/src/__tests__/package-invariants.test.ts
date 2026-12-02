import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * Architectural invariants of @tupik/core (AGENTS.md §2): zero runtime
 * dependencies, no `node:*` imports, no decorators / reflect-metadata.
 * Test-only: lives in __tests__, so it is never part of the build.
 */
const SRC = fileURLToPath(new URL('..', import.meta.url));
const PACKAGE_JSON = fileURLToPath(new URL('../../package.json', import.meta.url));

function sourceFiles(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === '__tests__') continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...sourceFiles(path));
    else if (/\.(?:ts|mts|js|mjs)$/.test(entry.name)) files.push(path);
  }
  return files;
}

/**
 * Blanks out comments and string/template literals (keeping newlines so line
 * numbers stay right) so that e.g. an email in a JSDoc or `'@scope/pkg'` in a
 * string is never mistaken for a decorator. Deliberately simple: regex
 * literals are not modelled, which is fine for this code base (none contains
 * `@`, quotes or comment markers that would confuse the scan).
 */
function stripCommentsAndStrings(code: string): string {
  return code.replace(
    /\/\*[\s\S]*?\*\/|\/\/[^\n]*|'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\[\s\S]|[^`\\])*`/g,
    (match) => match.replace(/[^\n]/g, ' '),
  );
}

const NODE_IMPORT = /\bfrom\s*['"]node:|\bimport\s*\(\s*['"]node:|\brequire\s*\(\s*['"]node:|^\s*import\s*['"]node:/m;
const REFLECT_METADATA = /reflect-metadata|\bReflect\s*\.\s*(?:getMetadata|defineMetadata|metadata)\b/;
/**
 * Conservative decorator pattern, applied to code with comments/strings
 * removed: `@identifier` at the start of a line (class/method/property
 * decorators are written on their own line or before a member) or directly
 * after `(`/`,` (parameter decorators). An `@` inside an expression such as
 * `a @ b` cannot occur in valid TS outside decorators, but we still anchor the
 * match to keep false positives (e.g. JSDoc `@param` survives only if a
 * comment were mis-stripped) unlikely.
 */
const DECORATOR = /(?:^|[(,])\s*@[A-Za-z_$][\w$]*(?:\s*\.\s*[A-Za-z_$][\w$]*)*\s*(?:\(|$|\s)/m;

function findViolations(pattern: RegExp, stripped: boolean): string[] {
  const hits: string[] = [];
  for (const file of sourceFiles(SRC)) {
    const raw = readFileSync(file, 'utf8');
    const code = stripped ? stripCommentsAndStrings(raw) : raw;
    code.split('\n').forEach((line, index) => {
      if (pattern.test(line)) hits.push(relative(SRC, file) + ':' + (index + 1) + ': ' + raw.split('\n')[index]?.trim());
    });
  }
  return hits;
}

describe('@tupik/core package invariants', () => {
  it('has no runtime dependencies', () => {
    const pkg = JSON.parse(readFileSync(PACKAGE_JSON, 'utf8')) as {
      dependencies?: Record<string, string>;
      peerDependencies?: Record<string, string>;
    };
    expect(Object.keys(pkg.dependencies ?? {})).toEqual([]);
    expect(Object.keys(pkg.peerDependencies ?? {})).toEqual([]);
  });

  it('scans a non-empty set of source files (guards against a broken glob)', () => {
    const files = sourceFiles(SRC).map((file) => relative(SRC, file));
    expect(files).toContain('app.ts');
    expect(files).toContain(join('router', 'radix.ts'));
    expect(files.some((file) => file.includes('__tests__'))).toBe(false);
  });

  it('never imports node:* modules', () => {
    // Raw source: an import specifier is a string, so stripping would hide it.
    // Line-anchored to `from`/`import(`/`require(`, so prose mentioning
    // `node:http` in a comment does not match.
    expect(findViolations(NODE_IMPORT, false)).toEqual([]);
  });

  it('never uses reflect-metadata', () => {
    expect(findViolations(REFLECT_METADATA, true)).toEqual([]);
    expect(findViolations(/['"]reflect-metadata['"]/, false)).toEqual([]);
  });

  it('never uses decorators', () => {
    expect(findViolations(DECORATOR, true)).toEqual([]);
  });

  describe('detectors (self-test against fixtures)', () => {
    const lines = (code: string, pattern: RegExp): number =>
      stripCommentsAndStrings(code).split('\n').filter((line) => pattern.test(line)).length;

    it('flags node imports in every form', () => {
      for (const sample of [
        "import { readFile } from 'node:fs';",
        'import http from "node:http";',
        "const fs = await import('node:fs');",
        "import 'node:process';",
        "const x = require('node:path');",
      ]) {
        expect(NODE_IMPORT.test(sample), sample).toBe(true);
      }
      expect(NODE_IMPORT.test('// no node:http here, only prose')).toBe(false);
      expect(NODE_IMPORT.test("import { x } from './node-utils.js';")).toBe(false);
    });

    it('flags class, method, property and parameter decorators', () => {
      expect(lines('@Injectable()\nclass A {}', DECORATOR)).toBe(1);
      expect(lines('class A {\n  @Get(\'/\')\n  list() {}\n}', DECORATOR)).toBe(1);
      expect(lines('class A {\n  @observable value = 1;\n}', DECORATOR)).toBe(1);
      expect(lines('class A {\n  constructor(@Inject(TOKEN) dep: Dep) {}\n}', DECORATOR)).toBe(1);
      expect(lines('@ns.decorate\nclass A {}', DECORATOR)).toBe(1);
    });

    it('ignores @ in comments, JSDoc tags, emails, strings and templates', () => {
      const code = [
        '/** @param value the input; mail dev@tupik.dev */',
        '// @ts-expect-error contact: ops@example.com',
        "const scope = '@tupik/core';",
        'const tpl = `@Get ${x}`;',
        'const mail = "a@b.c";',
        ' * @returns nothing',
      ].join('\n');
      expect(lines(code, DECORATOR)).toBe(0);
    });

    it('flags reflect-metadata usage but not prose about it once stripped', () => {
      expect(lines('Reflect.getMetadata("k", target);', REFLECT_METADATA)).toBe(1);
      expect(lines('// we never use reflect-metadata', REFLECT_METADATA)).toBe(0);
    });
  });
});

// @vitest-environment node
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { expect, it } from 'vitest';

const root = new URL('../', import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), 'utf8');
const manifest = JSON.parse(read('package.json')) as { exports: Record<string, string | { types: string; default: string }>; dependencies: Record<string, string> };

it('starts every published module with the use client directive', () => {
  expect(existsSync(new URL('dist', root)), 'run pnpm --filter @tupik/ui-react build first').toBe(true);
  const modules = readdirSync(new URL('dist', root), { recursive: true, encoding: 'utf8' }).filter((file) => /\.m?js$/.test(file));
  expect(modules).toContain('index.mjs');
  for (const file of modules) expect(read(`dist/${file}`), file).toMatch(/^(['"])use client\1;/);
});

it('publishes what the exports map says, with types', () => {
  for (const entry of Object.values(manifest.exports)) for (const file of typeof entry === 'string' ? [entry] : Object.values(entry)) expect(existsSync(new URL(file, root)), file).toBe(true);
});

it('imports React and the two scripts, and the scripts only on demand', () => {
  const code = read('dist/index.mjs');
  const imports = [...code.matchAll(/^import .* from '([^']+)'/gm)].map((match) => match[1]);
  expect(new Set(imports)).toEqual(new Set(['react', 'react/jsx-runtime']));
  expect([...code.matchAll(/import\('([^']+)'\)/g)].map((match) => match[1])).toEqual(['@tupik/ui/js', '@tupik/ui/js/data']);
  expect(Object.keys(manifest.dependencies)).toEqual(['@tupik/ui']);
});

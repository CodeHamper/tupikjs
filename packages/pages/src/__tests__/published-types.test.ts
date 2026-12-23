import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

/**
 * What an app sees: the types resolve through the `exports` of the package (the built `dist`), in the strict flags
 * of the repository. The sources exist only in memory, inside the package, which can import itself by name.
 */
const PACKAGE_DIR = fileURLToPath(new URL('../..', import.meta.url));
const VIRTUAL = resolve(PACKAGE_DIR, 'virtual.d.ts');
const APP = resolve(PACKAGE_DIR, '__app__.ts');

const RESOLUTIONS = [
  ['NodeNext', ts.ModuleKind.NodeNext, ts.ModuleResolutionKind.NodeNext],
  ['Bundler', ts.ModuleKind.ESNext, ts.ModuleResolutionKind.Bundler],
] as const;

function problems(code: string, overrides: ts.CompilerOptions): string[] {
  const options: ts.CompilerOptions = {
    strict: true,
    noUncheckedIndexedAccess: true,
    exactOptionalPropertyTypes: true,
    noEmit: true,
    target: ts.ScriptTarget.ES2022,
    lib: ['lib.es2023.d.ts', 'lib.dom.d.ts', 'lib.dom.iterable.d.ts'],
    types: [],
    ...overrides,
  };
  const host = ts.createCompilerHost(options);
  const { fileExists, readFile, getSourceFile } = host;
  host.fileExists = (file) => file === APP || fileExists(file);
  host.readFile = (file) => (file === APP ? code : readFile(file));
  host.getSourceFile = (file, target, ...rest) =>
    file === APP ? ts.createSourceFile(file, code, target, true) : getSourceFile(file, target, ...rest);
  const program = ts.createProgram([VIRTUAL, APP], options, host);
  return [VIRTUAL, APP].flatMap((file) =>
    ts.getPreEmitDiagnostics(program, program.getSourceFile(file)).map((problem) => ts.flattenDiagnosticMessageText(problem.messageText, '\n')),
  );
}

const VIRTUAL_MODULES = `
import assets from 'virtual:tupik-pages/assets';
import images from 'virtual:tupik-pages/images';
import type { PageAssets } from '@tupik/pages';
import type { ImageManifest } from '@tupik/pages/images';

type Same<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;
export const typedAssets: Same<typeof assets, PageAssets> = true;
export const typedImages: Same<typeof images, ImageManifest> = true;
export const anyAssets: 0 extends 1 & typeof assets ? true : false = false;
export const anyImages: 0 extends 1 & typeof images ? true : false = false;
// @ts-expect-error not a field of PageAssets
export const missing = assets.nope;
`;

/** The `ts` block of the README that calls `rssFeed`. */
function feedExample(): string {
  const readme = readFileSync(resolve(PACKAGE_DIR, 'README.md'), 'utf8');
  const block = [...readme.matchAll(/```ts\n([\s\S]*?)```/g)].map((match) => match[1] ?? '').find((code) => code.includes('rssFeed({'));
  if (block === undefined) throw new Error('README.md has no example of rssFeed');
  return block;
}

const FEED_PRELUDE = `
import { createModule } from '@tupik/core';
import { defineCollection } from '@tupik/pages/content';
import * as s from '@tupik/schema/builders';

const posts = defineCollection({
  files: {},
  schema: s.object({ title: s.string(), description: s.string().optional(), date: s.string().optional() }),
});
`;

describe('published types', () => {
  for (const [name, module, moduleResolution] of RESOLUTIONS) {
    for (const skipLibCheck of [true, false]) {
      it(`types the virtual modules (${name}, skipLibCheck ${String(skipLibCheck)})`, () => {
        expect(problems(VIRTUAL_MODULES, { module, moduleResolution, skipLibCheck })).toEqual([]);
      }, 60_000);
    }
  }

  it('compiles the feed example of the README with optional fields', () => {
    const [, module, moduleResolution] = RESOLUTIONS[0];
    expect(problems(FEED_PRELUDE + feedExample(), { module, moduleResolution, skipLibCheck: true })).toEqual([]);
  }, 60_000);
});

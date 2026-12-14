import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

/**
 * Every complete ```ts block of the Tupik skill (and of the root README) must compile against the
 * workspace sources. Blocks are marked ```ts compile; an unmarked ```ts block fails the
 * suite so nothing slips through unchecked. A block that is intentionally a fragment (it needs
 * the surrounding app, a database or a placeholder) is marked ```ts fragment instead and is
 * excluded explicitly (see the `fragment` marker documented in skills/tupik). Each block is its
 * own program (module augmentations such as `TupikRegister` do not leak between blocks),
 * and only the block's own diagnostics are reported.
 *
 * The docs guides render their code blocks from compilable sources in
 * `apps/docs/src/data/snippets/` (imported with `?raw` by `apps/docs/src/data/content/*.ts`):
 * a `.ts` file there is a complete snippet and must compile; a `.fragment.ts` file is an
 * explicitly marked fragment and is excluded; `.txt` files are shell/JSON/HTTP, not TypeScript.
 */
const here = dirname(fileURLToPath(import.meta.url));
const monorepo = resolve(here, '../..');
const skillDir = resolve(here, '../tupik');

interface Snippet {
  readonly name: string;
  readonly file: string;
  readonly line: number;
  readonly code: string;
}

function markdownFiles(): string[] {
  const references = join(skillDir, 'references');
  return [
    join(monorepo, 'README.md'),
    join(skillDir, 'SKILL.md'),
    ...readdirSync(references).filter((name) => name.endsWith('.md')).sort().map((name) => join(references, name)),
  ];
}

const FENCE = /^```(\S*)(.*)$/;

function extract(file: string): { snippets: Snippet[]; unmarked: string[]; fragments: string[] } {
  const lines = readFileSync(file, 'utf8').split('\n');
  const snippets: Snippet[] = [];
  const unmarked: string[] = [];
  const fragments: string[] = [];
  const label = relative(monorepo, file);
  for (let index = 0; index < lines.length; index++) {
    const open = FENCE.exec(lines[index] ?? '');
    if (open === null) continue;
    const [, lang = '', info = ''] = open;
    const start = index;
    const body: string[] = [];
    for (index++; index < lines.length && !(lines[index] ?? '').startsWith('```'); index++) body.push(lines[index] ?? '');
    if (lang !== 'ts' && lang !== 'typescript') continue;
    const markers = info.trim().split(/\s+/).filter((word) => word !== '');
    if (markers.includes('fragment')) {
      fragments.push(`${label}:${start + 1}`);
      continue;
    }
    if (!markers.includes('compile')) {
      unmarked.push(`${label}:${start + 1}`);
      continue;
    }
    snippets.push({ name: `${label}:${start + 1}`, file, line: start + 1, code: body.join('\n') + '\n' });
  }
  return { snippets, unmarked, fragments };
}

const zodTypes = join(monorepo, 'packages/schema/node_modules/zod/v4/index.d.ts');

const options: ts.CompilerOptions = {
  target: ts.ScriptTarget.ES2022,
  module: ts.ModuleKind.NodeNext,
  moduleResolution: ts.ModuleResolutionKind.NodeNext,
  lib: ['lib.es2023.d.ts', 'lib.dom.d.ts', 'lib.dom.iterable.d.ts'],
  strict: true,
  noUncheckedIndexedAccess: true,
  exactOptionalPropertyTypes: true,
  noImplicitOverride: true,
  noImplicitReturns: true,
  isolatedModules: true,
  skipLibCheck: true,
  noEmit: true,
  types: ['node'],
  typeRoots: [join(monorepo, 'node_modules/@types')],
  baseUrl: monorepo,
  paths: {
    '@tupik/schema/builders': ['packages/schema/src/builders.ts'],
    '@tupik/*': ['packages/*/src/index.ts'],
    // Zod 4 API (the current major); the workspace ships it under zod/v4.
    zod: [zodTypes],
    // The docs hono-mount snippet imports hono, the peer of @tupik/hono.
    hono: ['packages/hono/node_modules/hono/dist/types/index.d.ts'],
  },
};

const all = markdownFiles().map(extract);
const snippets = all.flatMap((entry) => entry.snippets);
const markdownFragments = all.flatMap((entry) => entry.fragments);
const virtualDir = join(skillDir, '.typecheck');

/** Compilable sources of the docs guides (`apps/docs/src/data/snippets/`). */
function docSnippets(): { complete: Snippet[]; fragments: string[] } {
  const dir = join(monorepo, 'apps/docs/src/data/snippets');
  const complete: Snippet[] = [];
  const fragments: string[] = [];
  for (const name of readdirSync(dir).sort()) {
    if (!name.endsWith('.ts')) continue;
    const label = `apps/docs/src/data/snippets/${name}`;
    if (name.endsWith('.fragment.ts')) {
      fragments.push(label);
      continue;
    }
    complete.push({ name: label, file: join(dir, name), line: 1, code: readFileSync(join(dir, name), 'utf8') });
  }
  return { complete, fragments };
}

const docs = docSnippets();

let previous: ts.Program | undefined;

function diagnose(snippet: Snippet, index: number): string[] {
  const fileName = join(virtualDir, `snippet-${index}.ts`);
  const host = ts.createCompilerHost(options, true);
  const { fileExists, readFile, getSourceFile } = host;
  host.fileExists = (name) => name === fileName || fileExists.call(host, name);
  host.readFile = (name) => (name === fileName ? snippet.code : readFile.call(host, name));
  host.getSourceFile = (name, language, onError, create) =>
    name === fileName
      ? ts.createSourceFile(name, snippet.code, language, true)
      : getSourceFile.call(host, name, language, onError, create);
  const program = ts.createProgram({ rootNames: [fileName], options, host, ...(previous ? { oldProgram: previous } : {}) });
  previous = program;
  const source = program.getSourceFile(fileName);
  const diagnostics = [...program.getSyntacticDiagnostics(source), ...program.getSemanticDiagnostics(source)];
  return diagnostics.map((diagnostic) => {
    const text = ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n');
    if (diagnostic.file === undefined || diagnostic.start === undefined) return text;
    const { line } = diagnostic.file.getLineAndCharacterOfPosition(diagnostic.start);
    return `${snippet.name} (block line ${line + 1}, file line ${snippet.line + line + 1}): ${text}`;
  });
}

describe('Tupik skill and README examples', () => {
  it('marks every ts block as compile or fragment', () => {
    expect(all.flatMap((entry) => entry.unmarked)).toEqual([]);
  });

  it('has examples in SKILL.md and in the references', () => {
    expect(snippets.some((snippet) => snippet.file.endsWith('SKILL.md'))).toBe(true);
    expect(snippets.some((snippet) => snippet.file.includes('references'))).toBe(true);
  });

  it.each(snippets.map((snippet, index) => [snippet.name, snippet, index] as const))('%s compiles', (_name, snippet, index) => {
    expect(diagnose(snippet, index)).toEqual([]);
  }, 60_000);

  // Negative test (Review Focus §4): a complete block with a type error must break the suite.
  it('rejects a complete block with a type error', () => {
    const bad: Snippet = { name: 'synthetic:1', file: 'synthetic', line: 1, code: 'const answer: string = 42;\n' };
    expect(diagnose(bad, 999)).not.toEqual([]);
  });
});

describe('docs guide snippets (apps/docs/src/data/snippets)', () => {
  it('has complete snippets and explicitly marked fragments', () => {
    expect(docs.complete.length).toBeGreaterThan(0);
    expect(docs.fragments.length).toBeGreaterThan(0);
    // The markdown side uses the same explicit marker (info-string `fragment`).
    for (const fragment of markdownFragments) expect(fragment).toMatch(/:\d+$/);
    for (const fragment of docs.fragments) expect(fragment).toContain('.fragment.ts');
  });

  it.each(docs.complete.map((snippet, index) => [snippet.name, snippet, index] as const))('%s compiles', (_name, snippet, index) => {
    expect(diagnose(snippet, 1000 + index)).toEqual([]);
  }, 60_000);
});

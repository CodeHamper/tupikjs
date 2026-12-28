// The code of the playbooks is text in a template, which nothing compiles. Here it is compiled in the strict mode of the
// repository against the sources of `@tupik/pages`, and the addresses the tables promise are asked of a real app.
import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { beforeAll, describe, expect, it } from 'vitest';
import { MIGRATION_FILE, renderMigration } from '../migrate/index.js';

const SOURCES = ['hugo', 'jekyll', 'next'] as const;
type Source = (typeof SOURCES)[number];

const PACKAGES = fileURLToPath(new URL('../../..', import.meta.url));
const playbook = (source: Source): string => renderMigration(source, 'blog', 'site')[MIGRATION_FILE] ?? '';
const fences = (text: string): string[] => [...text.matchAll(/^```tsx?\n([\s\S]*?)^```$/gm)].map((match) => (match[1] ?? '').trimEnd());
const spans = (text: string): string[] =>
  [...new Set([...text.replace(/^```[\s\S]*?^```$/gm, '').matchAll(/`([^`\n]+)`/g)].map((match) => (match[1] ?? '').replaceAll('\\|', '|')))];

/** What the snippets take for granted. Each name has the type its place in the API asks for. */
const PRELUDE = `
import { createModule } from '@tupik/core';
import { createPages, definePage, island, notFound } from '@tupik/pages';
import type { PagesOptions, PageContext, PagesRobotsOptions, PagesSitemapOptions } from '@tupik/pages';
import { defineCollection, defineData } from '@tupik/pages/content';
import type { MarkdownOptions } from '@tupik/pages/content';
import { tupikImages } from '@tupik/pages/images';
import type { TupikImagesOptions } from '@tupik/pages/images';
import { tupikPages } from '@tupik/pages/vite';
import * as s from '@tupik/schema/builders';

const schema = s.object({ title: s.string(), date: s.string(), categories: s.array(s.string()) });
const files: Record<string, string> = {};
interface Post { readonly slug: string; readonly title: string; readonly html: string }
declare const ctx: PageContext;
declare const url: string;
declare const widths: NonNullable<TupikImagesOptions['widths']>;
declare const format: NonNullable<TupikImagesOptions['format']>;
declare const { origin, lastmod, exclude }: Required<PagesSitemapOptions>;
declare const { rules }: Required<PagesRobotsOptions>;
declare const { redirects, headers, lang, htmlAttrs, head }: Required<PagesOptions>;
declare const { locales, defaultLocale }: NonNullable<PagesOptions['i18n']>;
declare const { linkAttributes, image }: Required<MarkdownOptions>;
declare const images: Readonly<Record<string, { readonly width: number; readonly height: number }>>;
declare const access: 'public';
declare const handler: () => string;
declare const Counter: () => null;
declare const Map: () => null;
declare function findPost(slug: string): Promise<Post | undefined>;
declare function listPosts(): Promise<readonly Post[]>;
`;
const POSTS = '\ndeclare const posts: ReturnType<typeof defineCollection<typeof schema>>;\n';

const page = (fields: string): string => `definePage({ access: 'public', component: () => null, ${fields}\n})`;
const site = (fields: string): string => `createPages({ pages: {}, ${fields} })`;
const collection = (fields: string): string => `defineCollection({ schema, files, ${fields} })`;

/** Inline code that is an option or a call, and the call that checks it. The first pattern that matches is used. */
const INLINE: ReadonlyArray<readonly [pattern: RegExp, wrap: (code: string) => string]> = [
  [/^createPages\(\{ (.+) \}\)$/, site],
  [/^((?:trailingSlash|redirects|sitemap|robots|i18n|prefetch): .+)$/, site],
  [/^(tupikPages\(.*\))$/, (code) => code],
  [/^(target: '(?:static|workers)')$/, (code) => `tupikPages({ ${code} })`],
  [/^(tupikImages\(.*\))$/, (code) => code],
  [/^(defineData\(.*\))$/, (code) => code],
  [/^(island\('.*\))$/, (code) => code],
  [/^(posts\.[^.]+\(.*\))$/, (code) => code],
  [/^(ctx\.\w+\(.+\))$/, (code) => code],
  [/^(s\.\w+\(.*\))$/, (code) => code],
  [/^(createModule\(\).*)$/, (code) => code],
  [/^((?:markdown|drafts|unknownFields): .+)$/, collection],
  [/^(slugs: .+)$/, (code) => collection(`markdown: { ${code} }`)],
  [/^((?:cache|prerender): .+)$/, page],
];
/** Options of the framework being replaced that have the name of one of ours. */
const FOREIGN: Readonly<Record<Source, readonly string[]>> = { hugo: [], jekyll: ['sitemap: false'], next: ['trailingSlash: true'] };

function inlineCode(source: Source): string[] {
  return spans(playbook(source)).flatMap((span) => {
    if (span.includes('...') || FOREIGN[source].includes(span)) return []; // shortened for the reader
    for (const [pattern, wrap] of INLINE) {
      const code = pattern.exec(span)?.[1];
      if (code !== undefined) return [wrap(code)];
    }
    return [];
  });
}

/** One module per fence, and one with every inline snippet, as [name, code]. */
function modules(source: Source): Array<readonly [string, string]> {
  const blocks = fences(playbook(source)).map((code, index): readonly [string, string] => {
    const fragment = /^(?:\/\/.*\n)*\w+: /.test(code); // options of a page, not a statement
    const declares = /export const posts\b/.test(code);
    return [`${source}-fence-${index}`, `${PRELUDE}${declares ? '' : POSTS}${fragment ? `export default ${page(`\n${code}`)};` : code}\n`];
  });
  const inline = inlineCode(source).map((code) => `void (${code});`).join('\n');
  return [...blocks, [`${source}-inline`, `${PRELUDE}${POSTS}${inline}\n`]];
}

/** Type errors of the modules, each with the line it is in. They exist only in memory, inside `packages/pages`. */
function problems(sources: ReadonlyArray<readonly [string, string]>): string[] {
  const dir = resolve(PACKAGES, 'pages');
  const contents = new Map(sources.map(([name, code]) => [resolve(dir, `__${name}__.tsx`), `/// <reference types="vite/client" />\n${code}`]));
  const options: ts.CompilerOptions = {
    strict: true,
    noUncheckedIndexedAccess: true,
    exactOptionalPropertyTypes: true,
    noEmit: true,
    skipLibCheck: true,
    target: ts.ScriptTarget.ES2022,
    lib: ['lib.es2023.d.ts', 'lib.dom.d.ts', 'lib.dom.iterable.d.ts'],
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    jsx: ts.JsxEmit.ReactJSX,
    jsxImportSource: 'preact',
    types: [],
    paths: {
      '@tupik/core': [resolve(PACKAGES, 'core/src/index.ts')],
      '@tupik/pages': [resolve(PACKAGES, 'pages/src/index.ts')],
      '@tupik/pages/*': [resolve(PACKAGES, 'pages/src/*.ts')],
      '@tupik/schema/*': [resolve(PACKAGES, 'schema/src/*.ts')],
    },
  };
  const host = ts.createCompilerHost(options);
  const { fileExists, readFile, getSourceFile } = host;
  host.fileExists = (file) => contents.has(file) || fileExists(file);
  host.readFile = (file) => contents.get(file) ?? readFile(file);
  host.getSourceFile = (file, target, ...rest) => {
    const code = contents.get(file);
    return code === undefined ? getSourceFile(file, target, ...rest) : ts.createSourceFile(file, code, target, true, ts.ScriptKind.TSX);
  };
  const program = ts.createProgram([...contents.keys()], options, host);
  return [...contents.keys()].flatMap((file) =>
    ts.getPreEmitDiagnostics(program, program.getSourceFile(file)).map((problem) => {
      const line = problem.file === undefined ? '' : (problem.file.text.slice(0, problem.start).split('\n').length - 1);
      const text = line === '' ? '' : (problem.file?.text.split('\n')[line] ?? '').trim();
      return `${file.slice(dir.length + 1)}: ${ts.flattenDiagnosticMessageText(problem.messageText, '\n')} in: ${text}`;
    }),
  );
}

describe('code of the playbooks', () => {
  it('finds the fences and the inline snippets it has to check', () => {
    expect(SOURCES.map((source) => fences(playbook(source)).length)).toEqual([3, 3, 1]);
    for (const source of SOURCES) expect(inlineCode(source).length, source).toBeGreaterThan(10);
    // Every call that sets up the site is checked, except the ones the text shortens.
    for (const source of SOURCES) {
      for (const span of spans(playbook(source)).filter((text) => /^(?:createPages|tupikPages|tupikImages|defineData)\(/.test(text))) {
        expect(span.includes('...') || INLINE.some(([pattern]) => pattern.test(span)), span).toBe(true);
      }
    }
  });

  /** The same modules with one defect in each playbook, under names of their own. */
  const planted = (
    [
      ['hugo', 'post.slug', 'post.nope'],
      ['jekyll', "trailingSlash: 'always'", 'trailingSlash: true'],
      ['next', 'post.html', 'post.nope'],
    ] as const
  ).flatMap(([source, from, to]) => modules(source).map(([name, code]): readonly [string, string] => [`planted-${name}`, code.replace(from, () => to)]));
  let found: string[] = [];
  // One program for both tests: loading the types is most of its cost.
  beforeAll(() => {
    found = problems([...SOURCES.flatMap(modules), ...planted]);
  }, 60_000);

  it('compiles in strict mode', () => {
    expect(found.filter((line) => !line.startsWith('__planted-'))).toEqual([]);
  });

  it('refuses a planted defect', () => {
    for (const [source, message] of [['hugo', "'nope' does not exist"], ['jekyll', "'true' is not assignable"], ['next', "'nope' does not exist"]] as const) {
      expect(found.some((line) => line.startsWith(`__planted-${source}-`) && line.includes(message)), `${source}\n${found.join('\n')}`).toBe(true);
    }
  });
});

interface PagesApi {
  readonly createPages: (options: Record<string, unknown>) => unknown;
  readonly definePage: (options: Record<string, unknown>) => unknown;
}
interface CoreApi {
  readonly createApp: () => { register(module: unknown): { fetch(request: Request): Response | Promise<Response> } };
}
type Ask = (address: string) => Promise<Response>;

describe('addresses the playbooks promise', () => {
  let serve: (files: readonly string[], options?: Record<string, unknown>) => Ask;

  beforeAll(async () => {
    // By path: `create-tupik` depends on no package of the repository.
    const [pages, core] = (await Promise.all(['pages', 'core'].map((name) => import(resolve(PACKAGES, name, 'dist/index.mjs'))))) as [PagesApi, CoreApi];
    serve = (files, options = {}) => {
      const module = pages.definePage({ access: 'public', component: () => null });
      const app = core.createApp().register(pages.createPages({ ...options, pages: Object.fromEntries(files.map((file) => [file.replace(/^src/, '.'), { default: module }])) }));
      return async (address) => app.fetch(new Request(`http://localhost${address}`));
    };
  });

  /** Cells of the table rows of a playbook, without the backticks. */
  const rows = (source: Source): string[][] =>
    playbook(source).split('\n').filter((line) => line.startsWith('| ')).map((line) => line.slice(2, -2).split(' | '));
  const files = (cell: string): string[] => [...cell.matchAll(/`(src\/pages\/[^`]+\.tsx)`/g)].map((match) => match[1] ?? '');
  /** The entries of the first `redirects: { ... }` in a text. */
  const redirectsOf = (text: string): Record<string, string> =>
    Object.fromEntries([...(/`redirects: \{ ([^}]+) \}`/.exec(text)?.[1] ?? '').matchAll(/'(\S+)': '(\S+)'/g)].map(([, from = '', to = '']) => [from, to]));
  const policy = (cell: string): Record<string, unknown> => (cell.includes("`trailingSlash: 'always'`") ? { trailingSlash: 'always' } : {});

  it('serves each Jekyll permalink style from the file in its row', async () => {
    const styles = rows('jekyll').filter(([, address, target]) => /^`\/\S+`$/.test(address ?? '') && files(target ?? '').length > 0);
    expect(styles.length).toBeGreaterThanOrEqual(4);
    for (const [style, address = '', target = ''] of styles) {
      expect((await serve(files(target), policy(target))(address.slice(1, -1))).status, style).toBe(200);
    }
  });

  it('serves the .html address of uglyURLs', async () => {
    const [, file = '', address = ''] = /`(src\/pages\/posts\/\S+)` answers `(\S+)`/.exec(playbook('hugo')) ?? [];
    expect((await serve([file])(address)).status).toBe(200);
  });

  it('keeps /page2/ with one file, and needs the other one next to a parameter of another name', async () => {
    const row = rows('jekyll').find(([old]) => old?.startsWith('`/page2/`'))?.[1] ?? '';
    const [kept = '', moved = ''] = files(row);
    const asked = serve([kept], { trailingSlash: 'always' });
    expect((await asked('/page2/')).status).toBe(200);
    expect((await asked('/other/')).status).toBe(404); // not a bare parameter, which would take every address
    for (const other of ['[year]', '[category]']) {
      expect(row).toContain(`\`${other}\``);
      expect(() => serve([kept, `src/pages/${other}/[slug].tsx`])).toThrow('Conflicting parameter');
    }
  });

  it('moves /page2/ in one redirect under each trailing slash policy', async () => {
    const row = rows('jekyll').find(([old]) => old?.startsWith('`/page2/`'))?.[1] ?? '';
    const [, moved = ''] = files(row);
    expect(row).toContain("straight to the final address: `'/page2/': '/page/2/'` with `trailingSlash: 'always'`, `'/page2/': '/page/2'` without it.");
    const examples = [...row.matchAll(/`'(\S+)': '(\S+)'` (with|without)\b/g)].map(([, from = '', to = '', word]) => ({ from, to, always: word === 'with' }));
    expect(examples.map(({ always }) => always)).toEqual([true, false]);
    for (const { from, to, always } of examples) {
      const site = [moved, 'src/pages/[year]/[slug].tsx'];
      const options = always ? { trailingSlash: 'always' } : {};
      const ask = serve(site, { ...options, redirects: { [from]: to } });
      expect(from).toBe('/page2/');
      expect((await ask(from)).headers.get('location'), to).toBe(to);
      expect((await ask(to)).status, to).toBe(200);
      // The other form is the one that redirects twice.
      const other = to.endsWith('/') ? to.slice(0, -1) : `${to}/`;
      expect((await ask(other)).headers.get('location'), other).toBe(to);
    }
  });

  it('serves a post of several categories only from the catch-all route', async () => {
    const block = fences(playbook('jekyll')).find((code) => code.startsWith('// src/pages/[...path].tsx')) ?? '';
    const js = ts.transpileModule(`const page = {\n${block}\n};`, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText;
    const post = { slug: 'hello', data: { date: '2024-01-31', categories: ['News', 'tech'] } };
    const list = new Function('posts', `${js}\nreturn page.prerender();`)({ all: () => [post] }) as Array<{ path: string }>;
    const address = `/${list[0]?.path}`;
    expect(playbook('jekyll')).toContain(`\`${address}\``);
    const single = 'src/pages/[category]/[year]/[month]/[day]/[slug].html.tsx';
    expect((await serve([single])(address)).status).toBe(404);
    expect(() => serve([single, 'src/pages/[category]/[sub]/[year]/[month]/[day]/[slug].html.tsx'])).toThrow('Conflicting parameter');
    expect((await serve(['src/pages/[...path].tsx'])(address)).status).toBe(200);
  });

  it.each([['hugo', 'posts'], ['jekyll', 'blog']] as const)('moves the %s address with a dot, which cannot be prerendered', async (source, folder) => {
    const text = playbook(source);
    const redirects = redirectsOf(text);
    const to = `/${folder}/release-1-2/`;
    expect(redirects).toEqual({ [`/${folder}/release-1.2/`]: to, [`/${folder}/release-1.2`]: to });
    expect(text).toMatch(/TODO\(migration\).*dot in the name.*redirects: /);
    const site = [`src/pages/${folder}/[slug].tsx`];
    // The path the build asks for: `canonicalPath` gives no final slash to an address with an extension.
    expect((await serve(site, { trailingSlash: 'always' })(`/${folder}/release-1.2`)).status).toBe(404);
    const ask = serve(site, { trailingSlash: 'always', redirects });
    for (const from of Object.keys(redirects)) expect((await ask(from)).headers.get('location'), from).toBe(to);
    expect((await ask(to)).status).toBe(200);
  });

  it('serves the dotted names of a Hugo site from the slugs of its collection', async () => {
    const block = fences(playbook('hugo')).find((code) => code.startsWith('export const posts =')) ?? '';
    const js = ts.transpileModule(block.replace('export const posts =', 'const options =').replace('defineCollection(', '(').replace(/import\.meta\.glob\(.+\),$/m, '{},'), {
      compilerOptions: { target: ts.ScriptTarget.ES2022 },
    }).outputText;
    const slug = new Function('schema', `${js}\nreturn options.slug;`)({}) as (file: string) => string;
    const ask = serve(['src/pages/posts/[...path].tsx'], { trailingSlash: 'always', redirects: { '/posts/release-1.2/': '/posts/release-1-2/' } });
    for (const [file, address] of [
      ['release-1.2.md', '/posts/release-1-2/'],
      ['release-1.2/index.md', '/posts/release-1-2/'],
      ['v1.2/install.md', '/posts/v1.2/install/'], // the address Hugo gave it
    ] as const) {
      expect(`/posts/${slug(`./posts/${file}`)}/`, file).toBe(address);
      const response = await ask(address);
      expect([response.status, response.headers.get('location')], file).toEqual([200, null]);
    }
    expect((await ask('/posts/release-1.2/')).headers.get('location')).toBe('/posts/release-1-2/');
  });

  it('moves the page of a Hugo section whose folder has a dot, and only that page', async () => {
    const item = playbook('hugo').split('\n').find((line) => line.includes('TODO(migration)') && line.includes('`posts/v1.2/_index.md`')) ?? '';
    const [file = ''] = files(item);
    const redirects = redirectsOf(item);
    const [from, to, bare] = ['/posts/v1.2/', '/posts/v1-2/', '/posts/v1.2'];
    expect(redirects).toEqual({ [from]: to, [bare]: to });
    const [, inside = ''] = /stay at `(\S+)`/.exec(item) ?? [];
    expect([file, inside]).toEqual(['src/pages/posts/v1-2/index.tsx', '/posts/v1.2/install/']);
    const options = { trailingSlash: 'always' };
    // With the dot kept in the name of the page, the address Hugo gave the section does not answer.
    expect((await serve(['src/pages/posts/v1.2/index.tsx'], options)(from)).status).toBe(404);
    const site = [file, 'src/pages/posts/[...path].tsx'];
    // Neither form stands for the other. With one entry alone, the address without the final slash is not redirected: it
    // goes to the catch-all route, which has no such entry, or to no route at all.
    const single = { ...options, redirects: { [from]: to } };
    expect((await serve(site, single)(bare)).headers.get('location')).toBeNull();
    expect((await serve([file], single)(bare)).status).toBe(404);
    const ask = serve(site, { ...options, redirects });
    for (const old of [from, bare]) {
      const moved = await ask(old);
      expect([moved.status, moved.headers.get('location')], old).toEqual([308, to]);
    }
    for (const address of [to, inside]) {
      const response = await ask(address);
      expect([response.status, response.headers.get('location')], address).toEqual([200, null]);
    }
    expect((await serve([file], options)(to)).status).toBe(200); // from its own file, not from the catch-all route
  });

  it('moves the address of a Hugo term with a dot', async () => {
    const item = playbook('hugo').split('\n').find((line) => line.includes('TODO(migration)') && line.includes('dot of a term')) ?? '';
    const redirects = redirectsOf(item);
    const to = '/tags/node-js/';
    expect(redirects).toEqual({ '/tags/node.js/': to, '/tags/node.js': to });
    const options = { trailingSlash: 'always' };
    const site = ['src/pages/tags/[tag].tsx'];
    expect((await serve(site, options)('/tags/node.js')).status).toBe(404); // the path the build asks for
    const ask = serve(site, { ...options, redirects });
    for (const from of Object.keys(redirects)) expect((await ask(from)).headers.get('location'), from).toBe(to);
    expect((await ask(to)).status).toBe(200);
  });

  it('gives the final slash to the new address in the table row of redirect_from', () => {
    const row = rows('jekyll').find(([old]) => old?.startsWith('`redirect_from:`'))?.[1] ?? '';
    expect(row).toContain("`createPages({ redirects: { '/old/': '/new' } })`, a 308. With `trailingSlash: 'always'` the new address is `'/new/'`");
  });

  it.each([['hugo', '`aliases`'], ['jekyll', '`redirect_from`']] as const)('warns that a %s redirect without the final slash takes two steps', async (source, field) => {
    const item = playbook(source).split('\n').find((line) => line.includes('TODO(migration)') && line.includes(`Collect every ${field}`)) ?? '';
    expect(item).toContain("With `trailingSlash: 'always'` end the new address in `/` too, or it redirects twice.");
    const ask = serve(['src/pages/new.tsx'], { trailingSlash: 'always', redirects: { '/old/': '/new' } });
    expect((await ask('/old/')).headers.get('location')).toBe('/new');
    expect((await ask('/new')).headers.get('location')).toBe('/new/');
  });

  it('lists the files and the folders whose name has a dot', async () => {
    const command = /`(find src\/content [^`]+)`/.exec(playbook('hugo'))?.[1] ?? '';
    const root = await mkdtemp(join(tmpdir(), 'tupik-dots-'));
    try {
      for (const file of ['release-1.2.md', 'release-2.0/index.md', 'v1.2/install.md', 'plain/index.md', 'hello.md']) {
        const path = join(root, 'src/content/posts', file);
        await mkdir(dirname(path), { recursive: true });
        await writeFile(path, '');
      }
      const found = execFileSync('sh', ['-c', command], { cwd: root, encoding: 'utf8' }).trim().split('\n').sort();
      expect(found).toEqual(['release-1.2.md', 'release-2.0', 'v1.2'].map((name) => `src/content/posts/${name}`));
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });

  it('names the status a redirect really has', async () => {
    const { status } = await serve([], { redirects: { '/old/': '/new' } })('/old/');
    for (const source of SOURCES) {
      const text = playbook(source).replace('ctx.redirect(url, 307)', '');
      const named = [...text.matchAll(/\b3\d\d\b(?! `)/g)].map((match) => Number(match[0]));
      expect(named.length, source).toBeGreaterThan(0);
      expect(new Set(named), source).toEqual(new Set([status]));
    }
  });
});

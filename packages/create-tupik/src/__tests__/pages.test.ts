import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PassThrough } from 'node:stream';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { HELP, parseArgs, run } from '../cli.js';
import type { CliIO } from '../cli.js';
import { DEFAULT_PAGES_THEME, PAGES_NOTICE, PAGES_RANGE, PAGES_THEMES, UI_RANGE, renderPages } from '../pages-starter/index.js';
import type { PagesTheme } from '../pages-starter/index.js';
import { TUPIK_RANGE } from '../templates.js';

function capture(cwd: string, answers: readonly string[] = []): { io: CliIO; out: () => string; err: () => string } {
  let out = '';
  let err = '';
  const input = new PassThrough();
  input.end(answers.length > 0 ? answers.join('\n') + '\n' : '');
  return {
    io: {
      cwd,
      input,
      stdout: { write: (chunk: string) => { out += chunk; return true; } },
      stderr: { write: (chunk: string) => { err += chunk; return true; } },
    },
    out: () => out,
    err: () => err,
  };
}

let cwd = '';

beforeEach(async () => {
  cwd = await mkdtemp(join(tmpdir(), 'create-tupik-pages-'));
});

afterEach(async () => {
  await rm(cwd, { recursive: true, force: true });
});

const COMMON_FILES = [
  'package.json',
  'tsconfig.json',
  'vite.config.ts',
  'README.md',
  'src/app.ts',
  'src/site.ts',
  'src/server.ts',
  'src/client.ts',
  'src/node.ts',
  'src/pages/index.tsx',
  'test/pages.test.ts',
];

/** Theme-specific data page (`access` + `props` + `load`) and island. */
const THEME_FILES: Readonly<Record<PagesTheme, { dataPage: string; island: string; secret: string }>> = {
  landing: { dataPage: 'src/pages/account.tsx', island: 'src/islands/PricingToggle.tsx', secret: "apiKey: 'secret'" },
  blog: { dataPage: 'src/pages/posts/[slug].tsx', island: 'src/islands/LikeButton.tsx', secret: "editorNotes: 'secret'" },
  docs: { dataPage: 'src/pages/docs/[...path].tsx', island: 'src/islands/Helpful.tsx', secret: "internalNotes: 'secret'" },
};

describe('--theme parsing', () => {
  it('reads --theme in both forms', () => {
    expect(parseArgs(['app', '-t', 'pages', '--theme', 'blog'])).toMatchObject({ dir: 'app', template: 'pages', theme: 'blog' });
    expect(parseArgs(['--theme=docs', 'x'])).toMatchObject({ dir: 'x', theme: 'docs' });
  });

  it('rejects a missing --theme value', () => {
    expect(() => parseArgs(['app', '--theme'])).toThrow(/requires a value/);
  });

  it('lists the pages template and the themes in --help', () => {
    expect(HELP).toContain('pages');
    expect(HELP).toContain('--theme');
    for (const theme of PAGES_THEMES) expect(HELP).toContain(theme);
  });
});

describe('create-tupik --template pages', () => {
  it.each(PAGES_THEMES)('scaffolds the %s theme with the expected files', async (theme) => {
    const c = capture(cwd);
    expect(await run(['site', '--template', 'pages', '--theme', theme], c.io)).toBe(0);
    const dir = join(cwd, 'site');
    const { dataPage, island } = THEME_FILES[theme];
    for (const file of [...COMMON_FILES, dataPage, island]) {
      expect((await readFile(join(dir, file), 'utf8')).length, file).toBeGreaterThan(0);
    }
    expect((await readdir(join(dir, 'src'))).sort()).toEqual(['app.ts', 'client.ts', 'components', 'config.ts', 'data', 'islands', 'node.ts', 'pages', ...(theme === 'landing' ? [] : ['params.ts']), 'server.ts', 'site.ts', 'styles.ts'].sort());
    expect(c.out()).toContain('Created pages app (' + theme + ' theme)');
  });

  it('prints the preview notice', async () => {
    const c = capture(cwd);
    expect(await run(['site', '-t', 'pages', '--theme', 'landing'], c.io)).toBe(0);
    expect(c.out()).toContain('@tupik/pages is a preview and not on npm yet');
    expect(c.out()).toContain(PAGES_NOTICE);
  });

  it('does not print the notice for the runtime templates', async () => {
    const c = capture(cwd);
    expect(await run(['api', '-t', 'node'], c.io)).toBe(0);
    expect(c.out()).not.toContain('preview');
  });

  it('defaults to landing when the theme answer is empty', async () => {
    const c = capture(cwd);
    expect(await run(['site', '--template', 'pages'], c.io)).toBe(0);
    expect(c.out()).toContain('Theme [landing/blog/docs] (landing)');
    expect(c.out()).toContain('landing theme');
  });

  it('asks for the theme only when the template is pages', async () => {
    const pages = capture(cwd, ['site', 'pages', 'docs']);
    expect(await run([], pages.io)).toBe(0);
    expect(pages.out()).toContain('Theme [');
    expect(pages.out()).toContain('docs theme');

    const node = capture(cwd, ['api', 'node']);
    expect(await run([], node.io)).toBe(0);
    expect(node.out()).not.toContain('Theme [');
  });

  it('--theme alone implies the pages template', async () => {
    const c = capture(cwd);
    expect(await run(['site', '--theme', 'blog'], c.io)).toBe(0);
    expect(c.out()).toContain('blog theme');
  });

  it('rejects an unknown theme, a conflicting template and --example', async () => {
    const unknown = capture(cwd);
    expect(await run(['a', '-t', 'pages', '--theme', 'shop'], unknown.io)).toBe(1);
    expect(unknown.err()).toContain('Invalid theme');

    const runtime = capture(cwd);
    expect(await run(['b', '-t', 'node', '--theme', 'blog'], runtime.io)).toBe(1);
    expect(runtime.err()).toContain('--theme');

    const example = capture(cwd);
    expect(await run(['c', '--example', 'minimal', '--theme', 'blog'], example.io)).toBe(1);
    expect(example.err()).toContain('--example');
  });

  it('asks only the directory with --example and no directory', async () => {
    const c = capture(cwd, ['asked-example']);
    expect(await run(['--example', 'minimal'], c.io)).toBe(0);
    expect(c.out()).toContain('Project name');
    expect(c.out()).not.toContain('Template [');
  });

  it('refuses --example together with the pages template', async () => {
    const c = capture(cwd);
    expect(await run(['d', '--example', 'minimal', '-t', 'pages'], c.io)).toBe(1);
    expect(c.err()).toContain('conflicts');
  });
});

describe('pages starter sources', () => {
  it.each(PAGES_THEMES)('%s: every definePage declares access and the data page cuts a secret', (theme) => {
    const files = renderPages(theme, 'demo');
    const pageFiles = Object.entries(files).filter(([path]) => path.startsWith('src/pages/'));
    expect(pageFiles.length).toBeGreaterThanOrEqual(2);
    for (const [path, source] of pageFiles) {
      const definitions = source.match(/definePage\(\{/g) ?? [];
      const accesses = source.match(/access: '(public|authenticated)'/g) ?? [];
      expect(definitions.length, path).toBe(1);
      expect(accesses.length, path).toBe(1);
    }
    const data = files[THEME_FILES[theme].dataPage] ?? '';
    expect(data).toMatch(/props: \w+/);
    expect(data).toContain('load:');
    expect(data).toContain('classify(');
    expect(data).toContain(THEME_FILES[theme].secret);
  });

  it('blog marks the author email pii; landing guards the account page', () => {
    expect(renderPages('blog', 'demo')['src/pages/posts/[slug].tsx']).toContain("authorEmail: 'pii'");
    expect(renderPages('landing', 'demo')['src/pages/account.tsx']).toContain("access: 'authenticated'");
  });

  it.each(PAGES_THEMES)('%s: one island, served through hydrateIslands, with no hex colors or inline styles', (theme) => {
    const files = renderPages(theme, 'demo');
    expect(Object.keys(files).filter((path) => path.startsWith('src/islands/'))).toEqual([THEME_FILES[theme].island]);
    expect(files['src/client.ts']).toContain('hydrateIslands');
    expect(files['src/node.ts']).toContain('withStatic');
    expect(files['vite.config.ts']).toContain('tupikPages()');
    for (const [path, source] of Object.entries(files)) {
      expect(source, path).not.toMatch(/#[0-9a-fA-F]{6}\b/);
      expect(source, path).not.toContain('style=');
    }
  });

  it.each(PAGES_THEMES)('%s: no component or page passes 200 lines and Tupik UI is loaded', (theme) => {
    const files = renderPages(theme, 'demo');
    for (const [path, source] of Object.entries(files)) expect(source.split('\n').length, path).toBeLessThanOrEqual(200);
    expect(files['src/styles.ts']).toContain("'@tupik/ui/css'");
    expect(files['src/styles.ts']).toContain("'@tupik/ui-blocks/css'");
  });

  it('puts the project name in the brand', () => {
    expect(renderPages('landing', 'my-cool-site')['src/config.ts']).toContain('name: "My Cool Site"');
  });

  it('declares scripts and dependencies; the preview packages track their workspace versions', async () => {
    const pkg = JSON.parse(renderPages('docs', 'demo')['package.json'] ?? '{}') as {
      scripts: Record<string, string>;
      dependencies: Record<string, string>;
    };
    expect(Object.keys(pkg.scripts)).toEqual(expect.arrayContaining(['dev', 'build', 'start', 'test']));
    expect(pkg.dependencies['@tupik/core']).toBe(TUPIK_RANGE);
    for (const [name, range] of [['pages', PAGES_RANGE], ['ui', UI_RANGE], ['ui-blocks', UI_RANGE]] as const) {
      const workspace = JSON.parse(await readFile(new URL('../../../' + name + '/package.json', import.meta.url), 'utf8')) as { version: string };
      expect(pkg.dependencies['@tupik/' + name]).toBe('^' + workspace.version);
      expect(pkg.dependencies['@tupik/' + name]).toBe(range);
    }
  });

  it('exposes a default theme', () => {
    expect(PAGES_THEMES).toContain(DEFAULT_PAGES_THEME);
  });
});

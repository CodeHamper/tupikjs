import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PassThrough } from 'node:stream';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { HELP, parseArgs, run } from '../cli.js';
import type { CliIO } from '../cli.js';
import { compareNames, DEFAULT_PAGES_THEME, PAGES_RANGE, PAGES_THEMES, UI_RANGE, renderPages, startersDir } from '../pages-starter/index.js';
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

/** Theme-specific data page (`access` + `props` + `load`), its secret field and the islands the theme ships. */
const THEME_FILES: Readonly<Record<PagesTheme, { dataPage: string; islands: readonly string[]; secret: string }>> = {
  landing: { dataPage: 'src/pages/account.tsx', islands: ['src/islands/PricingToggle.tsx', 'src/islands/ThemeToggle.tsx'], secret: "apiKey: 'secret'" },
  blog: { dataPage: 'src/pages/posts/[slug].tsx', islands: ['src/islands/CopyLink.tsx', 'src/islands/ReadingProgress.tsx'], secret: "authorNote: 'secret'" },
  docs: { dataPage: 'src/pages/docs/[...path].tsx', islands: ['src/islands/Helpful.tsx', 'src/islands/Search.tsx'], secret: "internalNotes: 'secret'" },
  dashboard: {
    dataPage: 'src/pages/account.tsx',
    islands: ['HoldToDelete', 'InboxThread', 'InvoiceTable', 'KanbanBoard', 'ThemeToggle', 'ToastButton'].map((name) => `src/islands/${name}.tsx`),
    secret: "apiKey: 'secret'",
  },
};

/** Entry points every theme has in `src/`. */
const CORE_SRC = ['app.ts', 'client.ts', 'components', 'config.ts', 'islands', 'node.ts', 'pages', 'server.ts', 'site.ts', 'styles.ts'];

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
    const { dataPage, islands } = THEME_FILES[theme];
    for (const file of [...COMMON_FILES, dataPage, ...islands]) {
      expect((await readFile(join(dir, file), 'utf8')).length, file).toBeGreaterThan(0);
    }
    expect(await readdir(join(dir, 'src'))).toEqual(expect.arrayContaining(CORE_SRC));
    expect(c.out()).toContain('Created pages app (' + theme + ' theme)');
  });

  it('prints the next steps without a preview notice, now that the packages are on npm', async () => {
    const c = capture(cwd);
    expect(await run(['site', '-t', 'pages', '--theme', 'landing'], c.io)).toBe(0);
    expect(c.out()).toContain('npm install');
    expect(c.out()).not.toContain('not on npm');
  });

  it('defaults to landing when the theme answer is empty', async () => {
    const c = capture(cwd);
    expect(await run(['site', '--template', 'pages'], c.io)).toBe(0);
    expect(c.out()).toContain('Theme [' + PAGES_THEMES.join('/') + '] (landing)');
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

  it.each(PAGES_THEMES)('%s: its islands, served through hydrateIslands, with no hex colors or inline styles', (theme) => {
    const files = renderPages(theme, 'demo');
    expect(Object.keys(files).filter((path) => path.startsWith('src/islands/')).sort()).toEqual([...THEME_FILES[theme].islands].sort());
    expect(files['src/client.ts']).toContain('hydrateIslands');
    expect(files['src/node.ts']).toContain('withStatic');
    expect(files['vite.config.ts']).toContain('tupikPages()');
    for (const [path, source] of Object.entries(files)) {
      expect(source, path).not.toMatch(/#[0-9a-fA-F]{6}\b/);
      // Inline styles only set documented CSS variables (`--value`, `--v`, `--gap`...), never a color or a property.
      for (const line of source.split('\n').filter((text) => text.includes('style='))) expect(line, path).toMatch(/style=\{?\{?\s*['"]--/);
    }
  });

  it.each(PAGES_THEMES)('%s: no component or page passes 200 lines and Tupik UI is loaded', (theme) => {
    const files = renderPages(theme, 'demo');
    for (const [path, source] of Object.entries(files)) expect(source.split('\n').length, path).toBeLessThanOrEqual(200);
    expect(files['src/styles.ts']).toContain("'@tupik/ui/css'");
    expect(files['src/styles.ts']).toContain("'@tupik/ui-blocks/css'");
  });

  it.each(PAGES_THEMES)('%s: ships its design stylesheets, loaded after Tupik UI and kept in the components layer', (theme) => {
    const files = renderPages(theme, 'demo');
    const sheets = Object.keys(files).filter((path) => path.startsWith('src/design/') && path.endsWith('.css'));
    expect(sheets.length).toBeGreaterThan(0);
    const styles = files['src/styles.ts'] ?? '';
    for (const path of sheets) {
      const line = `import './${path.slice('src/'.length)}';`;
      expect(styles, path).toContain(line);
      expect(styles.indexOf(line), path).toBeGreaterThan(styles.indexOf("'@tupik/ui-blocks/css'"));
      expect(files[path], path).toContain('@layer tk.components {');
    }
  });

  it.each(PAGES_THEMES)('%s: links the favicon it ships, and no block that scrolls sideways is out of reach of the keyboard', (theme) => {
    const files = renderPages(theme, 'demo');
    expect(files['public/favicon.svg']).toContain('<svg');
    expect(files['src/site.ts']).toContain("rel: 'icon', href: '/favicon.svg'");
    for (const [path, source] of Object.entries(files).filter(([name]) => name.endsWith('.tsx'))) {
      for (const tag of source.match(/<(?:pre|div class="table-wrap")(?=[\s>])[^>]*>/g) ?? []) {
        // The skeleton table has nothing to read; every other one takes the focus.
        if (!path.endsWith('DataShowcase.tsx')) expect(tag, path).toContain('tabIndex={0}');
      }
    }
  });

  it.each(['landing', 'dashboard'] as const)('%s: signs in and out through form posts, and opens the phone menu from the start side', (theme) => {
    const files = renderPages(theme, 'demo');
    expect(files['src/pages/sign-in.tsx']).toContain("'set-cookie': SIGN_IN_COOKIE");
    expect(files['src/pages/sign-out.tsx']).toContain("'set-cookie': SIGN_OUT_COOKIE");
    const sources = Object.values(files).join('\n');
    expect(sources).toContain('action="/sign-out"');
    expect(sources).toContain('modal drawer drawer-start');
  });

  it('dashboard: every keyboard shortcut it shows exists', () => {
    const files = renderPages('dashboard', 'demo');
    expect(files['src/components/Topbar.tsx']).toContain('data-hotkey="mod+k"');
    expect(files['src/components/CommandMenu.tsx']).toContain('data-command=""');
    // The value the ThemeToggle island listens for (theme-islands.test.ts).
    expect(files['src/components/CommandMenu.tsx']).toContain('data-value="theme"');
    expect(Object.values(files).join('\n')).not.toContain('<kbd>/</kbd>');
  });

  it.each(PAGES_THEMES)('%s: one theme key, the system preference by default and a single toggle handler', (theme) => {
    const files = renderPages(theme, 'demo');
    const source = files['src/theme.ts'] ?? '';
    expect(source).toContain("THEME_KEY = 'tupik-theme'");
    expect(source).toContain("'data-theme': 'auto'");
    expect(files['test/theme.test.ts']).toContain('THEME_SCRIPT');
    const site = files['src/site.ts'] ?? '';
    expect(site).toContain('htmlAttrs: THEME_ATTRS');
    expect(site).toContain('{ inline: THEME_SCRIPT }');
    // `@tupik/ui/js` switches the theme on `[data-theme-toggle]` too: with both, one click would switch it twice.
    const loadsUi = files['src/client.ts']?.includes("'@tupik/ui/js'") ?? false;
    expect(site.includes('{ inline: THEME_TOGGLE_SCRIPT }')).toBe(!loadsUi);
    // The same goes for the island: a starter that loads `@tupik/ui/js` has the island and no button with the attribute.
    expect('src/islands/ThemeToggle.tsx' in files).toBe(loadsUi);
    const toggles = Object.keys(files).filter((path) => path.startsWith('src/') && path !== 'src/theme.ts' && files[path]?.includes('data-theme-toggle'));
    expect(toggles).toEqual(loadsUi ? [] : ['src/components/Navbar.tsx']);
    // Only src/theme.ts touches the choice (docs also saves its page feedback, under a key per page).
    for (const [path, text] of Object.entries(files)) {
      if (path.startsWith('src/') && path !== 'src/theme.ts') expect(text, path).not.toMatch(/localStorage\.\w+\((?!storageKey\()|dataset\.theme|setAttribute\('data-theme'/);
    }
  });

  it('uses the theme key of @tupik/ui', async () => {
    const ui = await readFile(new URL('../../../ui/src/ui.js', import.meta.url), 'utf8');
    const key = /const KEY = '([^']+)'/.exec(ui)?.[1];
    expect(key).toBeDefined();
    expect(renderPages('landing', 'demo')['src/theme.ts']).toContain(`THEME_KEY = '${key}'`);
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
    // @tupik/schema is in the fixed group with @tupik/core: the schema builders ship with it, not with zod.
    expect(pkg.dependencies['@tupik/schema']).toBe(TUPIK_RANGE);
    expect(pkg.dependencies['zod']).toBeUndefined();
    for (const [name, range] of [['pages', PAGES_RANGE], ['ui', UI_RANGE], ['ui-blocks', UI_RANGE]] as const) {
      const workspace = JSON.parse(await readFile(new URL('../../../' + name + '/package.json', import.meta.url), 'utf8')) as { version: string };
      expect(pkg.dependencies['@tupik/' + name]).toBe('^' + workspace.version);
      expect(pkg.dependencies['@tupik/' + name]).toBe(range);
    }
  });

  it('fails clearly when the starters folder is missing', () => {
    expect(() => startersDir('/')).toThrow('starters/pages folder is missing');
  });

  it('exposes a default theme', () => {
    expect(PAGES_THEMES).toContain(DEFAULT_PAGES_THEME);
  });

  it('orders names for the starter listing', () => {
    expect(compareNames('a', 'b')).toBe(-1);
    expect(compareNames('a', 'a')).toBe(0);
    expect(compareNames('b', 'a')).toBe(1);
  });
});

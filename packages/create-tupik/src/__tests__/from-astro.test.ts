import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PassThrough } from 'node:stream';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createdMessage, HELP, parseArgs, run, scaffoldFiles } from '../cli.js';
import type { CliIO } from '../cli.js';
import { MIGRATION_FILE, MIGRATION_SOURCES, MIGRATION_THEME, renderMigration } from '../migrate/index.js';
import { DEFAULT_PAGES_THEME, renderPages } from '../pages-starter/index.js';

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

/** Every file under `root`, as sorted `/`-separated paths. */
async function tree(root: string, base = root): Promise<string[]> {
  const files: string[] = [];
  for (const entry of await readdir(root, { withFileTypes: true })) {
    const path = join(root, entry.name);
    if (entry.isDirectory()) files.push(...(await tree(path, base)));
    else files.push(path.slice(base.length + 1).split('\\').join('/'));
  }
  return files.sort();
}

let cwd = '';

beforeEach(async () => {
  cwd = await mkdtemp(join(tmpdir(), 'create-tupik-from-'));
});

afterEach(async () => {
  await rm(cwd, { recursive: true, force: true });
});

describe('--from parsing', () => {
  it('reads --from in both forms and lists it in the help', () => {
    expect(parseArgs(['site', '--from', 'astro'])).toEqual({ dir: 'site', from: 'astro', force: false, help: false, version: false });
    expect(parseArgs(['--from=astro', 'site'])).toMatchObject({ dir: 'site', from: 'astro' });
    expect(() => parseArgs(['site', '--from'])).toThrow(/requires a value/);
    expect(HELP).toContain('--from <name>');
    expect(HELP).toContain('npx create-tupik site --from astro');
    expect(MIGRATION_SOURCES).toEqual(['astro', 'hugo', 'jekyll', 'next']);
  });

  it('leaves the options of every other command as they were', () => {
    expect(parseArgs(['app', '-t', 'bun', '--force'])).toEqual({ dir: 'app', template: 'bun', force: true, help: false, version: false });
  });
});

describe('create-tupik --from astro', () => {
  it('writes the Pages blog starter plus MIGRATION.md, without asking anything', async () => {
    const { io, out, err } = capture(cwd);

    expect(await run(['site', '--from', 'astro'], io)).toBe(0);
    expect(err()).toBe('');
    expect(out()).not.toContain('Template [');
    expect(out()).not.toContain('Theme [');
    expect(out()).toContain('Created pages app (blog theme) for a migration from astro in site');
    expect(out()).toContain('MIGRATION.md');

    const expected = renderPages('blog', 'site');
    const files = await tree(join(cwd, 'site'));
    expect(files).toEqual([...Object.keys(expected), MIGRATION_FILE].sort());
    for (const [file, contents] of Object.entries(expected)) {
      if (file !== 'README.md') expect(await readFile(join(cwd, 'site', file), 'utf8'), file).toBe(contents);
    }
    expect(JSON.parse(await readFile(join(cwd, 'site', 'package.json'), 'utf8'))).toMatchObject({ name: 'site' });
  });

  it('points the README at the playbook and keeps the rest of it', async () => {
    const { io } = capture(cwd);
    await run(['site', '--from', 'astro'], io);
    const readme = await readFile(join(cwd, 'site', 'README.md'), 'utf8');

    expect(readme.startsWith(renderPages('blog', 'site')['README.md'] as string)).toBe(true);
    expect(readme).toContain('## Migrating from Astro');
    expect(readme).toContain('[MIGRATION.md](MIGRATION.md)');
  });

  it('writes a playbook with TODO markers for collections, routes and images, and no promise of conversion', async () => {
    const { io } = capture(cwd);
    await run(['site', '--from', 'astro'], io);
    const playbook = await readFile(join(cwd, 'site', MIGRATION_FILE), 'utf8');

    expect(playbook.startsWith('# Migrating from Astro to Tupik Pages')).toBe(true);
    expect(playbook.match(/- \[ \] TODO\(migration\):/g)?.length).toBeGreaterThanOrEqual(12);
    for (const term of [
      'src/content.config.ts',
      'defineCollection',
      'defineData',
      'checkReferences',
      'getStaticPaths',
      'prerender',
      'definePage',
      "hydrate: 'only'",
      '@tupik/pages/images',
      'rssFeed',
      'i18n',
      'https://tupik.org/docs/migration/',
    ]) {
      expect(playbook, term).toContain(term);
    }
    expect(playbook).toContain('does not convert `.astro` files');
    expect(playbook).not.toContain('__TUPIK_BRAND__');
  });

  it('takes another theme with --theme', async () => {
    const { io, out } = capture(cwd);

    expect(await run(['docs-site', '--from', 'astro', '--theme', 'docs'], io)).toBe(0);
    expect(out()).toContain('Created pages app (docs theme) for a migration from astro in docs-site');
    expect(await tree(join(cwd, 'docs-site'))).toEqual([...Object.keys(renderPages('docs', 'docs-site')), MIGRATION_FILE].sort());
    expect(await readFile(join(cwd, 'docs-site', MIGRATION_FILE), 'utf8')).toContain('`docs` theme');
  });

  it('accepts --template pages and asks only for the name when the directory is missing', async () => {
    const { io, out } = capture(cwd, ['moved']);

    expect(await run(['--from', 'astro', '--template', 'pages'], io)).toBe(0);
    expect(out()).toContain('Project name');
    expect(out()).not.toContain('Theme [');
    expect(await tree(join(cwd, 'moved'))).toContain(MIGRATION_FILE);
  });

  it('refuses a non-empty directory without --force, like every template, and writes into it with --force', async () => {
    await mkdir(join(cwd, 'taken'));
    await writeFile(join(cwd, 'taken', 'astro.config.mjs'), 'export default {};');
    const refused = capture(cwd);

    expect(await run(['taken', '--from', 'astro'], refused.io)).toBe(1);
    expect(refused.err()).toBe('create-tupik: Directory "taken" is not empty. Use --force to write into it.\n');
    expect(await readdir(join(cwd, 'taken'))).toEqual(['astro.config.mjs']);

    const forced = capture(cwd);
    expect(await run(['taken', '--from', 'astro', '--force'], forced.io)).toBe(0);
    expect(await readdir(join(cwd, 'taken'))).toEqual(expect.arrayContaining(['astro.config.mjs', MIGRATION_FILE, 'package.json']));
    expect(await readFile(join(cwd, 'taken', 'astro.config.mjs'), 'utf8')).toBe('export default {};');
  });

  it('refuses an unknown source and the flags it cannot combine with', async () => {
    const fail = async (argv: string[]): Promise<string> => {
      const { io, err } = capture(cwd);
      expect(await run(argv, io)).toBe(1);
      return err();
    };

    expect(await fail(['site', '--from', 'gatsby'])).toBe('create-tupik: Invalid --from "gatsby". Use one of: astro, hugo, jekyll, next\n');
    expect(await fail(['site', '--from', 'astro', '--template', 'node'])).toBe('create-tupik: --from astro scaffolds the pages template; --template node conflicts\n');
    expect(await fail(['site', '--from', 'astro', '--example', 'minimal'])).toBe('create-tupik: --from astro scaffolds the pages template; --example conflicts\n');
    expect(await fail(['site', '--from', 'astro', '--theme', 'nope'])).toMatch(/Invalid theme "nope"/);
    expect(await readdir(cwd)).toEqual([]);
  });

  it('adds nothing to a scaffold that does not ask for it', async () => {
    const pages = capture(cwd);
    await run(['plain', '--template', 'pages', '--theme', 'blog'], pages.io);
    const api = capture(cwd);
    await run(['api', '--template', 'node'], api.io);

    expect(await tree(join(cwd, 'plain'))).toEqual(Object.keys(renderPages('blog', 'plain')).sort());
    expect(await readFile(join(cwd, 'plain', 'README.md'), 'utf8')).toBe(renderPages('blog', 'plain')['README.md']);
    expect(await tree(join(cwd, 'api'))).not.toContain(MIGRATION_FILE);
    expect(pages.out()).toContain('Created pages app (blog theme) in plain');
  });

  it('builds the same files in memory', () => {
    const files = renderMigration('astro', 'blog', 'site');

    expect(Object.keys(files).sort()).toEqual([...Object.keys(renderPages('blog', 'site')), MIGRATION_FILE].sort());
    expect(files[MIGRATION_FILE]).toContain('`blog` theme');
  });

  it('falls back to an empty README when the starter has none', () => {
    const files = renderMigration('astro', 'blog', 'site', () => ({}));

    expect(files[MIGRATION_FILE]).toBeDefined();
    expect(files['README.md']).toContain('## Migrating from Astro');
  });

  it('defaults the pages theme for direct scaffoldFiles callers', () => {
    expect(Object.keys(scaffoldFiles(undefined, 'pages', undefined, undefined, 'site')).sort()).toEqual(
      Object.keys(renderPages(DEFAULT_PAGES_THEME, 'site')).sort(),
    );
    expect(Object.keys(scaffoldFiles(undefined, 'pages', 'astro', undefined, 'site')).sort()).toEqual(
      Object.keys(renderMigration('astro', MIGRATION_THEME, 'site')).sort(),
    );
  });

  it('defaults the pages theme in the created message', () => {
    expect(createdMessage(undefined, 'pages', undefined, undefined, 'site')).toContain(
      `Created pages app (${DEFAULT_PAGES_THEME} theme) in site`,
    );
    expect(createdMessage(undefined, 'pages', 'astro', undefined, 'site')).toContain(
      `Created pages app (${MIGRATION_THEME} theme) for a migration from astro in site`,
    );
  });
});

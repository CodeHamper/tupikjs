// Every `--from` source has a playbook of its own, and the CLI, the README and the site list the same sources.
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PassThrough } from 'node:stream';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { HELP, run } from '../cli.js';
import { isMigrationSource, MIGRATION_FILE, MIGRATION_SOURCES, renderMigration } from '../migrate/index.js';
import type { MigrationSource } from '../migrate/index.js';
import { PAGES_THEMES, renderPages } from '../pages-starter/index.js';

const repo = new URL('../../../../', import.meta.url);
const read = (path: string): Promise<string> => readFile(new URL(path, repo), 'utf8');
const playbook = (source: MigrationSource): string => renderMigration(source, 'blog', 'site')[MIGRATION_FILE] ?? '';
const todos = (text: string): string[] => text.split('\n').filter((line) => line.startsWith('- [ ] TODO(migration): '));
const headings = (text: string): string[] => [...text.matchAll(/^## \d+\. (.+)$/gm)].map((match) => match[1] ?? '');

interface Expected {
  readonly name: string;
  readonly sections: readonly string[];
  readonly terms: readonly string[];
}

const EXPECTED: Readonly<Record<Exclude<MigrationSource, 'astro'>, Expected>> = {
  hugo: {
    name: 'Hugo',
    sections: [
      'Before you move anything',
      'Content and front matter',
      'Templates and routes',
      'Lists, taxonomies and pagination',
      'Shortcodes and render hooks',
      'Styles, scripts and images',
      'Configuration, redirects, SEO and feeds',
      'Finish',
    ],
    terms: ['_index.md', 'index.md', 'hugo convert toYAML', 'layouts/partials/', '[taxonomies]', '{{< figure', 'hugo.toml', 'aliases', '/index.xml', '[permalinks]', 'uglyURLs', 'static/'],
  },
  jekyll: {
    name: 'Jekyll',
    sections: [
      'Before you move anything',
      'Posts, drafts and collections',
      'Permalinks and routes',
      'Layouts, includes and Liquid',
      'Liquid and kramdown inside the posts',
      'Lists, categories and pagination',
      'Styles, assets and images',
      'Configuration, SEO and feed',
      'Finish',
    ],
    terms: ['_posts/', '_drafts/', '_pages/', '_layouts/', '{% include', 'collections:', '_data/', 'permalink', 'redirect_from', 'jekyll-seo-tag', '/feed.xml', '_config.yml', '.nojekyll', '_sass/'],
  },
  next: {
    name: 'Next.js',
    sections: [
      'Before you move anything',
      'Routes',
      'Data and rendering mode',
      'Components and islands',
      'Metadata, sitemap and feed',
      'Images, fonts and styles',
      'API routes, middleware, configuration',
      'Finish',
    ],
    terms: ['definePage', 'app/page.tsx', 'pages/index.tsx', 'generateStaticParams', 'getStaticPaths', 'getServerSideProps', 'revalidate', 'generateMetadata', 'next/image', "'use client'", '[[...slug]]', 'Server Actions', 'next.config', 'NEXT_PUBLIC_'],
  },
};
const NEW_SOURCES = ['hugo', 'jekyll', 'next'] as const;

let cwd = '';
beforeEach(async () => {
  cwd = await mkdtemp(join(tmpdir(), 'create-tupik-sources-'));
});
afterEach(async () => {
  await rm(cwd, { recursive: true, force: true });
});

async function cli(argv: readonly string[]): Promise<{ code: number; out: string; err: string }> {
  let out = '';
  let err = '';
  const input = new PassThrough();
  input.end();
  const code = await run(argv, {
    cwd,
    input,
    stdout: { write: (chunk: string) => { out += chunk; return true; } },
    stderr: { write: (chunk: string) => { err += chunk; return true; } },
  });
  return { code, out, err };
}

describe('migration sources', () => {
  it('recognizes every source and nothing else', () => {
    for (const source of MIGRATION_SOURCES) expect(isMigrationSource(source), source).toBe(true);
    for (const value of ['', 'Hugo', 'nextjs', 'next.js', 'toString', '__proto__']) expect(isMigrationSource(value), value).toBe(false);
  });

  it('lists every source when --from is not one of them, and writes nothing', async () => {
    const { code, err } = await cli(['site', '--from', 'nextjs']);
    expect(code).toBe(1);
    expect(err).toBe(`create-tupik: Invalid --from "nextjs". Use one of: ${MIGRATION_SOURCES.join(', ')}\n`);
    expect(await readdir(cwd)).toEqual([]);
  });

  it('refuses a second --from, in either form, and writes nothing', async () => {
    for (const argv of [['--from', 'hugo', '--from', 'next'], ['--from=hugo', '--from', 'next'], ['--from', 'hugo', '--from=next']]) {
      const { code, err } = await cli(['site', ...argv]);
      expect(code, argv.join(' ')).toBe(1);
      expect(err).toBe('create-tupik: Option --from takes one source, but it was given twice: hugo, next\n');
    }
    expect((await cli(['site', '--from', 'hugo', '--from', 'hugo'])).code).toBe(1);
    expect(await readdir(cwd)).toEqual([]);
  });

  it('gives each source a playbook of its own', () => {
    const texts = MIGRATION_SOURCES.map(playbook);
    expect(new Set(texts).size).toBe(MIGRATION_SOURCES.length);
    // Only the closing steps every migration shares may repeat.
    const seen = new Map<string, number>();
    for (const line of texts.flatMap((text) => [...new Set(todos(text))])) seen.set(line, (seen.get(line) ?? 0) + 1);
    expect([...seen.values()].filter((count) => count > 1).length).toBeLessThanOrEqual(3);
  });
});

describe.each(NEW_SOURCES)('create-tupik --from %s', (source) => {
  const { name, sections, terms } = EXPECTED[source];

  it('writes the blog starter plus MIGRATION.md, and points the README at it', async () => {
    const { code, out, err } = await cli(['site', '--from', source]);
    expect(err).toBe('');
    expect(code).toBe(0);
    expect(out).toContain(`Created pages app (blog theme) for a migration from ${source} in site`);

    const starter = renderPages('blog', 'site');
    const files = renderMigration(source, 'blog', 'site');
    expect(Object.keys(files).sort()).toEqual([...Object.keys(starter), MIGRATION_FILE].sort());
    for (const [file, contents] of Object.entries(files)) {
      expect(await readFile(join(cwd, 'site', file), 'utf8'), file).toBe(contents);
      if (file !== 'README.md' && file !== MIGRATION_FILE) expect(contents, file).toBe(starter[file]);
    }
    expect(files['README.md']).toContain(`## Migrating from ${name}\n\nThis project was created with \`--from ${source}\``);
  });

  it('has its sections in order, each with work to do, and says that nothing is converted', () => {
    const text = playbook(source);
    expect(text.startsWith(`# Migrating from ${name} to Tupik Pages\n`)).toBe(true);
    expect(headings(text)).toEqual(sections);
    expect([...text.matchAll(/^## (\d+)\./gm)].map((match) => Number(match[1]))).toEqual(sections.map((_, index) => index));
    for (const part of text.split(/^## /m).slice(1)) expect(todos(part).length, part.split('\n')[0]).toBeGreaterThan(0);
    expect(text).toMatch(/did not read your .+ project and converts no (template|file)/);
    expect(text).toContain('https://tupik.org/docs/migration/');
  });

  it('maps the concepts of the source and the parts every site has', () => {
    const text = playbook(source);
    for (const term of terms) expect(text, term).toContain(term);
    for (const term of ['defineCollection', 'prerender', 'defineLayout', 'redirects', 'sitemap: { origin', 'robots: { rules }', 'rssFeed', 'staticPaths', '@tupik/pages/image', 'src/styles.ts', 'golden list', 'checkLinks: true']) {
      expect(text, term).toContain(term);
    }
  });

  it('is well-formed Markdown: closed fences and tables with one width', () => {
    const lines = playbook(source).split('\n');
    expect(lines.filter((line) => line.startsWith('```')).length % 2).toBe(0);
    let width = 0;
    for (const line of lines) {
      if (!line.startsWith('|')) {
        width = 0;
        continue;
      }
      const cells = line.replace(/\\\|/g, '').split('|').length;
      if (width !== 0) expect(cells, line).toBe(width);
      width = cells;
      expect(line.endsWith('|'), line).toBe(true);
      expect((line.match(/`/g) ?? []).length % 2, line).toBe(0);
    }
    expect(playbook(source)).not.toMatch(/undefined|\[object|\$\{|TODO: |__TUPIK_BRAND__/);
  });

  it('names the theme it was written with', () => {
    for (const theme of PAGES_THEMES) expect(renderMigration(source, theme, 'site')[MIGRATION_FILE]).toContain(`(\`${theme}\` theme)`);
  });

  it('names only entry points that @tupik packages export', async () => {
    const text = playbook(source);
    const entries = [...new Set([...text.matchAll(/@tupik\/([a-z-]+)((?:\/[a-z-]+)?)/g)].map((match) => `${match[1]} .${match[2]}`))];
    expect(entries.length).toBeGreaterThan(2);
    for (const entry of entries) {
      const [pkg, path] = entry.split(' ') as [string, string];
      const { exports } = JSON.parse(await read(`packages/${pkg}/package.json`)) as { exports: Record<string, unknown> };
      expect(Object.keys(exports), entry).toContain(path);
    }
  });
});

describe('snippets of the playbooks', () => {
  /** The `slug` function as printed in the playbook, so a wrong escape in the source of the template fails here. */
  function slugOf(source: MigrationSource, collection = 'posts'): (file: string) => string {
    const block = playbook(source).split(`export const ${collection} = `)[1] ?? '';
    const code = /^ {2}slug: (\(file\) => .+?), \/\//m.exec(block)?.[1];
    if (code === undefined) throw new Error(`no slug function in the ${source} playbook`);
    return new Function(`return ${code}`)() as (file: string) => string;
  }

  it('takes the slug of a Hugo page and of a leaf bundle', () => {
    const slug = slugOf('hugo');
    expect(slug('./posts/my-post.md')).toBe('my-post');
    expect(slug('./posts/my-post/index.md')).toBe('my-post');
    expect(slug('./posts/2024/my-post/index.md')).toBe('2024/my-post');
    expect(slug('./posts/release-1.2.md')).toBe('release-1-2');
    expect(slug('./posts/release-1.2/index.md')).toBe('release-1-2');
    expect(slug('./posts/v1.2/install.md')).toBe('v1.2/install');
    expect(slug('./posts/v1.2/release-1.2.3/index.md')).toBe('v1.2/release-1-2-3');
  });

  it('takes the language out of the slug of a Hugo translation, and leaves translations out of the default glob', () => {
    const slug = slugOf('hugo', 'postsPt');
    expect(slug('./posts/other.pt.md')).toBe('other');
    expect(slug('./posts/my-post/index.pt.md')).toBe('my-post');
    expect(slug('./posts/release-1.2.pt.md')).toBe('release-1-2');
    expect(slug('./posts/release-1.2/index.pt.md')).toBe('release-1-2');
    expect(slug('./posts/v1.2/install.pt.md')).toBe('v1.2/install');
    expect(playbook('hugo')).toContain("Add `'!./posts/**/*.pt.md'` to its list");
  });

  it('warns about what the old site and the build treat differently', () => {
    expect(todos(playbook('hugo')).find((line) => line.includes('`hugo list all`'))).toMatch(/`draft` true.*`publishDate` in the future.*`expiryDate` in the past/);
    for (const source of ['hugo', 'jekyll'] as const) expect(playbook(source)).toMatch(/leaves? (?:addresses|files) with an extension out of `sitemap\.xml`/);
  });

  it('drops the date from the name of a Jekyll post', () => {
    const slug = slugOf('jekyll');
    expect(slug('./posts/2024-01-31-hello.md')).toBe('hello');
    expect(slug('./posts/2024-01-31-top-10-of-2023.md')).toBe('top-10-of-2023');
  });
});

describe('places that list the sources', () => {
  it('shows them in the help, and the README carries the same option', async () => {
    const option = /^ {2}--from <name>[\s\S]*?(?=^ {2}-f, )/m.exec(HELP)?.[0] ?? '';
    expect(option).toContain(MIGRATION_SOURCES.join(' | '));
    const readme = await read('packages/create-tupik/README.md');
    expect(readme).toContain(option);
    for (const source of MIGRATION_SOURCES) {
      expect(readme, source).toContain(`--from ${source}`);
      expect(readme, source).toMatch(new RegExp(`^\\| \`${source}\` \\|`, 'm'));
    }
  });

  it('names them in the migration guide of the site, in both languages', async () => {
    const guide = await read('apps/docs/src/data/content/migration.ts');
    const codes = MIGRATION_SOURCES.map((source) => `<code>${source}</code>`);
    const last = codes.pop() ?? '';
    expect(guide).toContain(`<code>--from</code> takes ${codes.join(', ')} or ${last}`);
    expect(guide).toContain(`<code>--from</code> aceita ${codes.join(', ')} ou ${last}`);
  });
});

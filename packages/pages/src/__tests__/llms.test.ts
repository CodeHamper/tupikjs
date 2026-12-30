import { access, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createApp } from '@tupik/core';
import type { StandardSchemaV1 } from '@tupik/core';
import { h } from 'preact';
import { afterEach, describe, expect, it } from 'vitest';
import { defineCollection, defineCollectionAsync, llmsFiles } from '../content.js';
import type { LlmsEntry } from '../content.js';
import { createPages, definePage } from '../index.js';
import { clearLlms, llmsEntries } from '../llms.js';
import { clearPrerender } from '../prerender-registry.js';
import { buildSite, failedOut } from './build-fixture.js';
import type { BuiltSite, FixtureApp } from './build-fixture.js';

type Props = Record<string, unknown>;

/** Object schema exposing JSON Schema, so the collection can cut each entry to it. */
function schemaOf(properties: Record<string, unknown>): StandardSchemaV1<unknown, Props> {
  return {
    '~standard': {
      version: 1,
      vendor: 'llms-test',
      validate: (value) => ({ value: value as Props }),
      jsonSchema: { output: () => ({ type: 'object', properties }) },
    },
  } as StandardSchemaV1<unknown, Props>;
}

const schema = schemaOf({ title: { type: 'string' }, description: { type: 'string' } });

const files = {
  './content/docs/guide/intro.md': '---\ntitle: Intro\ndescription: Where to start\n---\n\n# Intro\n\nHello.\n',
  './content/docs/api.md': '---\ntitle: 7\n---\nThe API.\n',
};

afterEach(() => {
  clearLlms();
  clearPrerender();
});

describe('defineCollection({ llms })', () => {
  it('records nothing by default', () => {
    defineCollection({ schema, files });
    defineCollection({ schema, files: { './a.md': 'text' }, llms: false });
    expect(llmsEntries()).toEqual([]);
  });

  it('records slug, title, description and body of each entry in a list shared through globalThis', () => {
    defineCollection({ schema, files, slug: 'path', llms: true });
    const shared = (globalThis as unknown as Record<symbol, unknown>)[Symbol.for('tupik.pages.llms')];
    expect(shared).toBe(llmsEntries());
    expect(llmsEntries()).toEqual([
      { slug: 'content/docs/guide/intro', title: 'Intro', description: 'Where to start', body: '\n# Intro\n\nHello.\n' },
      // A title that is not a string is not a title.
      { slug: 'content/docs/api', body: 'The API.\n' },
    ]);
  });

  it('takes title and description from the data the schema let through', () => {
    defineCollection({ schema: schemaOf({ title: { type: 'string' } }), files: { './a.md': '---\ntitle: A\ndescription: cut\n---\nbody' }, llms: true });
    expect(llmsEntries()).toEqual([{ slug: 'a', title: 'A', body: 'body' }]);
  });

  it('names the collection after the last segment of `base`, or after `llms.base`', () => {
    defineCollection({ schema, files, slug: 'path', base: './content/docs', llms: true });
    expect(llmsEntries().map(({ base, slug }) => [base, slug])).toEqual([
      ['docs', 'guide/intro'],
      ['docs', 'api'],
    ]);
    clearLlms();
    defineCollection({ schema, files: { './posts/hello.md': 'hi' }, llms: { base: '/blog/' } });
    expect(llmsEntries()).toEqual([{ base: 'blog', slug: 'hello', body: 'hi' }]);
  });

  it('trims 100k slashes around `llms.base`, and refuses one made only of slashes', () => {
    const many = '/'.repeat(100_000);
    defineCollection({ schema, files: { './posts/hello.md': 'hi' }, llms: { base: `${many}docs/v2${many}` } });
    expect(llmsEntries()).toEqual([{ base: 'docs/v2', slug: 'hello', body: 'hi' }]);
    for (const base of ['/', many]) {
      expect(() => defineCollection({ schema, files: {}, llms: { base } })).toThrow('content: `llms.base`');
    }
  });

  it('refuses an `llms.base` that is not a plain path', () => {
    for (const base of ['../up', 'a//b', './a', 'a\\b', '']) {
      expect(() => defineCollection({ schema, files: {}, llms: { base } })).toThrow('content: `llms.base`');
    }
  });

  it('leaves drafts out and keeps one record per entry when the collection is declared again', () => {
    const source = { './a.md': 'one', './b.md': '---\ndraft: true\n---\nhidden' };
    defineCollection({ schema, files: source, llms: true });
    defineCollection({ schema, files: { './a.md': 'two' }, llms: true });
    expect(llmsEntries()).toEqual([{ slug: 'a', body: 'two' }]);
  });

  it('records the entries of an asynchronous collection too', async () => {
    await defineCollectionAsync({ schema, files: { './a.md': '---\ntitle: A\n---\nbody' }, render: async (body) => body, llms: true });
    expect(llmsEntries()).toEqual([{ slug: 'a', title: 'A', body: 'body' }]);
  });
});

const entries: readonly LlmsEntry[] = [
  { base: 'docs', slug: 'guide/intro', title: 'Intro', description: 'Where to\n  start', body: '\n# Intro\n\nHello.\n\n' },
  { slug: 'about', body: 'About us.' },
  { base: 'docs', slug: 'api', title: 'API', body: 'The API.\n' },
];

const fileNamed = (name: string, from: readonly LlmsEntry[] = entries): string => {
  const found = llmsFiles(from).find((file) => file.file === name);
  if (found === undefined || typeof found.body !== 'string') throw new Error(`no text file ${name}`);
  return found.body;
};

describe('llmsFiles', () => {
  it('writes nothing for an empty list', () => {
    expect(llmsFiles([])).toEqual([]);
  });

  it('writes llms.txt, llms-full.txt and one Markdown file per entry', () => {
    expect(llmsFiles(entries).map(({ path, file, contentType }) => [path, file, contentType])).toEqual([
      ['/llms.txt', 'llms.txt', 'text/plain; charset=utf-8'],
      ['/llms-full.txt', 'llms-full.txt', 'text/plain; charset=utf-8'],
      ['/llms/about.md', 'llms/about.md', 'text/markdown; charset=utf-8'],
      ['/llms/docs/api.md', 'llms/docs/api.md', 'text/markdown; charset=utf-8'],
      ['/llms/docs/guide/intro.md', 'llms/docs/guide/intro.md', 'text/markdown; charset=utf-8'],
    ]);
  });

  it('lists one entry per line in llms.txt, sorted by link, with the slug where there is no title', () => {
    expect(fileNamed('llms.txt')).toBe('- about /about\n- API /docs/api\n- Intro /docs/guide/intro — Where to start\n');
  });

  it('writes every body in llms-full.txt, each under its title, link and description, with --- between entries', () => {
    expect(fileNamed('llms-full.txt')).toBe(
      ['about', '/about', '', 'About us.', '---', 'API', '/docs/api', '', 'The API.', '---', 'Intro', '/docs/guide/intro', 'Where to start', '', '# Intro', '', 'Hello.', ''].join('\n'),
    );
  });

  it('writes the Markdown file of an entry with its title, link, description and body', () => {
    expect(fileNamed('llms/docs/guide/intro.md')).toBe('# Intro\n\n> /docs/guide/intro\n\nWhere to start\n\n# Intro\n\nHello.\n');
    expect(fileNamed('llms/about.md')).toBe('# about\n\n> /about\n\nAbout us.\n');
  });

  it('encodes the link and keeps the slug as the file name', () => {
    const odd: readonly LlmsEntry[] = [{ slug: 'notas/olá mundo', body: 'x' }];
    expect(fileNamed('llms.txt', odd)).toBe('- notas/olá mundo /notas/ol%C3%A1%20mundo\n');
    expect(fileNamed('llms/notas/olá mundo.md', odd)).toContain('> /notas/ol%C3%A1%20mundo');
  });

  it('refuses a slug that would leave the llms folder, naming it', () => {
    for (const slug of ['../secret', 'a/../../b', '/etc/passwd', 'a\\..\\b', 'a//b', './a', 'C:/x/..']) {
      expect(() => llmsFiles([{ slug, body: '' }])).toThrow(`tupik-pages: llms: the slug ${JSON.stringify(slug)} `);
    }
    expect(() => llmsFiles([{ base: '../out', slug: 'a', body: '' }])).toThrow('tupik-pages: llms: the base "../out" ');
  });

  it('refuses two entries with the same link', () => {
    expect(() => llmsFiles([{ base: 'docs', slug: 'a', body: '1' }, { slug: 'docs/a', body: '2' }])).toThrow('tupik-pages: llms: two entries have the link /docs/a');
  });

  it('trims leading blank lines and trailing whitespace of a body', () => {
    const bodyOf = (body: string): string => fileNamed('llms/a.md', [{ slug: 'a', body }]);
    const wrap = (body: string): string => `# a\n\n> /a\n\n${body}\n`;
    expect(bodyOf('')).toBe(wrap(''));
    expect(bodyOf(' \t\r\n\n# A\n\nBody.\n \t\n')).toBe(wrap('# A\n\nBody.'));
    expect(bodyOf(' \t\n\r\n')).toBe(wrap(''));
    expect(bodyOf('\r\n\u2028Body\u2029\r')).toBe(wrap('\u2028Body'));
    // Only spaces and tabs may pad a leading blank line, and leading spaces before content stay.
    expect(bodyOf(' \f\nBody')).toBe(wrap(' \f\nBody'));
    expect(bodyOf('\n  Body  ')).toBe(wrap('  Body'));
    // Interior blank lines and whitespace stay as written.
    expect(bodyOf('A\n\n \t\nB\n')).toBe(wrap('A\n\n \t\nB'));
  });

  it('trims a body with thousands of whitespace-only lines in linear time', () => {
    const internal = 'x' + ' \t\n'.repeat(5_000) + 'y';
    const started = performance.now();
    expect(fileNamed('llms/a.md', [{ slug: 'a', body: internal }])).toBe(`# a\n\n> /a\n\n${internal}\n`);
    expect(performance.now() - started).toBeLessThan(100);
    const edges = ' \t\r\n'.repeat(5_000) + 'Body' + ' \t\r\n'.repeat(5_000);
    const expected = `# a\n\n> /a\n\nBody\n`;
    expect(fileNamed('llms/a.md', [{ slug: 'a', body: edges }])).toBe(expected);
  });
});

const exists = (path: string): Promise<boolean> =>
  access(path).then(
    () => true,
    () => false,
  );

function app(llms: boolean, body = 'home'): () => FixtureApp {
  return () => {
    defineCollection({ schema, files, slug: 'path', base: './content/docs', llms });
    const home = definePage({ access: 'public', prerender: true, component: () => h('main', { dangerouslySetInnerHTML: { __html: body } }) });
    const module = createPages({ pages: { '/pages/index.tsx': home } });
    return createApp({ authenticate: () => null }).register(module).notFound(module.notFound);
  };
}

describe('tupikPages({ llms })', () => {
  let built: BuiltSite | undefined;
  afterEach(async () => {
    await built?.remove();
    built = undefined;
  });

  it('writes the llms files of the collections that asked for them into the client folder', async () => {
    built = await buildSite({ llms: true }, { app: app(true) });
    const client = join(built.out, 'client');
    expect(await readFile(join(client, 'llms.txt'), 'utf8')).toBe('- api /docs/api\n- Intro /docs/guide/intro — Where to start\n');
    expect(await readFile(join(client, 'llms-full.txt'), 'utf8')).toContain('Intro\n/docs/guide/intro\nWhere to start\n\n# Intro');
    expect(await readFile(join(client, 'llms', 'docs', 'guide', 'intro.md'), 'utf8')).toBe('# Intro\n\n> /docs/guide/intro\n\nWhere to start\n\n# Intro\n\nHello.\n');
    expect(built.logs).toContain('tupik-pages: wrote 4 llms files');
  });

  it('writes none unless both the plugin and a collection turn it on', async () => {
    built = await buildSite({}, { app: app(true) });
    expect(await exists(join(built.out, 'client', 'llms.txt'))).toBe(false);
    await built.remove();
    built = await buildSite({ llms: true }, { app: app(false) });
    expect(await exists(join(built.out, 'client', 'llms.txt'))).toBe(false);
    expect(await exists(join(built.out, 'client', 'llms'))).toBe(false);
  });

  it('forgets the entries of an earlier build', async () => {
    defineCollection({ schema, files: { './stale.md': 'stale' }, llms: true });
    built = await buildSite({ llms: true }, { app: app(true) });
    expect(await readFile(join(built.out, 'client', 'llms.txt'), 'utf8')).not.toContain('stale');
  });

  it('lets `checkLinks` see the llms files as link targets', async () => {
    built = await buildSite({ llms: true, checkLinks: true }, { app: app(true, '<a href="/llms/docs/api.md">md</a>') });
    expect(await exists(join(built.out, 'client', 'llms', 'docs', 'api.md'))).toBe(true);
    const failure: unknown = await buildSite({ llms: true, checkLinks: true }, { app: app(true, '<a href="/llms/docs/gone.md">md</a>') }).catch((error: unknown) => error);
    expect((failure as Error).message).toContain('/ -> /llms/docs/gone.md (no such page)');
    await failedOut(failure).remove();
  });
});

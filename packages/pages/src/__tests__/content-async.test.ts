import { h } from 'preact';
import { beforeEach, describe, expect, expectTypeOf, it } from 'vitest';
import { z } from 'zod';
import { createApp } from '@tupik/core';
import { defineCollection, defineCollectionAsync } from '../content.js';
import type { Collection } from '../content.js';
import { createPages, definePage, renderStatic } from '../index.js';
import { clearPrerender, collectPrerenderPaths } from '../prerender-registry.js';

const schema = z.object({ title: z.string(), date: z.string().optional() });
const files = {
  './posts/b.md': '---\ntitle: B\ndate: 2026-01-02\n---\n## Two\n\n**bold** [x](/y)',
  './posts/a.md': '---\ntitle: A\ndate: 2026-01-01\nextra: cut\n---\n# One\n\n```ts\nlet a = 1;\n```',
  './posts/draft.md': '---\ntitle: D\ndraft: true\n---\nhidden',
};
const tick = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => clearPrerender());

describe('defineCollectionAsync', () => {
  it('resolves to the same collection defineCollection builds, entry for entry', async () => {
    const options = { schema, files, markdown: { highlight: true } };
    const sync = defineCollection(options);
    const collection = await defineCollectionAsync(options);

    expect(collection.all()).toEqual(sync.all());
    expect(collection.get('a')).toEqual(sync.get('a'));
    expect(collection.get('draft')).toBeUndefined();
    expectTypeOf(collection).toEqualTypeOf<Collection<{ title: string; date?: string | undefined }>>();
  });

  it('awaits an asynchronous render, so every entry carries its final html and toc', async () => {
    const collection = await defineCollectionAsync({
      schema,
      files,
      render: async (body, { slug, data }) => {
        await tick();
        return { html: `<article data-slug="${slug}">${data.title}:${body.length}</article>`, toc: [{ depth: 2, id: slug, text: data.title }] };
      },
    });

    expect(collection.all().map((entry) => entry.html)).toEqual(['<article data-slug="b">B:24</article>', '<article data-slug="a">A:27</article>']);
    expect(collection.get('a')?.toc).toEqual([{ depth: 2, id: 'a', text: 'A' }]);
    expect(typeof collection.get('b')?.html).toBe('string');
  });

  it('takes a render that returns a plain string or a promise of one', async () => {
    const plain = await defineCollectionAsync({ schema, files, render: (body) => `<x>${body.length}</x>` });
    const promised = await defineCollectionAsync({ schema, files, render: (body) => Promise.resolve(`<x>${body.length}</x>`) });

    expect(plain.all()).toEqual(promised.all());
    expect(plain.get('a')?.toc).toEqual([]);
  });

  it('renders one entry at a time, in the order of the files', async () => {
    const order: string[] = [];
    let running = 0;
    let most = 0;
    await defineCollectionAsync({
      schema,
      files,
      render: async (_body, { slug }) => {
        most = Math.max(most, (running += 1));
        order.push(slug);
        await tick();
        running -= 1;
        return '';
      },
    });

    expect(order).toEqual(['b', 'a']);
    expect(most).toBe(1);
  });

  it('accepts a schema that validates asynchronously', async () => {
    const asyncSchema = {
      '~standard': {
        version: 1 as const,
        vendor: 'async-test',
        validate: async (value: unknown) => (await tick(), { value: value as { title: string } }),
        jsonSchema: { output: () => ({ type: 'object', properties: { title: { type: 'string' } } }) },
      },
    };
    const collection = await defineCollectionAsync({ schema: asyncSchema, files: { 'a.md': '---\ntitle: A\ndate: x\n---\nhi' } });

    expect(collection.get('a')?.data).toEqual({ title: 'A' });
  });

  it('rejects with the file name when the render fails, and with the same errors as the synchronous one', async () => {
    await expect(
      defineCollectionAsync({ schema, files: { './posts/a.md': '---\ntitle: A\n---\nx' }, render: () => Promise.reject(new Error('no grammar')) }),
    ).rejects.toThrow('./posts/a.md: render failed (no grammar)');
    await expect(defineCollectionAsync({ schema, files: { './posts/a.md': '---\ntitle: 7\n---\nx' } })).rejects.toThrow(/\.\/posts\/a\.md: frontmatter does not match the schema/);
    await expect(defineCollectionAsync({ schema, files: { './posts/a.md': 7 } })).rejects.toThrow(/must be the text of the file \(a string\), got number/);
    await expect(defineCollectionAsync({ schema, files: { './a/x.md': '---\ntitle: A\n---\n', './b/x.md': '---\ntitle: B\n---\n' } })).rejects.toThrow(/has the same slug "x"/);
  });

  it('refuses a render result that is not HTML, naming the file', async () => {
    const bad = (value: unknown): Promise<unknown> =>
      defineCollectionAsync({ schema, files: { './posts/a.md': '---\ntitle: A\n---\nx' }, render: () => value as string });

    await expect(bad(undefined)).rejects.toThrow('./posts/a.md: `render` must return a string or { html, toc }, got undefined');
    await expect(bad({ html: 7 })).rejects.toThrow('./posts/a.md: `render` must return a string or { html, toc }, got object');
  });

  it('serves and prerenders pages with the awaited html, by fetch and by renderStatic', async () => {
    const posts = await defineCollectionAsync({
      schema,
      files,
      render: async (body) => (await tick(), `<article>${body.includes('bold') ? 'second' : 'first'}</article>`),
    });
    const props = z.object({ html: z.string() });
    const page = definePage({
      access: 'public',
      props,
      prerender: () => posts.all().map((entry) => ({ slug: entry.slug })),
      load: (ctx) => ({ html: posts.get(ctx.params['slug'] ?? '')?.html ?? '' }),
      component: ({ html }) => h('main', { dangerouslySetInnerHTML: { __html: html } }),
    });
    const app = createApp().register(createPages({ pages: { '/pages/blog/[slug].tsx': { default: page } } }));

    const served = await app.fetch(new Request('http://localhost/blog/a', { headers: { accept: 'text/html' } }));
    expect(await served.text()).toContain('<main><article>first</article></main>');

    const paths = await collectPrerenderPaths();
    expect(paths).toEqual(['/blog/b', '/blog/a']);
    const built = await renderStatic((request) => app.fetch(request), paths);
    expect(built.map((file) => [file.file, String(file.body).includes('<article>second</article>')])).toEqual([
      ['blog/b/index.html', true],
      ['blog/a/index.html', false],
    ]);
    expect(String(built[1]?.body)).toContain('<article>first</article>');
  });
});

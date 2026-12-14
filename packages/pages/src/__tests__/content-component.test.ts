import { h } from 'preact';
import type { ComponentChildren } from 'preact';
import { renderToString } from 'preact-render-to-string';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { createApp } from '@tupik/core';
import { defineCollection, defineCollectionAsync } from '../content.js';
import { createPages, definePage, island } from '../index.js';

const schema = z.object({ title: z.string(), date: z.string().optional() });

/** What `@mdx-js/rollup` emits for a file: a default component that takes `components`, and the named exports. */
function mdxModule(frontmatter: unknown, text = 'Hello'): unknown {
  const MDXContent = (props: { components?: { h1?: string }; data?: { title?: string }; children?: ComponentChildren }) =>
    h(props.components?.h1 ?? 'h1', null, `${text} ${props.data?.title ?? ''}`.trim());
  return frontmatter === undefined ? { default: MDXContent } : { default: MDXContent, frontmatter };
}

describe('component modules in a collection', () => {
  it('takes { default: Component, frontmatter } next to Markdown text and exposes Content', () => {
    const posts = defineCollection({
      schema,
      files: {
        './posts/plain.md': '---\ntitle: Plain\ndate: 2026-01-01\n---\n# Hi',
        './posts/rich.mdx': mdxModule({ title: 'Rich', date: '2026-01-02', extra: 'cut' }),
      },
    });
    const rich = posts.get('rich');

    expect(posts.all().map((entry) => entry.slug)).toEqual(['rich', 'plain']);
    expect(rich?.data).toEqual({ title: 'Rich', date: '2026-01-02' });
    expect(rich?.html).toBe('');
    expect(rich?.body).toBe('');
    expect(rich?.toc).toEqual([]);
    expect(typeof rich?.Content).toBe('function');
    expect(posts.get('plain')).toEqual({ slug: 'plain', data: { title: 'Plain', date: '2026-01-01' }, body: '# Hi', html: '<h1 id="hi">Hi</h1>', toc: [{ depth: 1, id: 'hi', text: 'Hi' }] });
    expect(Object.hasOwn(posts.get('plain') ?? {}, 'Content')).toBe(false);
  });

  it('renders the component with the entry data and passes other props through', () => {
    const posts = defineCollection({ schema, files: { './posts/rich.mdx': mdxModule({ title: 'Rich' }) } });
    const Content = posts.get('rich')?.Content;
    if (Content === undefined) throw new Error('no Content');

    expect(renderToString(h(Content, {}))).toBe('<h1>Hello Rich</h1>');
    expect(renderToString(h(Content, { components: { h1: 'h2' } }))).toBe('<h2>Hello Rich</h2>');
  });

  it('validates and cuts the frontmatter export like YAML frontmatter', () => {
    const load = (frontmatter: unknown, options: object = {}): unknown => defineCollection({ schema, files: { './posts/a.mdx': mdxModule(frontmatter) }, ...options });

    expect(() => load({ title: 7 })).toThrow(/^\.\/posts\/a\.mdx: frontmatter does not match the schema \(title: /);
    expect(() => load(undefined)).toThrow(/^\.\/posts\/a\.mdx: frontmatter does not match the schema/);
    expect(() => load('title: A')).toThrow('content: "./posts/a.mdx": the `frontmatter` export must be an object, got string');
    expect(() => load(['a'])).toThrow('content: "./posts/a.mdx": the `frontmatter` export must be an object, got array');
    expect(() => load({ title: 'A', extra: 1 }, { unknownFields: 'error' })).toThrow(/frontmatter field "extra" is not declared in the schema/);
  });

  it('skips a draft, refuses a duplicate slug and hands the frontmatter to a slug function', () => {
    const files = { './a/x.mdx': mdxModule({ title: 'A', draft: true }), './b/y.mdx': mdxModule({ title: 'B', id: 'custom' }) };

    expect(defineCollection({ schema, files }).all().map((entry) => entry.slug)).toEqual(['y']);
    expect(defineCollection({ schema, files, slug: (_file, data) => String((data as { id?: string }).id ?? 'draft') }).get('custom')?.data).toEqual({ title: 'B' });
    expect(() => defineCollection({ schema, files: { './a/x.mdx': mdxModule({ title: 'A' }), './b/x.md': '---\ntitle: B\n---\n' } })).toThrow(/has the same slug "x"/);
  });

  it('never calls render for a component module, and still refuses other objects', () => {
    let calls = 0;
    const posts = defineCollection({ schema, files: { './a.mdx': mdxModule({ title: 'A' }), './b.md': '---\ntitle: B\n---\nx' }, render: () => ((calls += 1), '<p>custom</p>') });

    expect(calls).toBe(1);
    expect(posts.get('b')?.html).toBe('<p>custom</p>');
    expect(() => defineCollection({ schema, files: { './bad.mdx': { frontmatter: { title: 'A' } } } })).toThrow('content: "./bad.mdx" must be the text of the file (a string), got object');
    expect(() => defineCollection({ schema, files: { './bad.mdx': { default: 'text' } } })).toThrow(/must be the text of the file \(a string\), got object/);
  });

  it('works the same through defineCollectionAsync', async () => {
    const posts = await defineCollectionAsync({ schema, files: { './posts/rich.mdx': mdxModule({ title: 'Rich' }) }, render: async () => '<p>never</p>' });
    const Content = posts.get('rich')?.Content;

    expect(Content === undefined ? '' : renderToString(h(Content, {}))).toBe('<h1>Hello Rich</h1>');
  });

  it('renders inside a page, with an island used by the content', async () => {
    const Counter = island('Counter', ({ start }: { start: number }) => h('button', null, start));
    const Doc = () => h('section', null, h('p', null, 'From MDX'), h(Counter, { start: 3 }));
    const docs = defineCollection({ schema, files: { './docs/intro.mdx': { default: Doc, frontmatter: { title: 'Intro' } } } });
    const page = definePage({
      access: 'public',
      props: z.object({ slug: z.string(), title: z.string() }),
      load: (ctx) => ({ slug: ctx.params['slug'] ?? '', title: docs.get(ctx.params['slug'] ?? '')?.data.title ?? '' }),
      component: ({ slug, title }) => {
        const Content = docs.get(slug)?.Content;
        return h('main', null, h('h1', null, title), Content === undefined ? null : h(Content, {}));
      },
    });
    const app = createApp().register(createPages({ pages: { '/pages/docs/[slug].tsx': { default: page } }, assets: { scripts: ['/client.js'] } }));
    const html = await (await app.fetch(new Request('http://localhost/docs/intro', { headers: { accept: 'text/html' } }))).text();

    expect(html).toContain('<main><h1>Intro</h1><section><p>From MDX</p><tupik-island data-island="Counter"');
    expect(html).toContain('<script type="module" src="/client.js"></script>');
  });
});

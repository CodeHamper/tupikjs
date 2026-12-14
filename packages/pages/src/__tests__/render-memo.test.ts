import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { defineCollection, defineCollectionAsync } from '../content.js';
import { clearRenderMemo, disableRenderMemo, enableRenderMemo, renderMemoStats } from '../render-memo.js';
import { tupikPages } from '../vite.js';

const schema = z.object({ title: z.string() });
const FILES = {
  './posts/a.md': '---\ntitle: A\n---\n# One\n\ntext **a**',
  './posts/b.md': '---\ntitle: B\n---\n## Two\n\ntext *b*',
  './posts/c.md': '---\ntitle: C\n---\nthree',
};
const counts = (): { hits: number; misses: number } => {
  const { hits, misses } = renderMemoStats();
  return { hits, misses };
};

afterEach(() => disableRenderMemo());

describe('render memo', () => {
  it('is off unless something turns it on: every collection renders every file', () => {
    const render = vi.fn((body: string) => `<p>${body}</p>`);
    defineCollection({ schema, files: FILES, render, cacheKey: 'v1' });
    defineCollection({ schema, files: FILES, render, cacheKey: 'v1' });

    expect(render).toHaveBeenCalledTimes(6);
    expect(renderMemoStats()).toEqual({ enabled: false, size: 0, hits: 0, misses: 0 });
  });

  it('renders each file once while its content stays the same, and again only for the file that changed', () => {
    enableRenderMemo();
    const first = defineCollection({ schema, files: FILES });
    expect(counts()).toEqual({ hits: 0, misses: 3 });

    const second = defineCollection({ schema, files: FILES });
    expect(counts()).toEqual({ hits: 3, misses: 3 });
    expect(second.all()).toEqual(first.all());

    const edited = defineCollection({ schema, files: { ...FILES, './posts/b.md': '---\ntitle: B\n---\n## Two\n\nchanged' } });
    expect(counts()).toEqual({ hits: 5, misses: 4 });
    expect(edited.get('b')?.html).toBe('<h2 id="two">Two</h2>\n<p>changed</p>');
    expect(edited.get('a')).toEqual(first.get('a'));
    expect(renderMemoStats().size).toBe(3);
  });

  it('gives the same entries with the memo as without it', () => {
    const plain = defineCollection({ schema, files: FILES, markdown: { highlight: true, smartypants: true } });
    enableRenderMemo();
    defineCollection({ schema, files: FILES, markdown: { highlight: true, smartypants: true } });
    const memoized = defineCollection({ schema, files: FILES, markdown: { highlight: true, smartypants: true } });

    expect(counts()).toEqual({ hits: 3, misses: 3 });
    expect(memoized.all()).toEqual(plain.all());
  });

  it('misses when a Markdown option, the slug or the frontmatter a render reads changes', () => {
    enableRenderMemo();
    defineCollection({ schema, files: FILES });
    defineCollection({ schema, files: FILES, markdown: { headingIds: false } });
    expect(counts()).toEqual({ hits: 0, misses: 6 });

    defineCollection({ schema, files: FILES, slug: (file) => `x-${file.length}-${file.slice(-4, -3)}` });
    expect(counts()).toEqual({ hits: 0, misses: 9 });

    const render = vi.fn((_body: string, context: { data: { title: string } }) => `<h1>${context.data.title}</h1>`);
    defineCollection({ schema, files: { 'a.md': '---\ntitle: A\n---\nx' }, render, cacheKey: 'k' });
    const renamed = defineCollection({ schema, files: { 'a.md': '---\ntitle: A2\n---\nx' }, render, cacheKey: 'k' });
    expect(render).toHaveBeenCalledTimes(2);
    expect(renamed.get('a')?.html).toBe('<h1>A2</h1>');
  });

  it('never memoizes a custom render or a callback option without a cacheKey', () => {
    enableRenderMemo();
    const render = vi.fn((body: string) => `<p>${body}</p>`);
    const transformInline = vi.fn((source: string) => source);
    for (let run = 0; run < 2; run += 1) {
      defineCollection({ schema, files: FILES, render });
      defineCollection({ schema, files: FILES, markdown: { transformInline } });
      defineCollection({ schema, files: FILES, markdown: { linkAttributes: () => undefined } });
      defineCollection({ schema, files: FILES, markdown: { image: () => undefined } });
    }

    expect(render).toHaveBeenCalledTimes(6);
    expect(transformInline.mock.calls.length).toBeGreaterThan(6);
    expect(renderMemoStats()).toEqual({ enabled: true, size: 0, hits: 0, misses: 0 });
  });

  it('memoizes them under a cacheKey, and misses when the key changes', () => {
    enableRenderMemo();
    const render = vi.fn((body: string) => `<p>${body}</p>`);
    defineCollection({ schema, files: FILES, render, cacheKey: 'glossary-1' });
    defineCollection({ schema, files: FILES, render, cacheKey: 'glossary-1' });
    expect(render).toHaveBeenCalledTimes(3);

    defineCollection({ schema, files: FILES, render, cacheKey: 'glossary-2' });
    expect(render).toHaveBeenCalledTimes(6);
    expect(counts()).toEqual({ hits: 3, misses: 6 });
  });

  it('memoizes an asynchronous render the same way', async () => {
    enableRenderMemo();
    const render = vi.fn(async (body: string) => ({ html: `<p>${body}</p>`, toc: [] }));
    const first = await defineCollectionAsync({ schema, files: FILES, render, cacheKey: 'v1' });
    const second = await defineCollectionAsync({ schema, files: { ...FILES, './posts/c.md': '---\ntitle: C\n---\nnew' }, render, cacheKey: 'v1' });

    expect(render).toHaveBeenCalledTimes(4);
    expect(second.get('a')).toEqual(first.get('a'));
    expect(second.get('c')?.html).toBe('<p>new</p>');
  });

  it('forgets everything when cleared, and keeps counting', () => {
    enableRenderMemo();
    defineCollection({ schema, files: FILES });
    clearRenderMemo();
    defineCollection({ schema, files: FILES });

    expect(renderMemoStats()).toEqual({ enabled: true, size: 3, hits: 0, misses: 6 });
  });

  it('does not hand out a result that a caller changed', () => {
    enableRenderMemo();
    const first = defineCollection({ schema, files: FILES });
    (first.get('a')?.toc[0] as { text: string }).text = 'tampered';

    expect(defineCollection({ schema, files: FILES }).get('a')?.toc).toEqual([{ depth: 1, id: 'one', text: 'One' }]);
  });
});

describe('render memo in the Vite plugin', () => {
  const hot = (plugin: ReturnType<typeof tupikPages>[number] | undefined, environment: string, file: string): void => {
    const server = { environments: { client: { moduleGraph: { getModulesByFile: () => undefined }, hot: { send: () => undefined } } } };
    (plugin?.hotUpdate as (this: unknown, options: unknown) => void).call({ environment: { name: environment } }, { file, server });
  };
  const serve = (options: Parameters<typeof tupikPages>[0]): ReturnType<typeof tupikPages>[number] | undefined => {
    const [plugin] = tupikPages(options);
    (plugin?.configureServer as unknown as (server: unknown) => unknown)({ middlewares: { use: () => undefined } });
    return plugin;
  };

  it('turns the memo on for the dev server only, and not with renderMemo: false', () => {
    tupikPages({});
    expect(renderMemoStats().enabled).toBe(false);

    serve({ renderMemo: false });
    expect(renderMemoStats().enabled).toBe(false);

    serve({});
    expect(renderMemoStats().enabled).toBe(true);
  });

  it('keeps the memo when a Markdown file changes and clears it for any other file', () => {
    const plugin = serve({});
    defineCollection({ schema, files: FILES });
    hot(plugin, 'ssr', '/site/src/content/posts/a.md');
    hot(plugin, 'client', '/site/src/glossary.ts');
    defineCollection({ schema, files: FILES });
    expect(counts()).toEqual({ hits: 3, misses: 3 });

    hot(plugin, 'ssr', '/site/src/glossary.ts');
    expect(renderMemoStats().size).toBe(0);
    defineCollection({ schema, files: FILES });
    expect(counts()).toEqual({ hits: 3, misses: 6 });
  });

  it('starts empty each time the dev server is configured', () => {
    serve({});
    defineCollection({ schema, files: FILES });
    serve({});

    expect(renderMemoStats()).toEqual({ enabled: true, size: 0, hits: 0, misses: 0 });
  });
});

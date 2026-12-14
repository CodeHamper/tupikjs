import { h } from 'preact';
import { describe, expect, it, vi } from 'vitest';
import { island } from '../island.js';
import { defaultDocument, escapeHtml, mergePageHeads, renderPage, validatePageHead } from '../render.js';

const emptyAssets = { scripts: ['/client.js'], always: ['/always.js'], styles: ['/site.css'] };

describe('renderPage', () => {
  it('omits island scripts when the page has no island but keeps always-on assets and styles', () => {
    const Page = () => h('main', null, 'Plain page');
    const html = renderPage(Page, {}, { title: 'Plain', lang: 'en', assets: emptyAssets, document: defaultDocument });

    expect(html).toContain('<link rel="stylesheet" href="/site.css">');
    expect(html).toContain('<script type="module" src="/always.js"></script>');
    expect(html).not.toContain('/client.js');
    expect(html).toContain('<main>Plain page</main>');
  });

  it('includes island scripts when the page renders an island', () => {
    const Counter = island('Counter', () => h('button', null, 'Count'));
    const Page = () => h('main', null, h(Counter, {}));
    const html = renderPage(Page, {}, { title: 'Counter', lang: 'en', assets: emptyAssets, document: defaultDocument });

    expect(html).toContain('<script type="module" src="/client.js"></script>');
    expect(html).toContain('data-island="Counter"');
  });

  it('escapes the title and asset URLs in the document head', () => {
    const Counter = island('Counter', () => h('button', null, 'Count'));
    const Page = () => h('main', null, h(Counter, {}));
    const html = renderPage(Page, {}, {
      title: `A<&"'>`,
      lang: 'en',
      assets: { scripts: ['/client?x=1&y="<tag>'], styles: ['/site?x=1&y="<tag>'] },
      document: defaultDocument,
    });

    expect(html).toContain('<title>A&#60;&#38;&#34;&#39;&#62;</title>');
    expect(html).toContain('href="/site?x=1&#38;y=&#34;&#60;tag&#62;"');
    expect(html).toContain('src="/client?x=1&#38;y=&#34;&#60;tag&#62;"');
    expect(escapeHtml(`&<>"'`)).toBe('&#38;&#60;&#62;&#34;&#39;');
  });

  it('passes all document parts to a custom document function', () => {
    const Page = () => h('p', null, 'custom body');
    const document = vi.fn((parts) => `<custom lang="${parts.lang}" title="${parts.title}">${parts.body}${parts.head}</custom>`);
    const html = renderPage(Page, {}, {
      title: 'Custom',
      lang: 'pt-BR',
      assets: { always: ['/always.js'] },
      document,
    });

    expect(document).toHaveBeenCalledWith(
      expect.objectContaining({
        lang: 'pt-BR',
        title: 'Custom',
        body: '<p>custom body</p>',
        head: '<script type="module" src="/always.js"></script>',
      }),
    );
    expect(html).toContain('<custom lang="pt-BR" title="Custom">');
  });
});

describe('page head: meta media, body attributes and JSON-LD', () => {
  const Page = () => h('main', null, 'x');
  const render = (pageHead: Parameters<typeof renderPage>[2]['pageHead'], document = defaultDocument): string =>
    renderPage(Page, {}, { title: 'T', lang: 'en', assets: {}, document, ...(pageHead === undefined ? {} : { pageHead }) });

  it('writes `media` on a meta tag and keeps one tag per name and media', () => {
    const head = mergePageHeads(
      { meta: [{ name: 'theme-color', content: '#fff', media: '(prefers-color-scheme: light)' }, { name: 'theme-color', content: '#000', media: '(prefers-color-scheme: dark)' }] },
      { meta: [{ name: 'theme-color', content: '#111', media: '(prefers-color-scheme: dark)' }, { property: 'og:type', content: 'article' }] },
    );
    const html = render(head);

    expect(html).toContain('<meta name="theme-color" content="#fff" media="(prefers-color-scheme: light)">');
    expect(html).toContain('<meta name="theme-color" content="#111" media="(prefers-color-scheme: dark)">');
    expect(html).not.toContain('content="#000"');
    expect(html).toContain('<meta property="og:type" content="article">');
  });

  it('escapes `media` and rejects one that is not a string', () => {
    expect(render({ meta: [{ name: 'a', content: 'b', media: '"><x>' }] })).toContain('media="&#34;&#62;&#60;x&#62;"');
    expect(() => validatePageHead({ meta: [{ name: 'a', content: 'b', media: 1 }] }, 'page', 'page')).toThrow('page: meta `media` must be a string');
  });

  it('writes body attributes on <body>, escaped, and nothing when there are none', () => {
    expect(render({ bodyAttrs: { class: 'dark "x"', 'data-page': 'home' } })).toContain('<body class="dark &#34;x&#34;" data-page="home"><main>');
    expect(render(undefined)).toContain('<body><main>');
  });

  it('merges body attributes like <html> ones, the later head winning', () => {
    expect(mergePageHeads({ bodyAttrs: { class: 'a', 'data-a': '1' } }, { bodyAttrs: { class: 'b' } })).toEqual({ bodyAttrs: { class: 'b', 'data-a': '1' } });
  });

  it('validates body attributes as it validates <html> ones', () => {
    expect(() => validatePageHead({ bodyAttrs: { onload: 'x()' } }, 'page', 'page')).toThrow('page: <body> attribute "onload" is an event handler');
    expect(() => validatePageHead({ bodyAttrs: { 'data-Bad': 'x' } }, 'page', 'page')).toThrow('page: invalid <body> attribute name "data-Bad"');
    expect(() => validatePageHead({ bodyAttrs: { class: 1 } }, 'page', 'page')).toThrow('page: <body> attribute "class" must be a string');
    expect(() => validatePageHead({ bodyAttrs: 'dark' }, 'page', 'page')).toThrow('page: `bodyAttrs` must be an object');
    expect(() => validatePageHead({ htmlAttrs: { onload: 'x()' } }, 'page', 'page')).toThrow('page: <html> attribute "onload" is an event handler');
  });

  it('hands the escaped body attributes to a custom document', () => {
    const html = render({ bodyAttrs: { class: 'a' } }, (parts) => `<body${parts.bodyAttrs}>`);

    expect(html).toBe('<body class="a">');
    expect(render(undefined, (parts) => `[${parts.bodyAttrs}]`)).toBe('[]');
  });

  it('writes JSON-LD as a data block, one per object, in a page head too', () => {
    const jsonLd = { '@context': 'https://schema.org', '@type': 'Article', headline: 'A & B' };
    expect(() => validatePageHead({ jsonLd }, 'page', 'page')).not.toThrow();

    expect(render({ jsonLd })).toContain(`<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>`);
    expect(render({ jsonLd: [{ a: 1 }, { b: 2 }] })).toContain(
      '<script type="application/ld+json">{"a":1}</script><script type="application/ld+json">{"b":2}</script>',
    );
  });

  it('escapes every `<` in JSON-LD, so the data can never close the script or open a comment', () => {
    const html = render({ jsonLd: { name: '</script><script>alert(1)</script><!--' } });

    expect(html).toContain('<script type="application/ld+json">{"name":"\\u003c/script>\\u003cscript>alert(1)\\u003c/script>\\u003c!--"}</script>');
    expect(html.match(/<script/g)).toHaveLength(1);
    expect(JSON.parse('{"name":"\\u003c/script>"}')).toEqual({ name: '</script>' });
  });

  it('accumulates JSON-LD across heads, outermost first', () => {
    expect(mergePageHeads({ jsonLd: { a: 1 } }, undefined, { jsonLd: [{ b: 2 }, { c: 3 }] })).toEqual({ jsonLd: [{ a: 1 }, { b: 2 }, { c: 3 }] });
  });

  it('rejects JSON-LD that is not an object, or that JSON cannot carry', () => {
    const cycle: Record<string, unknown> = {};
    cycle['self'] = cycle;

    expect(() => validatePageHead({ jsonLd: '{"a":1}' }, 'page', 'page')).toThrow('page: `jsonLd` must be an object or an array of objects');
    expect(() => validatePageHead({ jsonLd: [{ a: 1 }, null] }, 'page', 'page')).toThrow('page: `jsonLd` must be an object or an array of objects');
    expect(() => validatePageHead({ jsonLd: [[1]] }, 'page', 'page')).toThrow('page: `jsonLd` must be an object or an array of objects');
    expect(() => validatePageHead({ jsonLd: cycle }, 'page', 'page')).toThrow('page: `jsonLd` could not be serialized as JSON');
    expect(() => validatePageHead({ jsonLd: { toJSON: () => undefined } }, 'page', 'page')).toThrow('page: `jsonLd` could not be serialized as JSON');
  });

  it('still refuses arbitrary inline script in a page head', () => {
    expect(() => validatePageHead({ scripts: [{ inline: 'x()' }] }, 'page', 'page')).toThrow(/inline `scripts` are only allowed in the global head/);
  });
});

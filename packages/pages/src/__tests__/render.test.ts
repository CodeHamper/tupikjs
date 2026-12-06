import { h } from 'preact';
import { describe, expect, it, vi } from 'vitest';
import { island } from '../island.js';
import { defaultDocument, escapeHtml, renderPage } from '../render.js';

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

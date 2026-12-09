import { h } from 'preact';
import { describe, expect, it } from 'vitest';
import { createApp } from '@tupik/core';
import { createPages, defineLayout, definePage } from '../index.js';
import type { PageHead } from '../index.js';

const html = (path: string) => new Request('http://localhost' + path, { headers: { accept: 'text/html' } });
const component = () => h('p', null, 'x');

describe('page and layout scripts', () => {
  it('renders a page script only on the page that declares it', async () => {
    const quiz = definePage({ access: 'public', component, head: { scripts: [{ src: '/quiz.js', type: 'module' }] } });
    const about = definePage({ access: 'public', component });
    const app = createApp().register(createPages({ pages: { '/pages/quiz.tsx': { default: quiz }, '/pages/about.tsx': { default: about } } }));

    const withScript = await (await app.fetch(html('/quiz'))).text();
    const without = await (await app.fetch(html('/about'))).text();

    expect(withScript).toContain('<script src="/quiz.js" type="module"></script>');
    expect(without).not.toContain('quiz.js');
  });

  it('puts global scripts first, then the layout and page scripts, on every page', async () => {
    const layout = defineLayout(({ children }) => h('main', null, children), { head: { scripts: [{ src: '/section.js' }] } });
    const page = definePage({ access: 'public', component, head: { scripts: [{ src: '/page.js', type: 'module' }] } });
    const app = createApp().register(
      createPages({
        pages: { '/pages/_layout.tsx': { default: layout }, '/pages/docs/page.tsx': { default: page } },
        head: { scripts: [{ src: '/global.js' }, { inline: 'window.g = 1;' }] },
      }),
    );

    const body = await (await app.fetch(html('/docs/page'))).text();

    expect(body.indexOf('/global.js')).toBeLessThan(body.indexOf('/section.js'));
    expect(body.indexOf('/section.js')).toBeLessThan(body.indexOf('/page.js'));
    expect(body).toContain('window.g = 1;');
  });

  it('rejects inline code in a page or layout head', () => {
    expect(() => definePage({ access: 'public', component, head: { scripts: [{ inline: 'x()' }] } })).toThrow(
      /inline `scripts` are only allowed in the global head/,
    );
    expect(() => defineLayout(({ children }) => h('main', null, children), { head: { scripts: [{ inline: 'x()' }] } })).toThrow(
      /only allowed in the global head/,
    );
  });

  it.each(['//evil.com/x.js', 'https://cdn.example.com/x.js', '/\\evil.com/x.js', 'javascript:alert(1)', 'quiz.js'])(
    'rejects the page script src %s',
    (src) => {
      expect(() => definePage({ access: 'public', component, head: { scripts: [{ src }] } })).toThrow(/must be a path on the site that starts with "\/"/);
    },
  );

  it('rejects an unsafe script src in a layout head too', () => {
    expect(() => defineLayout(({ children }) => h('main', null, children), { head: { scripts: [{ src: '//evil.com/x.js' }] } })).toThrow(
      /starts with "\/"/,
    );
  });
});

describe('script async and crossorigin', () => {
  const adsense = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-XXXXXXXXXXXXXXXX';

  it('renders async and crossorigin on an external global script', async () => {
    const about = definePage({ access: 'public', component });
    const app = createApp().register(
      createPages({
        pages: { '/pages/about.tsx': { default: about } },
        head: { scripts: [{ src: adsense, async: true, crossorigin: 'anonymous' }] },
      }),
    );

    const body = await (await app.fetch(html('/about'))).text();

    expect(body).toContain(`<script src="${adsense}" async crossorigin="anonymous"></script>`);
  });

  it('renders the attributes on a page script too, and omits them when not set', async () => {
    const page = definePage({
      access: 'public',
      component,
      head: { scripts: [{ src: '/widget.js', async: true, crossorigin: 'use-credentials' }, { src: '/plain.js' }] },
    });
    const app = createApp().register(createPages({ pages: { '/pages/widget.tsx': { default: page } } }));

    const body = await (await app.fetch(html('/widget'))).text();

    expect(body).toContain('<script src="/widget.js" async crossorigin="use-credentials"></script>');
    expect(body).toContain('<script src="/plain.js"></script>');
  });

  it.each([
    [{ src: '/a.js', async: 'yes' }, /script `async` must be a boolean/],
    [{ src: '/a.js', crossorigin: 'true' }, /script `crossorigin` must be "anonymous" or "use-credentials"/],
    [{ src: '/a.js', crossorigin: '' }, /script `crossorigin` must be/],
  ])('rejects the script %j in a page and in the global head', (script, message) => {
    expect(() => createPages({ pages: {}, head: { scripts: [script as never] } })).toThrow(message);
    expect(() => definePage({ access: 'public', component, head: { scripts: [script as never] } })).toThrow(message);
  });

  it('refuses async and crossorigin on inline code', () => {
    expect(() => createPages({ pages: {}, head: { scripts: [{ inline: 'x()', async: true } as never] } })).toThrow(
      /apply to script files \(`src`\), not to inline code/,
    );
  });
});

describe('PageHead type compatibility', () => {
  it('a global head typed as PageHead still takes inline scripts', () => {
    const head: PageHead = { scripts: [{ inline: 'x()' }, { src: '/app.js', type: 'module' }] };
    expect(() => createPages({ pages: {}, head })).not.toThrow();
  });
});

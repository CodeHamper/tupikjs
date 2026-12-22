import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PAGE_LOADING_SCRIPT } from '@site-lib/page-loading';
import { createSite } from '../src/site.js';
import layout from '../src/pages/_layout.js';
import notFoundPage from '../src/pages/_404.js';
import homePage from '../src/pages/index.js';
import metricsPage from '../src/pages/metrics.js';
import catalogPage from '../src/pages/ui/components/index.js';
import uiDocPage from '../src/pages/ui/docs/[slug].js';

const app = createSite(
  {
    '/pages/index.tsx': homePage,
    '/pages/metrics.tsx': metricsPage,
    '/pages/ui/components/index.tsx': catalogPage,
    '/pages/ui/docs/[slug].tsx': uiDocPage,
    '/pages/_404.tsx': notFoundPage,
    '/pages/_layout.tsx': layout,
  },
  {},
);

describe('page loading bar markup', () => {
  it('is on every page of both layouts, once, idle and named in both languages', async () => {
    for (const path of ['/', '/metrics/', '/ui/components/', '/ui/docs/loading/', '/does-not-exist/']) {
      const html = await (await app.fetch(new Request(`http://localhost${path}`, { headers: { accept: 'text/html' } }))).text();
      const bars = html.match(/<div[^>]*data-page-loading[^>]*>/g) ?? [];
      expect(bars.length, path).toBe(1);
      const bar = bars[0] ?? '';
      expect(bar, path).toContain('class="loading-bar"');
      expect(bar, path).toContain('role="progressbar"');
      expect(bar, path).toContain('data-aria-en="Loading page"');
      expect(bar, path).toContain('data-aria-pt="Carregando a página"');
      expect(bar, path).toMatch(/\shidden(=""|[\s/>])/);
      expect(bar, path).not.toContain('aria-valuenow');
      expect(html, path).toContain(PAGE_LOADING_SCRIPT);
      // Before the content, so it can show while the rest of the page is still arriving.
      expect(html.indexOf(PAGE_LOADING_SCRIPT), path).toBeLessThan(html.indexOf('id="content"'));
    }
  });
});

type Listener = (event: Record<string, unknown>) => void;

/** A stand-in for the few browser objects the script reads. */
function browser(readyState: 'loading' | 'complete' = 'complete', lang = 'en') {
  const listeners = new Map<string, Listener[]>();
  const on = (scope: string) => (type: string, listener: Listener) => {
    listeners.set(`${scope}:${type}`, [...(listeners.get(`${scope}:${type}`) ?? []), listener]);
  };
  const attrs = new Map([
    ['data-aria-en', 'Loading page'],
    ['data-aria-pt', 'Carregando a página'],
  ]);
  const bar = {
    hidden: true,
    getAttribute: (name: string) => attrs.get(name) ?? null,
    setAttribute: (name: string, value: string) => void attrs.set(name, value),
  };
  const document = {
    readyState,
    baseURI: 'https://tupik.org/ui/components/?lang=pt-BR',
    documentElement: { getAttribute: (name: string) => (name === 'data-lang' ? lang : null) },
    querySelector: () => bar,
    addEventListener: on('document'),
  };
  const window = { location: new URL(document.baseURI), addEventListener: on('window'), navigation: { addEventListener: on('navigation') } };
  new Function('window', 'document', PAGE_LOADING_SCRIPT)(window, document);
  const fire = (name: string, event: Record<string, unknown> = {}) => listeners.get(name)?.forEach((listener) => listener(event));
  const click = (href: string, { link = {}, ...event }: { link?: Record<string, string>; [key: string]: unknown } = {}) => {
    const all: Record<string, string> = { href, ...link };
    const anchor = { getAttribute: (name: string) => all[name] ?? null, hasAttribute: (name: string) => name in all };
    fire('window:click', { button: 0, defaultPrevented: false, target: { closest: () => anchor }, ...event });
  };
  return { bar, fire, click, name: () => attrs.get('aria-label') };
}

describe('page loading script', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('shows while the page is being parsed and hides when it is ready', () => {
    const page = browser('loading');
    expect(page.bar.hidden).toBe(false);
    page.fire('document:DOMContentLoaded');
    expect(page.bar.hidden).toBe(true);
    expect(browser('complete').bar.hidden).toBe(true);
  });

  it('shows on a link to another page of the site, named in the language of the page', () => {
    for (const [lang, name] of [['en', 'Loading page'], ['pt-BR', 'Carregando a página']] as const) {
      const page = browser('complete', lang);
      page.click('/ui/docs/buttons/#overview');
      expect(page.bar.hidden).toBe(false);
      expect(page.name()).toBe(name);
    }
    const reload = browser();
    reload.click('/ui/components/?lang=pt-BR');
    expect(reload.bar.hidden).toBe(false);
  });

  it('ignores what does not leave the page in this tab', () => {
    const cases: readonly (readonly [string, Parameters<ReturnType<typeof browser>['click']>[1]])[] = [
      ['#c-loading', {}],
      ['#', {}],
      ['?lang=pt-BR#forms', {}],
      ['https://github.com/', {}],
      ['mailto:hi@example.com', {}],
      ['http://[bad', {}],
      ['/docs/', { link: { target: '_blank' } }],
      ['/llms.txt', { link: { download: '' } }],
      ['/docs/', { ctrlKey: true }],
      ['/docs/', { metaKey: true }],
      ['/docs/', { shiftKey: true }],
      ['/docs/', { altKey: true }],
      ['/docs/', { button: 1 }],
      ['/docs/', { defaultPrevented: true }],
      ['/docs/', { target: { closest: () => null } }],
      ['/docs/', { target: null }],
    ];
    for (const [href, options] of cases) {
      const page = browser();
      page.click(href, options);
      expect(page.bar.hidden, `${href} ${JSON.stringify(options)}`).toBe(true);
    }
  });

  it('hides when the page is left or restored, when the navigation is aborted, and after 10s', () => {
    for (const event of ['window:pagehide', 'window:pageshow', 'navigation:navigateerror']) {
      const page = browser();
      page.click('/docs/');
      expect(page.bar.hidden).toBe(false);
      page.fire(event);
      expect(page.bar.hidden, event).toBe(true);
    }
    const page = browser();
    page.click('/docs/');
    vi.advanceTimersByTime(9_999);
    expect(page.bar.hidden).toBe(false);
    vi.advanceTimersByTime(1);
    expect(page.bar.hidden).toBe(true);
  });
});

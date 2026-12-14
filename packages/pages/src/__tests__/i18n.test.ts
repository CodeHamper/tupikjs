import { h } from 'preact';
import type { ComponentChildren } from 'preact';
import { beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { createApp } from '@tupik/core';
import { createPages, defineLayout, definePage, localePath } from '../index.js';
import type { I18nOptions } from '../index.js';
import { clearPrerender, collectBuildFiles, collectPrerenderPaths } from '../prerender-registry.js';

const i18n: I18nOptions = { locales: ['en', 'pt'], defaultLocale: 'en' };
const html = (path: string, init: RequestInit = {}) => new Request('http://localhost' + path, { ...init, headers: { accept: 'text/html' } });
const TEXT = { en: 'About us', pt: 'Sobre nós' } as const;

/** A page that says which locale it was rendered in, the way the site keeps its EN and PT texts side by side. */
const about = definePage({
  access: 'public',
  prerender: true,
  props: z.object({ text: z.string(), locale: z.string() }),
  load: (ctx) => ({ text: TEXT[ctx.params['locale'] as 'en' | 'pt'], locale: ctx.params['locale'] ?? 'none' }),
  component: ({ text, locale }) => h('h1', { 'data-locale': locale }, text),
});
const home = definePage({ access: 'public', prerender: true, component: (props) => h('p', null, `home:${props.locale ?? 'none'}`) });
const post = definePage({
  access: 'public',
  props: z.object({ slug: z.string(), locale: z.string() }),
  prerender: () => [{ slug: 'hello' }, { slug: 'ola', locale: 'pt' }],
  load: (ctx) => ({ slug: ctx.params['slug'] ?? '', locale: ctx.params['locale'] ?? '' }),
  component: ({ slug, locale }) => h('article', null, `${locale}:${slug}`),
});
const PAGES = { '/pages/index.tsx': { default: home }, '/pages/about.tsx': { default: about }, '/pages/blog/[slug].tsx': { default: post } };
const site = (options: Partial<Parameters<typeof createPages>[0]> = {}) => {
  const pages = createPages({ pages: PAGES, i18n, ...options });
  return createApp().register(pages).notFound(pages.notFound);
};
const text = async (app: ReturnType<typeof site>, path: string): Promise<string> => (await app.fetch(html(path))).text();

beforeEach(() => clearPrerender());

describe('createPages without i18n', () => {
  it('serves the same routes as before, with no locale anywhere', async () => {
    const pages = createPages({ pages: PAGES });
    const app = createApp().register(pages).notFound(pages.notFound);
    const body = await (await app.fetch(html('/'))).text();

    expect(body).toContain('<p>home:none</p>');
    expect(body).toContain('<html lang="en">');
    expect(body).not.toContain('hreflang');
    expect((await app.fetch(html('/pt/about'))).status).toBe(404);
    expect(await collectPrerenderPaths()).toEqual(['/', '/about', '/blog/hello', '/blog/ola']);
  });
});

describe('createPages({ i18n })', () => {
  it('serves the default locale without a prefix and the others under their code', async () => {
    const app = site();

    expect(await text(app, '/about')).toContain('<h1 data-locale="en">About us</h1>');
    expect(await text(app, '/pt/about')).toContain('<h1 data-locale="pt">Sobre nós</h1>');
    expect(await text(app, '/')).toContain('<p>home:en</p>');
    expect(await text(app, '/pt')).toContain('<p>home:pt</p>');
    expect((await app.fetch(html('/en/about'))).status).toBe(404);
    expect((await app.fetch(html('/fr/about'))).status).toBe(404);
  });

  it('prefixes every locale with prefixDefault and sends / to the default one', async () => {
    const app = site({ i18n: { ...i18n, prefixDefault: true } });

    expect(await text(app, '/en/about')).toContain('About us');
    expect(await text(app, '/pt/about')).toContain('Sobre nós');
    expect(await text(app, '/en')).toContain('home:en');
    expect((await app.fetch(html('/about'))).status).toBe(404);
    const root = await app.fetch(html('/'));
    expect(root.status).toBe(308);
    expect(root.headers.get('location')).toBe('/en');
    expect(collectBuildFiles([]).find((file) => file.file === '_redirects')?.body).toBe('/ /en 308\n');
  });

  it('writes the locale as the document language and keeps a page lang on top', async () => {
    const custom = definePage({ access: 'public', head: { htmlAttrs: { lang: 'pt-BR' } }, component: () => null });
    const app = site({ pages: { ...PAGES, '/pages/custom.tsx': { default: custom } } });

    expect(await text(app, '/about')).toContain('<html lang="en">');
    expect(await text(app, '/pt/about')).toContain('<html lang="pt">');
    expect(await text(app, '/pt/custom')).toContain('<html lang="pt-BR">');
  });

  it('gives the locale to loaders as a parameter, to layouts as page.locale and to dynamic routes with their own parameters', async () => {
    const layout = defineLayout(({ children, page }: { children?: ComponentChildren; page: { locale?: string; path: string } }) =>
      h('main', { 'data-locale': page.locale, 'data-path': page.path }, children),
    );
    const app = site({ pages: { ...PAGES, '/pages/_layout.tsx': { default: layout } } });

    expect(await text(app, '/pt/blog/ola')).toContain('<main data-locale="pt" data-path="/pt/blog/ola"><article>pt:ola</article></main>');
    expect(await text(app, '/blog/hello')).toContain('<main data-locale="en" data-path="/blog/hello"><article>en:hello</article></main>');
  });

  it('links every locale of a page without parameters, and x-default, in the head', async () => {
    const body = await text(site(), '/pt/about');

    expect(body).toContain(
      '<link rel="alternate" hreflang="en" href="/about"><link rel="alternate" hreflang="pt" href="/pt/about"><link rel="alternate" hreflang="x-default" href="/about">',
    );
    expect(await text(site(), '/pt')).toContain('<link rel="alternate" hreflang="pt" href="/pt">');
  });

  it('writes absolute alternates with an origin, from i18n or from the sitemap', async () => {
    expect(await text(site({ i18n: { ...i18n, origin: 'https://tupik.org' } }), '/about')).toContain('<link rel="alternate" hreflang="pt" href="https://tupik.org/pt/about">');
    expect(await text(site({ sitemap: { origin: 'https://example.com' } }), '/about')).toContain('<link rel="alternate" hreflang="pt" href="https://example.com/pt/about">');
  });

  it('adds no alternates to a page with parameters, and none when a head declares its own', async () => {
    const own = definePage({
      access: 'public',
      head: { alternates: [{ hreflang: 'es', href: '/es/own' }] },
      component: () => null,
    });
    const app = site({ pages: { ...PAGES, '/pages/own.tsx': { default: own } } });

    expect(await text(app, '/pt/blog/ola')).not.toContain('hreflang');
    expect((await text(app, '/own')).match(/hreflang="[^"]*"/g)).toEqual(['hreflang="es"']);
  });

  it('follows the trailing slash policy in routes and alternates', async () => {
    const app = site({ trailingSlash: 'always' });

    expect(await text(app, '/pt/about/')).toContain('<link rel="alternate" hreflang="pt" href="/pt/about/"><link rel="alternate" hreflang="x-default" href="/about/">');
    expect(await text(app, '/pt/')).toContain('home:pt');
    const redirect = await app.fetch(html('/pt/about'));
    expect(redirect.status).toBe(308);
    expect(redirect.headers.get('location')).toBe('/pt/about/');
  });

  it('prerenders every locale of a page, and a parameter set with a locale only there', async () => {
    site();

    expect(await collectPrerenderPaths()).toEqual(['/', '/about', '/blog/hello', '/pt', '/pt/about', '/pt/blog/hello', '/pt/blog/ola']);
  });

  it('renders _404 in the locale of the address', async () => {
    const lost = definePage({ access: 'public', component: (props) => h('h1', null, `lost:${props.locale ?? 'none'}`) });
    const app = site({ pages: { ...PAGES, '/pages/_404.tsx': { default: lost } } });

    const pt = await app.fetch(html('/pt/nothing'));
    expect(pt.status).toBe(404);
    expect(await pt.text()).toMatch(/<html lang="pt">.*lost:pt/s);
    expect(await text(app, '/nothing')).toMatch(/<html lang="en">.*lost:en/s);
  });

  it('posts a form to the page of its locale', async () => {
    const seen: string[] = [];
    const contact = definePage({
      access: 'public',
      action: { input: z.object({ name: z.string() }), handle: (ctx) => void seen.push(ctx.params['locale'] ?? '') },
      component: () => null,
    });
    const app = site({ pages: { '/pages/contact.tsx': { default: contact } } });
    const response = await app.fetch(
      new Request('http://localhost/pt/contact', {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded', origin: 'http://localhost' },
        body: 'name=Ana',
      }),
    );

    expect(response.status).toBe(303);
    expect(response.headers.get('location')).toBe('/pt/contact');
    expect(seen).toEqual(['pt']);
  });

  it('refuses options that do not describe a set of locales', () => {
    const bad = (value: unknown): (() => unknown) => () => createPages({ pages: {}, i18n: value as I18nOptions });

    expect(bad({ locales: [], defaultLocale: 'en' })).toThrow('pages: i18n `locales` must be a non-empty array of locale codes');
    expect(bad({ locales: ['en', 'p t'], defaultLocale: 'en' })).toThrow('pages: i18n locale "p t" is not a locale code such as "en" or "pt-BR"');
    expect(bad({ locales: ['en', 'EN'], defaultLocale: 'en' })).toThrow('pages: i18n locale "EN" is listed twice');
    expect(bad({ locales: ['en', 'pt'], defaultLocale: 'fr' })).toThrow('pages: i18n `defaultLocale` "fr" is not one of the locales (en, pt)');
    expect(bad({ locales: ['en'], defaultLocale: 'en', origin: 'tupik.org' })).toThrow(/sitemap origin|i18n `origin`/);
  });

  it('refuses a page that already has the locale in its path or a parameter with that name', () => {
    const page = { default: definePage({ access: 'public', component: () => null }) };

    expect(() => createPages({ pages: { '/pages/pt/about.tsx': page }, i18n })).toThrow(
      'pages: "/pages/pt/about.tsx" starts with the locale "pt"; with i18n every page is served under each locale, so keep the file outside a locale folder',
    );
    expect(() => createPages({ pages: { '/pages/[locale]/about.tsx': page }, i18n })).toThrow(
      'pages: "/pages/[locale]/about.tsx" has a parameter named "locale", which i18n sets itself',
    );
  });
});

describe('localePath', () => {
  it('prefixes a path with a locale, leaving the default one bare', () => {
    expect(localePath('/about', 'pt', i18n)).toBe('/pt/about');
    expect(localePath('/about', 'en', i18n)).toBe('/about');
    expect(localePath('/', 'pt', i18n)).toBe('/pt');
    expect(localePath('/', 'en', i18n)).toBe('/');
    expect(localePath('/docs/intro/', 'pt', i18n)).toBe('/pt/docs/intro/');
  });

  it('swaps the locale of a path that already has one, for a language switcher', () => {
    expect(localePath('/pt/about', 'en', i18n)).toBe('/about');
    expect(localePath('/pt', 'en', i18n)).toBe('/');
    expect(localePath('/pt/blog/ola', 'pt', i18n)).toBe('/pt/blog/ola');
    expect(localePath('/ptx/about', 'pt', i18n)).toBe('/pt/ptx/about');
  });

  it('prefixes the default locale too with prefixDefault', () => {
    const all = { ...i18n, prefixDefault: true };

    expect(localePath('/about', 'en', all)).toBe('/en/about');
    expect(localePath('/pt/about', 'en', all)).toBe('/en/about');
    expect(localePath('/', 'en', all)).toBe('/en');
  });

  it('keeps the query and the fragment, and refuses an unknown locale or a path that is not one', () => {
    expect(localePath('/about?x=1#top', 'pt', i18n)).toBe('/pt/about?x=1#top');
    expect(() => localePath('/about', 'fr', i18n)).toThrow('pages: localePath: "fr" is not one of the locales (en, pt)');
    expect(() => localePath('about', 'pt', i18n)).toThrow('pages: localePath: "about" must be a path that starts with "/"');
    expect(() => localePath('//evil.example', 'pt', i18n)).toThrow(/must be a path that starts with "\/"/);
  });
});

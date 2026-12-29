import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { PageAssets } from '@tupik/pages';
import { faqs } from '../src/data/home.js';
import { packageLandings, packagePath } from '../src/data/package-pages/index.js';
import { packageTitle } from '../src/data/package-pages/menu-text.js';
import { GLOBAL_HEAD } from '../src/lib/head.js';
import { versionOf } from '../src/data/packages.js';
import { NPM_ORG_URL, REPO_URL, SITE_DESCRIPTION, SITE_TITLE, VERSION } from '../src/data/site.js';
import { pageJsonLd } from '../src/lib/structured-data.js';
import { createSite } from '../src/site.js';
import layout from '../src/pages/_layout.js';
import docsLayout from '../src/pages/docs/_layout.js';
import notFoundPage from '../src/pages/_404.js';
import homePage from '../src/pages/index.js';
import frameworkPage from '../src/pages/framework/index.js';
import pagesPage from '../src/pages/pages/index.js';
import uiPage from '../src/pages/ui/index.js';
import packagesIndex from '../src/pages/packages/index.js';
import packagePage from '../src/pages/packages/[slug].js';
import docsIndex from '../src/pages/docs/index.js';
import docsPage from '../src/pages/docs/[slug].js';
import middlewarePage from '../src/pages/docs/middleware/[slug].js';
import uiDocPage from '../src/pages/ui/docs/[slug].js';
import benchmarksPage from '../src/pages/benchmarks.js';
import metricsPage from '../src/pages/metrics.js';
import examplesPage from '../src/pages/examples/index.js';

const PAGES = {
  '/pages/index.tsx': homePage,
  '/pages/framework/index.tsx': frameworkPage,
  '/pages/pages/index.tsx': pagesPage,
  '/pages/ui/index.tsx': uiPage,
  '/pages/packages/index.tsx': packagesIndex,
  '/pages/packages/[slug].tsx': packagePage,
  '/pages/docs/index.tsx': docsIndex,
  '/pages/docs/[slug].tsx': docsPage,
  '/pages/docs/middleware/[slug].tsx': middlewarePage,
  '/pages/ui/docs/[slug].tsx': uiDocPage,
  '/pages/docs/_layout.tsx': docsLayout,
  '/pages/benchmarks.tsx': benchmarksPage,
  '/pages/metrics.tsx': metricsPage,
  '/pages/examples/index.tsx': examplesPage,
  '/pages/_layout.tsx': layout,
  '/pages/_404.tsx': notFoundPage,
} as const;

const NO_ASSETS: PageAssets = {};
const app = createSite(PAGES, NO_ASSETS);

async function html(path: string): Promise<string> {
  const response = await app.fetch(new Request(`http://localhost${path}`, { headers: { accept: 'text/html' } }));
  expect(response.status, path).toBe(200);
  return response.text();
}

type Node = Record<string, unknown>;

/** Every JSON-LD block of the page, parsed. A block that is not valid JSON fails the test. */
function jsonLd(page: string): Node[] {
  return [...page.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((match) => JSON.parse(match[1] ?? '') as Node);
}

/** Flat list of nodes: `@graph` members and standalone blocks. */
const nodes = (blocks: readonly Node[]): Node[] => blocks.flatMap((block) => (Array.isArray(block['@graph']) ? (block['@graph'] as Node[]) : [block]));

const byType = (list: readonly Node[], type: string) => list.find((node) => node['@type'] === type);

const meta = (page: string, attribute: string, name: string) =>
  new RegExp(`<meta ${attribute}="${name}" content="([^"]*)"`).exec(page)?.[1];

const LANDINGS = ['/', '/framework/', '/pages/', '/ui/', '/packages/', '/docs/', '/examples/', '/benchmarks/', '/metrics/'] as const;

describe('titles and descriptions', () => {
  it('gives every main route a unique title that names Tupik and a description that fits a search result', async () => {
    const titles = new Set<string>();
    for (const path of LANDINGS) {
      const page = await html(path);
      const title = /<title>([^<]*)<\/title>/.exec(page)?.[1] ?? '';
      const description = meta(page, 'name', 'description') ?? '';
      expect(title, path).toMatch(/Tupik/);
      expect(title.length, `${path}: ${title}`).toBeLessThanOrEqual(65);
      expect(titles.has(title), title).toBe(false);
      titles.add(title);
      expect(description.length, `${path}: ${description}`).toBeGreaterThanOrEqual(70);
      expect(description.length, `${path}: ${description}`).toBeLessThanOrEqual(160);
      expect(page).toContain(`data-title-en="${title}"`);
      expect(page).toMatch(/data-title-pt="[^"]+"/);
      expect(page).toMatch(/data-description-pt="[^"]+"/);
    }
  });

  it('states the positioning on the home page in both languages', () => {
    expect(SITE_TITLE.en).toBe('Tupik: the TypeScript web framework that is secure by default');
    expect(SITE_TITLE.pt).toBe('Tupik: o framework web TypeScript seguro por padrão');
    for (const text of [SITE_DESCRIPTION.en, SITE_DESCRIPTION.pt]) {
      expect(text.length, text).toBeLessThanOrEqual(160);
      expect(text).toMatch(/TypeScript/);
      expect(text).toMatch(/open[- ]source/i);
    }
  });

  it('titles each package page with what the package does', async () => {
    for (const landing of packageLandings) {
      const title = packageTitle(landing.name);
      expect(title.en, landing.name).toMatch(new RegExp(`^${landing.name.replace('/', '\\/')}: .+ · Tupik$`));
      expect(title.pt).not.toBe(title.en);
    }
    const core = await html(packagePath('core'));
    expect(core).toContain(`<title>${packageTitle('@tupik/core').en}</title>`);
    expect(core).toContain(`data-title-pt="${packageTitle('@tupik/core').pt}"`);
  });
});

describe('open graph and twitter', () => {
  it('repeats the title, the description, the address and the share image on every main route', async () => {
    for (const path of LANDINGS) {
      const page = await html(path);
      const title = /<title>([^<]*)<\/title>/.exec(page)?.[1];
      const description = meta(page, 'name', 'description');
      const canonical = `https://tupik.org${path}`;
      expect(page, path).toContain(`<link rel="canonical" href="${canonical}">`);
      expect(page).toContain(`hreflang="en" href="${canonical}"`);
      expect(page).toContain(`hreflang="pt-BR" href="${canonical}?lang=pt-BR"`);
      expect(page).toContain(`hreflang="x-default" href="${canonical}"`);
      expect(meta(page, 'property', 'og:title')).toBe(title);
      expect(meta(page, 'property', 'og:description')).toBe(description);
      expect(meta(page, 'property', 'og:url')).toBe(canonical);
      expect(meta(page, 'property', 'og:site_name')).toBe('Tupik');
      expect(meta(page, 'property', 'og:locale')).toBe('en_US');
      expect(meta(page, 'property', 'og:locale:alternate')).toBe('pt_BR');
      expect(meta(page, 'name', 'twitter:card')).toBe('summary_large_image');
      expect(meta(page, 'name', 'twitter:title')).toBe(title);
      const image = meta(page, 'property', 'og:image') ?? '';
      expect(image).toMatch(/^https:\/\/tupik\.org\/og\/.+\.png$/);
      expect(meta(page, 'name', 'twitter:image')).toBe(image);
      expect(meta(page, 'name', 'robots')).toBe('index,follow,max-image-preview:large');
    }
  });

  it('marks guides as articles with their section and keeps the other pages as websites', async () => {
    const articles = [
      ['/docs/security/', 'Security'],
      ['/docs/middleware/cors/', 'Middleware'],
      ['/ui/docs/buttons/', 'Components'],
    ] as const;
    for (const [path, section] of articles) {
      const page = await html(path);
      expect(meta(page, 'property', 'og:type'), path).toBe('article');
      expect(meta(page, 'property', 'article:section'), path).toBe(section);
      expect(meta(page, 'property', 'og:title'), path).toBe(/<title>([^<]*)<\/title>/.exec(page)?.[1]);
      expect(meta(page, 'name', 'twitter:title'), path).toBe(/<title>([^<]*)<\/title>/.exec(page)?.[1]);
      expect(meta(page, 'name', 'robots'), path).toBe('index,follow,max-image-preview:large');
      expect(page.match(/<meta name="robots"/g), path).toHaveLength(1);
      expect(page, path).not.toContain('article:published_time');
      expect(page, path).not.toContain('article:modified_time');
    }

    for (const path of ['/', '/framework/', '/packages/core/', '/docs/', '/ui/', '/examples/', '/metrics/']) {
      const page = await html(path);
      expect(meta(page, 'property', 'og:type'), path).toBe('website');
      expect(page, path).not.toContain('article:section');
      expect(page.match(/<meta name="robots"/g), path).toHaveLength(1);
    }
  });

  it('keeps the 404 page out of search engines without article or image preview tags', async () => {
    const page = await (await app.fetch(new Request('http://localhost/nope', { headers: { accept: 'text/html' } }))).text();
    expect(meta(page, 'name', 'robots')).toBe('noindex,follow');
    expect(page).not.toContain('max-image-preview');
    expect(page).not.toContain('og:type');
    expect(page).not.toContain('article:section');
    expect(page.match(/<meta name="robots"/g)).toHaveLength(1);
  });

  it('keeps the social metadata in sync with the language picked on the client', async () => {
    const page = await html('/docs/security/');
    expect(page).toContain('data-title-en="Security model · Tupik docs"');
    expect(page).toContain('data-title-pt="Modelo de segurança · Documentação Tupik"');
    expect(page).toMatch(/data-description-en="[^"]+"/);
    expect(page).toMatch(/data-description-pt="[^"]+"/);
    expect(meta(page, 'property', 'og:title')).toBe('Security model · Tupik docs');
    expect(meta(page, 'name', 'twitter:title')).toBe('Security model · Tupik docs');

    const inline = langScript();
    for (const key of [
      'meta[property="og:title"]',
      'meta[name="twitter:title"]',
      'meta[property="og:description"]',
      'meta[name="twitter:description"]',
      'meta[property="og:image:alt"]',
      'meta[name="twitter:image:alt"]',
      'meta[property="og:locale"]',
      'meta[property="og:locale:alternate"]',
      'pt_BR',
      'en_US',
    ]) {
      expect(inline, key).toContain(key);
    }
    expect(page).toContain('meta[property="og:title"]');

    const dom = runLangScript();
    expect(dom.meta('meta[property="og:title"]')).toBe('English title');
    expect(dom.meta('meta[name="twitter:title"]')).toBe('English title');
    expect(dom.meta('meta[property="og:locale"]')).toBe('en_US');
    expect(dom.meta('meta[property="og:locale:alternate"]')).toBe('pt_BR');

    dom.window.tupikSetLang('pt-BR');
    expect(dom.title()).toBe('Título em português');
    expect(dom.meta('meta[name="description"]')).toBe('Descrição em português');
    expect(dom.meta('meta[property="og:title"]')).toBe('Título em português');
    expect(dom.meta('meta[name="twitter:title"]')).toBe('Título em português');
    expect(dom.meta('meta[property="og:description"]')).toBe('Descrição em português');
    expect(dom.meta('meta[name="twitter:description"]')).toBe('Descrição em português');
    expect(dom.meta('meta[property="og:image:alt"]')).toBe('Título em português');
    expect(dom.meta('meta[name="twitter:image:alt"]')).toBe('Título em português');
    expect(dom.meta('meta[property="og:locale"]')).toBe('pt_BR');
    expect(dom.meta('meta[property="og:locale:alternate"]')).toBe('en_US');
    expect(dom.meta('meta[property="og:url"]')).toBe('https://tupik.org/docs/security/');

    dom.window.tupikSetLang('en');
    expect(dom.title()).toBe('English title');
    expect(dom.meta('meta[property="og:title"]')).toBe('English title');
    expect(dom.meta('meta[name="twitter:title"]')).toBe('English title');
    expect(dom.meta('meta[property="og:description"]')).toBe('English description');
    expect(dom.meta('meta[name="twitter:image:alt"]')).toBe('English title');
    expect(dom.meta('meta[property="og:locale"]')).toBe('en_US');
    expect(dom.meta('meta[property="og:locale:alternate"]')).toBe('pt_BR');
  });
});

function langScript(): string {
  const [script] = GLOBAL_HEAD.scripts ?? [];
  return script !== undefined && 'inline' in script ? script.inline : '';
}

interface FakeMeta {
  readonly content: string;
  setAttribute(name: string, value: string): void;
  getAttribute(name: string): string | null;
}

function fakeMeta(content: string): FakeMeta {
  let current = content;
  return {
    get content() {
      return current;
    },
    setAttribute(name, value) {
      if (name === 'content') current = value;
    },
    getAttribute(name) {
      return name === 'content' ? current : null;
    },
  };
}

/** A small DOM stand-in for the language script: enough elements for the attributes it reads and rewrites. */
function runLangScript() {
  const rootAttrs: Record<string, string> = {
    'data-title-en': 'English title',
    'data-title-pt': 'Título em português',
    'data-description-en': 'English description',
    'data-description-pt': 'Descrição em português',
  };
  const metas = new Map<string, FakeMeta>();
  for (const [selector, content] of [
    ['meta[name="description"]', 'English description'],
    ['meta[property="og:title"]', 'English title'],
    ['meta[name="twitter:title"]', 'English title'],
    ['meta[property="og:description"]', 'English description'],
    ['meta[name="twitter:description"]', 'English description'],
    ['meta[property="og:image:alt"]', 'English title'],
    ['meta[name="twitter:image:alt"]', 'English title'],
    ['meta[property="og:locale"]', 'en_US'],
    ['meta[property="og:locale:alternate"]', 'pt_BR'],
    ['meta[property="og:url"]', 'https://tupik.org/docs/security/'],
  ] as const) {
    metas.set(selector, fakeMeta(content));
  }
  const storage = new Map<string, string>();
  const document = {
    title: '',
    readyState: 'complete',
    documentElement: {
      getAttribute(name: string) {
        return rootAttrs[name] ?? null;
      },
      setAttribute(name: string, value: string) {
        rootAttrs[name] = value;
      },
    },
    querySelector(selector: string) {
      return metas.get(selector) ?? null;
    },
    querySelectorAll(selector: string) {
      const node = metas.get(selector);
      return node ? [node] : [];
    },
    addEventListener() {},
  };
  const window = {
    location: { search: '', href: 'https://tupik.org/docs/security/' },
    localStorage: {
      getItem(key: string) {
        return storage.get(key) ?? null;
      },
      setItem(key: string, value: string) {
        storage.set(key, value);
      },
    },
    history: { replaceState() {} },
    tupikSetLang(_value: string): string {
      return 'en';
    },
  };
  const run = new Function('window', 'document', langScript()) as (target: typeof window, page: typeof document) => void;
  run(window, document);
  return {
    window,
    title: () => document.title,
    meta: (selector: string) => metas.get(selector)?.content,
  };
}

describe('structured data', () => {
  it('describes every page and its place in the site', async () => {
    for (const path of LANDINGS) {
      const page = await html(path);
      const list = nodes(jsonLd(page));
      const webPage = byType(list, 'WebPage');
      expect(webPage, path).toBeDefined();
      expect(webPage?.['url']).toBe(`https://tupik.org${path}`);
      expect(webPage?.['name']).toBe(/<title>([^<]*)<\/title>/.exec(page)?.[1]);
      expect(webPage?.['description']).toBe(meta(page, 'name', 'description'));
      expect(webPage?.['inLanguage']).toEqual(['en', 'pt-BR']);
      expect(webPage?.['isPartOf']).toEqual({ '@id': 'https://tupik.org/#website' });
    }
  });

  it('names the publisher, the site and the software on the home page', async () => {
    const list = nodes(jsonLd(await html('/')));
    expect(byType(list, 'Organization')).toMatchObject({
      '@id': 'https://tupik.org/#organization',
      name: 'Tupik',
      url: 'https://tupik.org/',
      sameAs: [REPO_URL, NPM_ORG_URL],
    });
    expect(byType(list, 'WebSite')).toMatchObject({ '@id': 'https://tupik.org/#website', url: 'https://tupik.org/' });
    const software = byType(list, 'SoftwareApplication');
    expect(software).toMatchObject({
      name: 'Tupik',
      applicationCategory: 'DeveloperApplication',
      softwareVersion: VERSION,
      programmingLanguage: 'TypeScript',
      codeRepository: REPO_URL,
      isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    });
    expect(String(software?.['license'])).toContain('/LICENSE');
    expect(software).not.toHaveProperty('aggregateRating');
    expect(software).not.toHaveProperty('review');
    expect(byType(list, 'BreadcrumbList')).toBeUndefined();
  });

  it('marks up the same questions and answers the home page shows', async () => {
    const page = await html('/');
    const faq = byType(nodes(jsonLd(page)), 'FAQPage');
    const entities = faq?.['mainEntity'] as { name: string; acceptedAnswer: { text: string } }[];
    expect(entities.map((entity) => entity.name)).toEqual(faqs.map((item) => item.question.en));
    for (const [index, entity] of entities.entries()) {
      expect(entity.acceptedAnswer.text).toBe(faqs[index]?.answer.en);
      expect(page).toContain(entity.name);
    }
  });

  it('describes each product and package as free open-source software at its published version', async () => {
    const cases = [
      ['/framework/', 'Tupik framework', VERSION],
      ['/pages/', 'Tupik Pages', versionOf('@tupik/pages')],
      ['/ui/', 'Tupik UI', versionOf('@tupik/ui')],
      [packagePath('client'), '@tupik/client', versionOf('@tupik/client')],
    ] as const;
    for (const [path, name, version] of cases) {
      const software = byType(nodes(jsonLd(await html(path))), 'SoftwareApplication');
      expect(software, path).toMatchObject({ name, softwareVersion: version, url: `https://tupik.org${path}` });
      expect(software).not.toHaveProperty('aggregateRating');
    }
  });

  it('writes a breadcrumb trail through the sections that exist as pages', async () => {
    const trail = (list: readonly Node[]) =>
      (byType(list, 'BreadcrumbList')?.['itemListElement'] as { position: number; name: string; item: string }[]).map((step) => step.item);

    expect(trail(nodes(jsonLd(await html(packagePath('core')))))).toEqual([
      'https://tupik.org/',
      'https://tupik.org/packages/',
      'https://tupik.org/packages/core/',
    ]);

    const guide = nodes(jsonLd(await html('/docs/security/')));
    expect(byType(guide, 'TechArticle')).toMatchObject({ headline: 'Security model · Tupik docs', url: 'https://tupik.org/docs/security/' });
    expect(trail(guide)).toEqual(['https://tupik.org/', 'https://tupik.org/docs/', 'https://tupik.org/docs/security/']);

    const recipe = pageJsonLd({ path: '/docs/recipes/webhooks/', title: 'Webhooks', description: 'x', image: 'https://tupik.org/og/x.png' });
    expect(trail(nodes([recipe as Node]))).toEqual(['https://tupik.org/', 'https://tupik.org/docs/', 'https://tupik.org/docs/recipes/webhooks/']);

    const middleware = pageJsonLd({ path: '/docs/middleware/cors/', title: 'CORS', description: 'x', image: 'https://tupik.org/og/x.png' });
    expect(trail(nodes([middleware as Node]))).toEqual([
      'https://tupik.org/',
      'https://tupik.org/docs/',
      'https://tupik.org/docs/middleware/',
      'https://tupik.org/docs/middleware/cors/',
    ]);

    const native = pageJsonLd({ path: '/docs/ui-native/forms/', title: 'Forms', description: 'x', image: 'https://tupik.org/og/x.png' });
    expect(trail(nodes([native as Node]))).toEqual([
      'https://tupik.org/',
      'https://tupik.org/docs/',
      'https://tupik.org/docs/ui-native/',
      'https://tupik.org/docs/ui-native/forms/',
    ]);
  });

  it('escapes the data so no value can close the script tag', async () => {
    const page = await html('/');
    for (const match of page.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
      expect(match[1]).not.toContain('<');
    }
  });
});

const DIST = resolve(import.meta.dirname, '../dist/client');
const read = (file: string) => readFileSync(resolve(DIST, file), 'utf8');

// global-setup builds the site before the suite when dist/client/sitemap.xml is missing.
describe('crawl files in the build', () => {
  it('serves a robots.txt that allows the site and points to the sitemap', () => {
    const source = readFileSync(resolve(import.meta.dirname, '../public/robots.txt'), 'utf8');
    expect(source).toMatch(/^User-agent: \*$/m);
    expect(source).toMatch(/^Allow: \/$/m);
    expect(source).not.toMatch(/^Disallow: \/$/m);
    expect(source).toMatch(/^Sitemap: https:\/\/tupik\.org\/sitemap\.xml$/m);
    if (existsSync(resolve(DIST, 'robots.txt'))) expect(read('robots.txt')).toBe(source);
  });

  it('lists the product, resource and package pages in the sitemap', () => {
    const xml = read('sitemap.xml');
    for (const path of [...LANDINGS, '/docs/quickstart/', '/docs/migration/', ...packageLandings.map((landing) => packagePath(landing.slug))]) {
      expect(xml, path).toContain(`<loc>https://tupik.org${path}</loc>`);
    }
  });

  it('leaves the noindex example frames and the 404 page out of the sitemap', () => {
    const xml = read('sitemap.xml');
    expect(xml).not.toContain('/ui/examples/');
    expect(xml).not.toContain('/404');
  });
});

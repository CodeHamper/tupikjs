import { describe, expect, it } from 'vitest';
import type { PageAssets } from '@tupik/pages';
import { docs } from '@site-data/docs';
import { middlewareGuides } from '@site-data/middleware-guides';
import { createSite } from '../src/site.js';
import docsLayout from '../src/pages/docs/_layout.js';
import docsPage from '../src/pages/docs/[slug].js';
import middlewareIndexPage from '../src/pages/docs/middleware/index.js';
import middlewarePage from '../src/pages/docs/middleware/[slug].js';
import layout from '../src/pages/_layout.js';
import notFoundPage from '../src/pages/_404.js';
import { paths } from '../src/static/middleware.js';
import { handWritten } from '../src/components/middleware/pages/index.js';
import { stripTags } from './strip-tags.js';

// The page modules are imported directly (no Vite); keys match `import.meta.glob('./pages/**/*.tsx')`.
const PAGES = {
  '/pages/docs/middleware/index.tsx': middlewareIndexPage,
  '/pages/docs/middleware/[slug].tsx': middlewarePage,
  '/pages/docs/[slug].tsx': docsPage,
  '/pages/docs/_layout.tsx': docsLayout,
  '/pages/_layout.tsx': layout,
  '/pages/_404.tsx': notFoundPage,
} as const;

const NO_ASSETS: PageAssets = {};

function makeApp() {
  return createSite(PAGES, NO_ASSETS);
}

async function get(path: string) {
  return makeApp().fetch(new Request(`http://localhost${path}`, { headers: { accept: 'text/html' } }));
}

function findDoc(slug: string) {
  const doc = docs.find((entry) => entry.slug === slug);
  if (!doc) throw new Error(`Missing docs entry for ${slug}`);
  return doc;
}

function plain(value: string): string {
  return stripTags(value);
}

describe('middleware overview', () => {
  it('renders /docs/middleware/ in both languages', async () => {
    const doc = findDoc('middleware');
    const res = await get('/docs/middleware/');
    expect(res.status).toBe(200);
    const html = await res.text();

    expect(html).toContain(`<title>${doc.title.en} · Tupik docs</title>`);
    expect(html).toContain('@tupik/middleware is the official middleware package');
    expect(html).toContain('@tupik/middleware é o pacote oficial');
    expect(html).toContain('How middleware attaches');
    expect(html).toContain('Como o middleware é registrado');
    expect(html).toContain('data-middleware="cors"');
    expect(html).toContain('href="/docs/middleware/cors/"');
    expect(html).toContain('Known limitations');
    expect(html).toContain('rel="canonical" href="https://tupik.org/docs/middleware/"');
  });

  it('links every catalog entry to its own page', async () => {
    const html = await (await get('/docs/middleware/')).text();
    for (const slug of [...Object.keys(handWritten), ...middlewareGuides.map((guide) => guide.slug)]) {
      expect(html).toContain(`href="/docs/middleware/${slug}/"`);
    }
  });
});

describe('hand-written middleware pages', () => {
  for (const [slug, content] of Object.entries(handWritten)) {
    it(`renders /docs/middleware/${slug}/ with title, lead and sections`, async () => {
      const doc = findDoc(`middleware/${slug}`);
      const res = await get(`/docs/middleware/${slug}/`);
      expect(res.status).toBe(200);
      const html = await res.text();

      expect(html).toContain(`<title>${doc.title.en} · Tupik docs</title>`);
      expect(html).toContain(doc.title.en);
      expect(html).toContain(doc.title.pt);
      expect(html).toContain(content.lead.en);
      expect(html).toContain(content.lead.pt);
      expect(html).toContain('data-pagefind-body');
      expect(html).toContain('rel="canonical" href="https://tupik.org/docs/middleware/');
    });
  }
});

describe('generated middleware guides', () => {
  for (const guide of middlewareGuides) {
    it(`renders /docs/middleware/${guide.slug}/ with title, lead and API`, async () => {
      const doc = findDoc(`middleware/${guide.slug}`);
      const res = await get(`/docs/middleware/${guide.slug}/`);
      expect(res.status).toBe(200);
      const html = await res.text();

      expect(html).toContain(`<title>${doc.title.en} · Tupik docs</title>`);
      expect(html).toContain(guide.lead.en);
      expect(html).toContain(guide.lead.pt);
      expect(html).toContain(
        `<code>${guide.signature.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')}</code>`,
      );
      expect(plain(html)).toContain(plain(guide.what.en));
      expect(html).toContain(guide.options[0]?.name ?? guide.name);
      expect(html).toContain('Errors and limits');
      expect(html).toContain('Erros e limites');
      expect(html).toContain('rel="canonical" href="https://tupik.org/docs/middleware/');
    });
  }
});

describe('middleware static routes', () => {
  it('lists the overview, every hand-written page and every guide with a trailing slash', () => {
    const routes = paths();
    expect(routes).toContain('/docs/middleware/');
    for (const slug of Object.keys(handWritten)) expect(routes).toContain(`/docs/middleware/${slug}/`);
    for (const guide of middlewareGuides) expect(routes).toContain(`/docs/middleware/${guide.slug}/`);
    expect(routes.every((route) => route.endsWith('/'))).toBe(true);
  });

  it('returns 404 for an unknown middleware slug', async () => {
    const res = await get('/docs/middleware/nope/');
    expect(res.status).toBe(404);
  });
});

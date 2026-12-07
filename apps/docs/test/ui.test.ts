import { describe, expect, it } from 'vitest';
import { escapeHtml } from '@tupik/pages';
import { uiDocs } from '@site-data/ui';
import { createSite } from '../src/site.js';
import { allIframeExamples } from '../src/components/ui-docs/examples.js';
import { paths as uiPaths } from '../src/static/ui.js';
import { paths as uiAssetPaths } from '../src/static/ui-assets.js';
import layout from '../src/pages/_layout.js';
import uiDocPage from '../src/pages/ui/docs/[slug].js';
import uiDocMarkdown from '../src/pages/ui/docs/[slug].md.js';
import uiDocMarkdownPt from '../src/pages/ui/docs/[slug].pt-BR.md.js';
import examplePage from '../src/pages/ui/examples/[slug]/[id].js';
import assetPage from '../src/pages/ui/assets/[...file].js';

const PAGES = {
  '/pages/ui/docs/[slug].tsx': uiDocPage,
  '/pages/ui/docs/[slug].md.tsx': uiDocMarkdown,
  '/pages/ui/docs/[slug].pt-BR.md.tsx': uiDocMarkdownPt,
  '/pages/ui/examples/[slug]/[id].tsx': examplePage,
  '/pages/ui/assets/[...file].tsx': assetPage,
  '/pages/_layout.tsx': layout,
} as const;

const app = createSite(PAGES, {});

async function get(path: string) {
  return app.fetch(new Request(`http://localhost${path}`, { headers: { accept: 'text/html' } }));
}

describe('ui docs', () => {
  it('renders every documentation page with its title and both languages', async () => {
    for (const doc of uiDocs) {
      const res = await get(`/ui/docs/${doc.slug}/`);
      expect(res.status, doc.slug).toBe(200);
      const html = await res.text();
      expect(html, doc.slug).toContain(`<title>${escapeHtml(doc.title.en)} · Tupik UI</title>`);
      expect(html, doc.slug).toContain(escapeHtml(doc.title.en));
      expect(html, doc.slug).toContain(escapeHtml(doc.title.pt));
      const first = doc.sections[0];
      if (first) {
        expect(html, doc.slug).toContain(escapeHtml(first.title.en));
        expect(html, doc.slug).toContain(escapeHtml(first.title.pt));
      }
      expect(html, doc.slug).toContain('data-set-lang="pt-BR"');
    }
  });

  it('adds the Markdown alternate and the copy/view actions', async () => {
    const res = await get('/ui/docs/buttons/');
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain('<link rel="alternate" href="/ui/docs/buttons.md" type="text/markdown">');
    expect(html).toContain('data-copy-md="/ui/docs/buttons.md"');
    expect(html).toContain('data-copy-md-pt="/ui/docs/buttons.pt-BR.md"');
    expect(html).toContain('href="/ui/docs/buttons.md" lang="en"');
    expect(html).toContain('href="/ui/docs/buttons.pt-BR.md" lang="pt-BR"');
    expect(html).toContain('Copy as Markdown');
    expect(html).toContain('Copiar como Markdown');
  });

  it('canonicalizes a docs page without a trailing slash', async () => {
    const res = await get('/ui/docs/buttons');
    expect(res.status).toBe(308);
    expect(res.headers.get('location')).toBe('/ui/docs/buttons/');
  });

  it('answers 404 for an unknown Markdown twin and nested docs paths', async () => {
    const markdown = await get('/ui/docs/nao-existe.md');
    expect(markdown.status).toBe(404);
    const nested = await get('/ui/docs/a/b/');
    expect(nested.status).toBe(404);
  });

  it('sends /ui/docs/ to the first guide', async () => {
    const res = await get('/ui/docs/');
    expect(res.status).toBe(308);
    expect(res.headers.get('location')).toBe('/ui/docs/getting-started/');
  });

  it('canonicalizes /ui/docs without a trailing slash', async () => {
    const res = await get('/ui/docs');
    expect(res.status).toBe(308);
    expect(res.headers.get('location')).toBe('/ui/docs/getting-started/');
  });

  it('renders every iframe example as its own document', async () => {
    for (const { slug, id } of allIframeExamples(uiDocs)) {
      const res = await get(`/ui/examples/${slug}/${id}/`);
      expect(res.status, `${slug}/${id}`).toBe(200);
      expect(res.headers.get('content-type'), `${slug}/${id}`).toContain('text/html');
      const html = await res.text();
      expect(html, `${slug}/${id}`).toContain('<title>Tupik UI example</title>');
      expect(html, `${slug}/${id}`).toContain('data-brand="signal"');
      expect(html, `${slug}/${id}`).toContain('data-lang="en"');
    }
  });

  it('serves the UI package assets with their content types', async () => {
    // Vitest blanks CSS imports (`test.css` is off); the browser build reads the real `?raw` files.
    const css = await get('/ui/assets/ui.css');
    expect(css.status).toBe(200);
    expect(css.headers.get('content-type')).toContain('text/css');

    const js = await get('/ui/assets/ui.js');
    expect(js.status).toBe(200);
    expect(js.headers.get('content-type')).toContain('text/javascript');
    expect(await js.text()).toContain('tk-');

    const svg = await get('/ui/assets/icons.svg');
    expect(svg.status).toBe(200);
    expect(svg.headers.get('content-type')).toContain('image/svg+xml');
    expect(await svg.text()).toContain('<svg');
  });

  it('answers 404 for an unknown asset', async () => {
    const res = await get('/ui/assets/missing.css');
    expect(res.status).toBe(404);
  });

  it('lists every UI route owned by the static phase', () => {
    const routes = uiPaths();
    expect(new Set(routes).size).toBe(routes.length);
    expect(routes).toContain('/ui/');
    for (const doc of uiDocs) expect(routes).not.toContain(`/ui/docs/${doc.slug}/`);
    for (const { slug, id } of allIframeExamples(uiDocs)) expect(routes).toContain(`/ui/examples/${slug}/${id}/`);

    const assets = uiAssetPaths();
    expect(new Set(assets).size).toBe(assets.length);
    expect(assets).toContain('/ui/assets/ui.css');
    expect(assets).toContain('/ui/assets/icons.svg');
    expect(assets).toContain('/ui/templates/landing.html');
    expect(assets).toContain('/ui/blocks/heroes/hero-split.html');
  });
});

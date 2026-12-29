import { describe, expect, it } from 'vitest';
import { createSite } from '../src/site.js';
import homePage from '../src/pages/index.js';
import uiHomePage from '../src/pages/ui/index.js';
import frameworkPage from '../src/pages/framework/index.js';
import pagesHomePage from '../src/pages/pages/index.js';
import docsPage from '../src/pages/docs/[slug].js';
import uiDocPage from '../src/pages/ui/docs/[slug].js';
import uiDocMarkdown from '../src/pages/ui/docs/[slug].md.js';
import uiDocMarkdownPt from '../src/pages/ui/docs/[slug].pt-BR.md.js';
import assetPage from '../src/pages/ui/assets/[...file].js';
import siteAssetPage from '../src/pages/assets/site/[...file].js';
import templatePage from '../src/pages/ui/templates/[...file].js';
import blockPage from '../src/pages/ui/blocks/[...file].js';
import layout from '../src/pages/_layout.js';

const PAGES = {
  '/pages/index.tsx': homePage,
  '/pages/ui/index.tsx': uiHomePage,
  '/pages/framework/index.tsx': frameworkPage,
  '/pages/pages/index.tsx': pagesHomePage,
  '/pages/docs/[slug].tsx': docsPage,
  '/pages/ui/docs/[slug].tsx': uiDocPage,
  '/pages/ui/docs/[slug].md.tsx': uiDocMarkdown,
  '/pages/ui/docs/[slug].pt-BR.md.tsx': uiDocMarkdownPt,
  '/pages/ui/assets/[...file].tsx': assetPage,
  '/pages/assets/site/[...file].tsx': siteAssetPage,
  '/pages/ui/templates/[...file].tsx': templatePage,
  '/pages/ui/blocks/[...file].tsx': blockPage,
  '/pages/_layout.tsx': layout,
} as const;

const app = createSite(PAGES, {});

async function get(path: string) {
  return app.fetch(new Request(`http://localhost${path}`, { headers: { accept: 'text/html' } }));
}

describe('base shell', () => {
  it('renders the docs search once in the header and no island language switch', async () => {
    const html = await (await get('/')).text();
    expect(html).toContain('data-docs-search');
    expect(html).toContain('id="docs-search-input"');
    expect(html.match(/<div[^>]*\sdata-docs-search/g)?.length).toBe(1);
    expect(html).toContain('data-set-lang="pt-BR"');
    expect(html).not.toContain('data-island="LangSwitch"');
  });

  it('uses the showcase shell on /ui/', async () => {
    const html = await (await get('/ui/')).text();
    expect(html).toContain('<header class="site-header" data-context="showcase"');
    expect(html).toContain('<footer class="site-footer" data-context="showcase"');
    expect(html).toContain('brand__suffix');
  });

  it('loads the UI scripts on every UI layout page', async () => {
    for (const path of ['/', '/framework/', '/pages/', '/ui/']) {
      const html = await (await get(path)).text();
      expect(html, path).toContain('/ui/assets/motion.js');
      expect(html, path).toContain('/ui/assets/charts.js');
      expect(html, path).toContain('src="/ui/site.js"');
    }

    const docs = await (await get('/docs/security/')).text();
    expect(docs).not.toContain('/ui/site.js');
  });

  it('loads the data table script on the pages of /ui/, and only there', async () => {
    const script = '<script src="/ui/assets/data.min.js" defer';
    expect(await (await get('/ui/')).text()).toContain(script);
    for (const path of ['/', '/framework/', '/pages/', '/docs/security/']) {
      expect(await (await get(path)).text(), path).not.toContain('/ui/assets/data.min.js');
    }
  });

  it('loads the field mask script on the pages of /ui/, and only there', async () => {
    const script = '<script src="/ui/assets/mask.min.js" defer';
    expect(await (await get('/ui/')).text()).toContain(script);
    for (const path of ['/', '/framework/', '/pages/', '/docs/security/']) {
      expect(await (await get(path)).text(), path).not.toContain('/ui/assets/mask.min.js');
    }
  });

  it('loads the UI stylesheet set on UI layout pages', async () => {
    for (const path of ['/', '/framework/']) {
      const html = await (await get(path)).text();
      for (const file of ['ui.min.css', 'blocks.min.css', 'motion.min.css', 'charts.min.css']) expect(html, path).toContain(`/ui/assets/${file}`);
      expect(html, path).toContain('/assets/site/ui-site.css');
      expect(html, path).toContain('/assets/site/landing.css');
      expect(html, path).not.toContain('/assets/site/base.css');
      expect(html, path).not.toContain('/assets/site/docs.css');
    }
  });

  it('loads the docs stylesheet set on docs pages', async () => {
    const html = await (await get('/docs/security/')).text();
    expect(html).toContain('/ui/assets/tokens.css');
    expect(html).toContain('/assets/site/base.css');
    expect(html).toContain('/assets/site/docs.css');
    expect(html).toContain('/assets/site/metrics.css');
    expect(html).not.toContain('/ui/assets/ui.css');
  });

  it('loads the page stylesheets on /pages/ and /ui/', async () => {
    const pages = await (await get('/pages/')).text();
    expect(pages).toContain('/assets/site/landing.css');
    expect(pages).toContain('/assets/site/pages-home.css');

    const ui = await (await get('/ui/')).text();
    expect(ui).toContain('/assets/site/landing.css');
    expect(ui).toContain('/assets/site/ui-home.css');
  });

  it('serves the site stylesheets as CSS files', async () => {
    const files = [
      'base.css',
      'docs.css',
      'metrics.css',
      'landing.css',
      'pages-home.css',
      'ui-home.css',
      'ui-site.css',
      'landing-fixes.css',
    ];
    for (const file of files) {
      const response = await get(`/assets/site/${file}`);
      expect(response.status, file).toBe(200);
      expect(response.headers.get('content-type'), file).toContain('text/css');
      expect((await response.text()).length, file).toBeGreaterThan(0);
    }
  });

  it('keeps the spaces around the footer package name and origin note', async () => {
    const docs = await (await get('/docs/security/')).text();
    expect(docs).toContain('<strong>@tupik/core</strong> <span lang="en">zero dependencies');
    expect(docs).toContain('</strong> <span class="site-footer__origin-note">');

    const ui = await (await get('/ui/')).text();
    expect(ui).toContain('<strong>@tupik/ui</strong> <span lang="en">tokens');
  });

  it('uses the docs shell elsewhere', async () => {
    const html = await (await get('/docs/security/')).text();
    expect(html).toContain('<header class="site-header" data-context="docs"');
    expect(html).toContain('<footer class="site-footer" data-context="docs"');
  });

  it('has a single global code-copy script and no per-block style', async () => {
    const html = await (await get('/docs/security/')).text();
    expect(html.match(/<script[^>]*>[^<]*data-code-copy-ready/g)?.length ?? 0).toBe(1);
    expect(html).not.toContain('.code-block__copy{');
  });

  it('serves the UI assets from the package exports', async () => {
    const css = await get('/ui/assets/ui.css');
    expect(css.status).toBe(200);
    expect(css.headers.get('content-type')).toContain('text/css');
    expect((await css.text()).length).toBeGreaterThan(0);

    const token = await get('/ui/assets/tokens.css');
    expect(token.status).toBe(200);
    expect(token.headers.get('content-type')).toContain('text/css');

    const icon = await get('/ui/assets/icons.svg');
    expect(icon.status).toBe(200);
    expect(icon.headers.get('content-type')).toContain('image/svg+xml');
  });

  it('rejects inherited object keys in the asset maps', async () => {
    for (const name of ['toString', '__proto__', 'constructor', 'hasOwnProperty', 'valueOf']) {
      const response = await get(`/ui/assets/${name}/`);
      expect(response.status, name).toBe(404);
    }
  });

  it('serves templates and blocks as HTML', async () => {
    const template = await get('/ui/templates/landing.html');
    expect(template.status).toBe(200);
    expect(template.headers.get('content-type')).toContain('text/html');
    expect(await template.text()).toContain('<');

    const block = await get('/ui/blocks/heroes/hero-split.html');
    expect(block.status).toBe(200);
    expect(block.headers.get('content-type')).toContain('text/html');
    expect(await block.text()).not.toContain('tupik-preview-bar');
  });

  it('opens templates with a bar back to the templates page, in the template language', async () => {
    const en = await (await get('/ui/templates/login.html')).text();
    expect(en).toMatch(/<body[^>]*>\s*<style>/);
    expect(en).toContain('href="/ui/docs/templates/"');
    expect(en).toContain('packages/ui-blocks/templates/login.html');
    expect(en).toContain('window.self === window.top');

    const pt = await (await get('/ui/templates/pt-BR/blog-post.html')).text();
    expect(pt).toContain('href="/ui/docs/templates/?lang=pt-BR"');
    expect(pt).toContain('Todos os templates');
  });

  it('serves the docs redirect', async () => {
    const redirect = await get('/ui/docs');
    expect(redirect.status).toBe(308);
    expect(redirect.headers.get('location')).toBe('/ui/docs/getting-started/');
  });
});

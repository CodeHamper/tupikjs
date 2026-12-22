import { describe, expect, it } from 'vitest';
import type { PageAssets } from '@tupik/pages';
import { DEPLOY_TARGETS, deployHref, sourceHref, templates } from '../src/data/templates.js';
import { deployGuides } from '../src/data/deploy-guides/index.js';
import { createSite } from '../src/site.js';
import layout from '../src/pages/_layout.js';
import notFoundPage from '../src/pages/_404.js';
import examplesPage from '../src/pages/examples/index.js';
import templateMediaPage from '../src/pages/examples/media/[...file].js';
import uiPage from '../src/pages/ui/index.js';

const PAGES = {
  '/pages/examples/index.tsx': examplesPage,
  '/pages/examples/media/[...file].tsx': templateMediaPage,
  '/pages/ui/index.tsx': uiPage,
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

function escapeAttr(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('"', '&quot;');
}

/** The rendered article of one template, from its `data-template-slug` marker to the next card. */
function cardOf(html: string, slug: string): string {
  const marker = `data-template-slug="${slug}"`;
  const at = html.indexOf(marker);
  expect(at).toBeGreaterThan(-1);
  const start = html.lastIndexOf('<article', at);
  const next = html.indexOf('data-template-card', at + marker.length);
  const end = next === -1 ? html.length : html.lastIndexOf('<article', next);
  return html.slice(start, end);
}

describe('examples marketplace', () => {
  it('renders the page with its title, both languages and canonical', async () => {
    const res = await get('/examples/');
    expect(res.status).toBe(200);
    const html = await res.text();

    expect(html).toContain('<title>Tupik templates: APIs, realtime, AI and sites</title>');
    expect(html).toContain('Start from a working app.');
    expect(html).toContain('Comece de um app funcionando.');
    expect(html).toContain('npm create tupik@latest');
    expect(html).toContain('rel="canonical" href="https://tupik.org/examples/"');
    expect(html).toContain('lang="pt-BR"');
  });

  it('renders one card per template.json, without hiding any of them', async () => {
    const html = await (await get('/examples/')).text();
    const cards = html.match(/data-template-card/g) ?? [];

    expect(cards.length).toBe(templates.length);
    for (const template of templates) {
      const card = cardOf(html, template.slug);
      expect(card).toContain(template.title.en);
      expect(card).toContain(template.title.pt);
      expect(card).toContain(template.create);
      expect(card).toContain(sourceHref(template));
      if (template.image) expect(card).toContain(`src="${template.image}"`);
      // A template without a public demo shows its source instead of a preview link that does not answer.
      if (template.demo) expect(card).toContain(template.demo);
      else expect(card).not.toMatch(/Live preview|Ver prévia/);
      expect(card).not.toMatch(/\shidden(?:[\s>=])/);
    }
    expect(html).toContain('class="template-filters"');
    expect(html).toContain('template-kind');
    expect(html).toContain('template-runtime');
  });

  it('shows only the deploy targets each template declares', async () => {
    const html = await (await get('/examples/')).text();

    for (const template of templates) {
      const card = cardOf(html, template.slug);
      for (const target of DEPLOY_TARGETS) {
        const href = escapeAttr(deployHref(target.id, template));
        if (template.deploy.includes(target.id)) expect(card).toContain(`href="${href}"`);
        else expect(card).not.toContain(`href="${href}"`);
      }
    }

    const realtime = cardOf(html, 'realtime');
    expect(realtime).not.toContain('vercel.com/new/clone');
    expect(realtime).not.toContain('deploy.workers.cloudflare.com');
  });

  it('carries the webhooks secrets into the Vercel link and the card', async () => {
    const html = await (await get('/examples/')).text();
    const webhooks = templates.find((template) => template.slug === 'webhooks');
    expect(webhooks).toBeDefined();
    if (webhooks === undefined) return;

    const card = cardOf(html, 'webhooks');
    for (const name of webhooks.env) expect(card).toContain(name);
    expect(card).toContain('Pede:');
    expect(card).toContain(`&amp;env=${webhooks.env.join(',')}`);
  });

  it('renders every deploy guide with its anchor and the real commands', async () => {
    const html = await (await get('/examples/')).text();

    for (const guide of deployGuides) {
      expect(html).toContain(`id="deploy-${guide.id}"`);
      expect(html).toContain(guide.title.en);
      expect(html).toContain(guide.title.pt);
    }
    expect(html).toContain('docker run --rm -p 3000:3000 tupik-app');
    expect(html).toContain('reverse_proxy 127.0.0.1:3000');
    expect(html).toContain('fly deploy');
    expect(html).toContain('npm run deploy');
  });

  it('serves the card images from the build with their content type', async () => {
    const image = await get('/examples/media/minimal.svg');
    expect(image.status).toBe(200);
    expect(image.headers.get('content-type')).toBe('image/svg+xml');
    expect(await image.text()).toContain('<svg');

    const preview = await get('/examples/media/site-landing.png');
    expect(preview.status).toBe(200);
    expect(preview.headers.get('content-type')).toBe('image/png');
    expect((await preview.arrayBuffer()).byteLength).toBeGreaterThan(1000);

    const withoutImage = await get('/examples/media/api-node.svg');
    expect(withoutImage.status).toBe(404);

    const missing = await get('/examples/media/not-a-template.svg');
    expect(missing.status).toBe(404);
  });

  it('links Examples from the footer in both layouts', async () => {
    const examples = await (await get('/examples/')).text();
    expect(examples).toContain('href="/examples/"');
    expect(examples).toContain('Examples');

    const showcase = await (await get('/ui/')).text();
    expect(showcase).toContain('href="/examples/"');
    expect(showcase).toContain('Exemplos');
  });
});

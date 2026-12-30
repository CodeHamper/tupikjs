import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { PageAssets } from '@tupik/pages';
import { contentGuides } from '@site-data/content';
import { docs, docsIndexMeta } from '@site-data/docs';
import { runtimeParity } from '@site-data/content/runtime-parity.generated';
import { createSite } from '../src/site.js';
import docsIndexPage from '../src/pages/docs/index.js';
import docsPage from '../src/pages/docs/[slug].js';
import recipesPage from '../src/pages/docs/recipes/[slug].js';
import uiNativePage from '../src/pages/docs/ui-native/[slug].js';
import docsLayout from '../src/pages/docs/_layout.js';
import layout from '../src/pages/_layout.js';
import notFoundPage from '../src/pages/_404.js';
import { paths } from '../src/static/guides.js';
import { stripTags } from './strip-tags.js';

// The page modules are imported directly (no Vite); keys match `import.meta.glob('./pages/**/*.tsx')`.
const PAGES = {
  '/pages/docs/index.tsx': docsIndexPage,
  '/pages/docs/[slug].tsx': docsPage,
  '/pages/docs/recipes/[slug].tsx': recipesPage,
  '/pages/docs/ui-native/[slug].tsx': uiNativePage,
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

describe('docs index', () => {
  it('renders the documentation index in both languages', async () => {
    const res = await get('/docs/');
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain(`<title>${docsIndexMeta.pageTitle.en}</title>`);
    expect(html).toContain(`data-title-pt="${docsIndexMeta.pageTitle.pt}"`);
    expect(docsIndexMeta.pageTitle.en).toMatch(/^Tupik documentation/);
    expect(html).toContain('Start with the quickstart and the security model.');
    expect(html).toContain('Comece pelo quickstart e pelo modelo de segurança.');
    expect(html).toContain('href="/docs/quickstart/"');
    expect(html).toContain('href="/docs/security/"');
    expect(html).toContain('data-island="search-docs"');
    expect(html).toContain('rel="canonical" href="https://tupik.org/docs/"');
  });
});

describe('content guides', () => {
  for (const guide of contentGuides) {
    it(`renders /docs/${guide.slug}/ with title, lead and metadata`, async () => {
      const doc = docs.find((entry) => entry.slug === guide.slug);
      if (!doc) throw new Error(`Missing docs entry for ${guide.slug}`);
      const firstSection = guide.sections[0];
      if (!firstSection) throw new Error(`Empty guide: ${guide.slug}`);

      const res = await get(`/docs/${guide.slug}/`);
      expect(res.status).toBe(200);
      const html = await res.text();

      expect(html).toContain(`<title>${doc.title.en} · Tupik docs</title>`);
      expect(html).toContain(guide.lead.en);
      expect(html).toContain(guide.lead.pt);
      expect(html).toContain(doc.title.en);
      expect(html).toContain(doc.title.pt);
      expect(html).toContain(stripTags(firstSection.title.en));
      expect(html).toContain(stripTags(firstSection.title.pt));
      expect(html).toContain(`rel="canonical" href="https://tupik.org/docs/${guide.slug}/"`);
      expect(html).toContain('data-island="search-docs"');
    });
  }

  it('documents smartypants and transformInline on the Markdown guide, in both languages', async () => {
    const html = await (await get('/docs/markdown/')).text();
    expect(html).toContain('smartypants');
    expect(html).toContain('transformInline');
    expect(html).toContain('Educa aspas, travessões e reticências na prosa');
  });

  it('publishes the support policy in the reference group, with the 0.x rules and the runtime matrix', async () => {
    expect(docs.find((entry) => entry.slug === 'support')?.section).toBe('reference');
    const html = await (await get('/docs/support/')).text();
    expect(html).toContain('Core packages: semver on 1.x');
    expect(html).toContain('Pacotes ainda na 0.x');
    expect(html).toContain('<strong>A minor (0.7 to 0.8) may break.</strong>');
    for (const runtime of ['Node.js 22.12+ and 24', 'Bun', 'Cloudflare Workers', 'Deno', 'Fastly Compute']) {
      expect(html).toContain(runtime);
    }
    expect(html).toContain('href="https://github.com/CodeHamper/tupikjs/security/advisories/new"');
  });

  it('publishes the support window of each version line, cell by cell as in the release policy', async () => {
    const html = await (await get('/docs/support/')).text();
    expect(html).toContain('Support window of each version line');
    expect(html).toContain('Janela de suporte de cada linha de versão');
    expect(html).toContain('There is no LTS line');

    // Markup, case and the final period differ between the two; everything else must be equal, row by row.
    const plain = (cell: string) => stripTags(cell).replaceAll('`', '').trim().replace(/\.$/, '').toLowerCase();
    const policy = readFileSync(new URL('../../../docs/RELEASING.md', import.meta.url), 'utf8').split('### Support windows')[1]?.split('\n## ')[0] ?? '';
    const [head, , ...rows] = policy.split('\n').filter((line) => line.startsWith('|')).map((line) => line.split('|').slice(1, -1).map(plain));
    const page = contentGuides
      .find((guide) => guide.slug === 'support')
      ?.sections.flatMap((section) => section.blocks)
      .find((block) => block.kind === 'table' && block.label.en === 'Support window of each version line');
    if (page?.kind !== 'table') throw new Error('No support window table on the page');
    const text = (cell: (typeof page.rows)[number][number], lang: 'en' | 'pt') => (typeof cell === 'string' ? cell : cell[lang]);
    expect(page.head.map((cell) => plain(cell.en))).toEqual(head);
    expect(page.rows.map((row) => row.map((cell) => plain(text(cell, 'en'))))).toEqual(rows);
    // The Portuguese text has the same dates, and the page shows every cell.
    const dates = (cell: string) => cell.match(/\d{4}-\d{2}-\d{2}/g);
    for (const cell of page.rows.flat()) {
      expect(dates(text(cell, 'pt'))).toEqual(dates(text(cell, 'en')));
      expect(html).toContain(text(cell, 'en'));
      expect(html).toContain(text(cell, 'pt'));
    }
    // What npm says about each line; a wrong date in both tables fails here.
    expect(Object.fromEntries(rows.map(([line = '', first = '']) => [line, first]))).toEqual({
      'core before 1.0': 'not published on npm',
      'core 1.x (current)': '2026-12-02',
      'core 2.x': 'no date set',
      '@tupik/pages 0.x': '2026-12-06',
      'tupik ui 0.x': '2026-12-06',
      '@tupik/ui-native 0.x': '2026-12-22',
      '@tupik/postgres 0.x': '2026-12-23',
      '@tupik/redis 0.x': '2026-12-24',
      '@tupik/mobile 0.x': '2026-12-26',
      '@tupik/mobile-updates 0.x': '2026-12-26',
      '@tupik/ui-react 0.x': '2026-12-27',
    });
  });

  it('renders the runtime parity table from the generated smoke results', async () => {
    const html = await (await get('/docs/support/')).text();
    expect(html).toContain('Runtime parity');
    expect(html).toContain('Paridade entre runtimes');
    expect(html).toContain(runtimeParity.recordedOn);
    for (const runtime of runtimeParity.runtimes) {
      expect(html).toContain(runtime.version ?? runtime.name);
      if (runtime.template) expect(html).toContain(`<code>${runtime.template}</code>`);
    }
    for (const item of runtimeParity.cases) expect(html).toContain(item.label.en);
    const cells = runtimeParity.runtimes.flatMap((runtime) => runtime.results);
    const count = (marker: string) => html.split(marker).length - 1;
    expect(count('data-parity="ok"')).toBe(cells.filter((result) => result === 'ok').length);
    expect(count('data-parity="failed"')).toBe(cells.filter((result) => result === 'failed').length);
    expect(count('data-parity="untested"')).toBe(cells.filter((result) => result === 'untested').length);
  });

  it('marks the @tupik/pages version each Markdown option arrived in', async () => {
    const html = await (await get('/docs/markdown/')).text();
    const since = (option: string, version: string) => `<td><code>${option}</code></td><td>${version}</td>`;
    expect(html).toContain(since('html', '0.2.7'));
    expect(html).toContain(since('slugs', '0.2.7'));
    expect(html).toContain(since('highlight', '0.2.8'));
    expect(html).toContain(since('headingIds', '0.1.0'));
    expect(html).toContain(since('smartypants', '0.3.0'));
    expect(html).toContain(since('transformInline', '0.3.0'));
    expect(html).toContain('<td><code>transformInline</code> context</td><td>0.4.0</td>');
    expect(html).toContain(since('transformCodeSpan', '0.6.0'));
    expect(html).toContain('<td><code>path</code> / <code>slug</code></td><td>0.4.0</td>');
  });

  it('marks the @tupik/pages version each Vite plugin option arrived in', async () => {
    const html = await (await get('/docs/pages/')).text();
    const since = (option: string, version: string) => `<td><code>${option}</code></td><td>${version}</td>`;
    for (const [option, version] of [
      ['prerenderConcurrency', '0.5.0'],
      ['renderMemo', '0.5.0'],
      ['reactCompat', '0.5.0'],
      ['routeTypes', '0.5.0'],
      ['audit', '0.6.0'],
      ['budgets', '0.6.0'],
      ['checkLinks', '0.7.0'],
      ['llms', '0.7.0'],
      ['preloadIslands', '0.7.0'],
      ['seo', '0.13.0'],
    ] as const) {
      expect(html).toContain(since(option, version));
    }
    expect(html).toContain('<code>static</code> (0.6.0)');
  });

  it('documents robots.txt and every rule of the SEO audit, in both languages', async () => {
    const html = await (await get('/docs/pages/')).text();
    for (const text of ['robots.txt and JSON-LD', 'robots.txt e JSON-LD', 'SEO audit', 'Auditoria de SEO']) expect(html).toContain(text);
    for (const rule of ['title', 'description', 'lang', 'h1', 'heading-order', 'img-alt', 'canonical', 'open-graph', 'json-ld', 'links', 'placeholder']) {
      expect(html).toContain(`<td><code>${rule}</code></td>`);
    }
  });

  it('documents the consent of third-party scripts, in both languages', async () => {
    const html = await (await get('/docs/pages/')).text();
    for (const text of ['Third-party scripts with consent', 'Scripts de terceiros com consentimento', '<code>consentGate</code> (0.14.0)', 'tk:consent', 'does not unload', 'não descarrega']) {
      expect(html).toContain(text);
    }
    expect(html).toContain('calls <code>document.write</code> does not work with <code>consentScript</code>');
    expect(html).toContain('chama <code>document.write</code> não funciona com <code>consentScript</code>');
  });

  it('documents the test helper of a route and that it is not a router, in both languages', async () => {
    const html = await (await get('/docs/pages/')).text();
    for (const text of ['Testing a component at a route', 'Testar um componente em uma rota', '<code>@tupik/pages/testing</code> (0.15.0)']) expect(html).toContain(text);
    expect(html).toContain('The helper is not a router. It prepares the address');
    expect(html).toContain('O helper não é um roteador. Ele prepara o endereço');
  });

  it('documents the client-side router and its limits, in both languages', async () => {
    const html = await (await get('/docs/pages/')).text();
    for (const text of ['Client-side router', 'Roteador no cliente', '<code>@tupik/pages/router</code> (0.16.0)']) expect(html).toContain(text);
    expect(html).toContain('There is no server rendering or data loader');
    expect(html).toContain('Não há renderização no servidor nem loader de dados');
    expect(html).toContain('A route with <code>lazy</code> instead of <code>component</code> (0.18.0)');
    expect(html).toContain('Uma rota com <code>lazy</code> em vez de <code>component</code> (0.18.0)');
    expect(html).toContain('Every start has exactly one end');
    expect(html).toContain('Todo início tem exatamente um fim');
    expect(html).toContain('A failure in <code>title</code>, <code>meta</code>, <code>loading</code>, a screen or a layout during the render ends its navigation with <code>error</code>');
    expect(html).toContain('Uma falha em <code>title</code>, <code>meta</code>, <code>loading</code>, uma tela ou um layout durante a renderização termina a navegação com <code>error</code>');
    expect(html).toContain('A route can describe the document head with <code>meta</code> (0.19.0)');
    expect(html).toContain('Uma rota pode descrever o head do documento com <code>meta</code> (0.19.0)');
    expect(html).toContain('Limits: only <code>description</code>, <code>robots</code> and <code>canonical</code>');
    expect(html).toContain('Limites: só <code>description</code>, <code>robots</code> e <code>canonical</code>');
    expect(html).toContain('An empty string is a value: it sets <code>content=""</code> or <code>href=""</code>');
    expect(html).toContain('Uma string vazia é um valor: define <code>content=""</code> ou <code>href=""</code>');
    expect(html).toContain('an error thrown later, as in a passive <code>useEffect</code>, arrives after the navigation already ended as loaded');
    expect(html).toContain('um erro lançado depois, como em um <code>useEffect</code> passivo, chega depois de a navegação já ter terminado como loaded');
    expect(html).toContain('a layout error is shown outside all the layouts of the route');
    expect(html).toContain('um erro de layout é mostrado fora de todos os layouts da rota');
    expect(html).toContain('A successful <code>reset</code> moves it whenever <code>focusTitle</code> allows it');
    expect(html).toContain('Um <code>reset</code> que funciona o leva sempre que <code>focusTitle</code> permite');
    expect(html).toContain('is not caught by any boundary');
    expect(html).toContain('não é capturado por nenhum limite');
    expect(html).toContain('A map contains the source code');
    expect(html).toContain('Um mapa contém o código-fonte');
    expect(html).not.toMatch(/without loaders or lazy routes|sem loaders nem rotas sob demanda/);
    expect(html).toContain('The <code>layouts</code> of a route (0.17.0) go around its screen');
    expect(html).toContain('Os <code>layouts</code> de uma rota (0.17.0) envolvem a tela');
    expect(html).not.toMatch(/lazy routes? or nested layouts|sob demanda nem layouts aninhados/);
    for (const path of ['/docs/pages/', '/docs/migration/']) {
      const page = await (await get(path)).text();
      expect(page).not.toMatch(/there is no client(?:-side)? router|não há roteador no cliente/i);
    }
  });

  it('reloads the consent example by what ran in the page, in the README too', () => {
    const read = (path: string) => readFileSync(new URL(`../../../${path}`, import.meta.url), 'utf8');
    for (const path of ['packages/pages/README.md', 'apps/docs/src/data/content/pages-build.ts']) {
      const text = read(path);
      expect(text, path).toContain("if (choice === 'none' && document.querySelector('script[data-consent-loaded]')) location.reload();");
      expect(text, path).not.toContain('const before = readConsent()');
    }
  });

  it('names both kinds of Hugo section and the term with a dot, in both languages', async () => {
    const html = await (await get('/docs/migration/')).text();
    for (const text of ['directly in <code>content/</code> even without one', 'direto em <code>content/</code> mesmo sem ele']) expect(html).toContain(text);
    expect(html.split('<code>/tags/node-js/</code>')).toHaveLength(3);
  });

  it('dates the migration notes by the release that shipped them', async () => {
    const html = await (await get('/docs/migration/')).text();
    expect(html).not.toContain('release that follows 0.4.0');
    expect(html).toContain('arrived in <code>@tupik/pages</code> 0.3.0');
    expect(html).toContain('arrived in 0.5.0');
  });
});

describe('guides static routes', () => {
  it('lists the docs index and every content guide with a trailing slash', () => {
    const routes = paths();
    expect(routes).toContain('/docs/');
    for (const guide of contentGuides) {
      expect(routes).toContain(`/docs/${guide.slug}/`);
    }
    expect(routes.every((route) => route === '/docs/' || route.endsWith('/'))).toBe(true);
  });
});

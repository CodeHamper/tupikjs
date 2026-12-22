import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { PageAssets } from '@tupik/pages';
import { BENCHMARK, BENCHMARK_RESULTS } from '../src/data/benchmark-results.js';
import { DOCS_LINKS, RESOURCE_SECTIONS, activeFromPath } from '../src/data/nav.js';
import { ogCards } from '../src/data/og.js';
import { REPO_URL } from '../src/data/site.js';
import { bilingual } from '../src/lib/numbers.js';
import { SITE_CSS } from '../src/lib/site-assets.js';
import { createSite } from '../src/site.js';
import { paths as extrasPaths } from '../src/static/extras.js';
import benchmarksPage from '../src/pages/benchmarks.js';
import layout from '../src/pages/_layout.js';
import notFoundPage from '../src/pages/_404.js';

// The page modules are imported directly (no Vite); keys match `import.meta.glob('./pages/**/*.tsx')`.
const PAGES = {
  '/pages/benchmarks.tsx': benchmarksPage,
  '/pages/_layout.tsx': layout,
  '/pages/_404.tsx': notFoundPage,
} as const;

const NO_ASSETS: PageAssets = {};

async function get(path: string) {
  return createSite(PAGES, NO_ASSETS).fetch(new Request(`http://localhost${path}`, { headers: { accept: 'text/html' } }));
}

describe('benchmarks page', () => {
  it('renders the title and the lead in both languages', async () => {
    const res = await get('/benchmarks/');
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain('<title>Tupik benchmarks: build time and output size, measured</title>');
    expect(html).toContain('data-title-pt="Benchmarks do Tupik: tempo de build e tamanho da saída, medidos"');
    expect(html).toContain('The same site, three build tools.');
    expect(html).toContain('O mesmo site, três ferramentas de build.');
    expect(html).toContain('rel="canonical" href="https://tupik.org/benchmarks/"');
  });

  it('lists every tool with its versions, both runs, the page count and the bytes in both languages', async () => {
    const html = await (await get('/benchmarks/')).text();
    expect(BENCHMARK_RESULTS.map((result) => result.label)).toEqual(['Tupik Pages', 'Astro', 'Next.js']);
    for (const result of BENCHMARK_RESULTS) {
      expect(html, result.label).toContain(`data-tool="${result.id}"`);
      expect(html, result.label).toContain(result.label);
      for (const version of result.versions) expect(html, result.label).toContain(`${version.name} ${version.version}`);
      const numbers = [...result.buildMs, result.pages, result.bytes.html, result.bytes.css, result.bytes.js, result.bytes.other, result.bytes.total];
      for (const value of numbers) {
        const text = bilingual(value);
        expect(html, `${result.label} ${value}`).toContain(`<span lang="en">${text.en}</span><span lang="pt-BR">${text.pt}</span>`);
      }
    }
    // The published numbers, spelled out: a typo in the data file must not pass by formatting itself.
    for (const text of ['774', '766', '130,644', '130.644', '3,062', '2.242', '165,247', '7,509', '4.723', '1,849,974', '1.849.974', '572,316', '672.680']) {
      expect(html, text).toContain(`>${text}<`);
    }
  });

  it('shows the Tupik versions and the commit that were measured above the table, in both languages', async () => {
    expect(BENCHMARK.tupik.map((item) => item.name)).toEqual(['@tupik/pages', '@tupik/core', '@tupik/schema']);
    for (const item of BENCHMARK.tupik) expect(item.version, item.name).toMatch(/^\d+\.\d+\.\d+/);
    // A commit of the repository: never `unknown` or `-dirty`, which run.mjs writes when it cannot name the code.
    expect(BENCHMARK.commit).toMatch(/^[0-9a-f]{7,40}$/);
    expect(BENCHMARK_RESULTS.find((result) => result.id === 'tupik')?.versions).toEqual(BENCHMARK.tupik);

    const html = await (await get('/benchmarks/')).text();
    const start = html.indexOf('data-tupik-tested');
    expect(start).toBeGreaterThanOrEqual(0);
    expect(start).toBeLessThan(html.indexOf('<table'));
    const tested = html.slice(start, html.indexOf('</p>', start));
    expect(tested).toContain('<span lang="en">Tupik tested</span><span lang="pt-BR">Tupik testado</span>');
    for (const item of BENCHMARK.tupik) expect(tested).toContain(`<code>${item.name} ${item.version}</code>`);
    expect(tested).toContain(`href="${REPO_URL}/commit/${BENCHMARK.commit}"`);
    expect(tested).toContain(`commit ${BENCHMARK.commit}`);
  });

  it('publishes the same run as the reference results of the benchmark README', () => {
    const readme = readFileSync(new URL('../../../benchmarks/pages-bench/README.md', import.meta.url), 'utf8');
    const reference = readme.slice(readme.indexOf('## Reference results'));
    expect(reference).toContain(`${BENCHMARK.date}, Node ${BENCHMARK.node}`);
    expect(reference).toContain(`commit \`${BENCHMARK.commit}\``);
    for (const result of BENCHMARK_RESULTS) {
      for (const item of result.versions) expect(reference, result.label).toContain(`\`${item.name}\` ${item.version}`);
      expect(reference, result.label).toContain(`| ${result.label} | ${result.buildMs.join(' | ')} | ${result.pages} |`);
    }
  });

  it('states the environment, the method and links the README in the repository', async () => {
    const html = await (await get('/benchmarks/')).text();
    expect(html).toContain(BENCHMARK.date);
    expect(html).toContain(BENCHMARK.node);
    expect(html).toContain(BENCHMARK.platform);
    expect(html).toContain('Methodology');
    expect(html).toContain('Metodologia');
    expect(html).toContain('50 posts');
    expect(html).toContain(`href="${REPO_URL}/tree/main/benchmarks/pages-bench/"`);
  });

  it('redirects the route without a trailing slash', async () => {
    const res = await get('/benchmarks');
    expect(res.status).toBe(308);
    expect(res.headers.get('location')).toBe('/benchmarks/');
  });

  it('loads its stylesheet, served as a CSS file', async () => {
    const html = await (await get('/benchmarks/')).text();
    expect(html).toContain('/assets/site/benchmarks.css');
    expect(html).toContain('/assets/site/metrics.css');
    expect(SITE_CSS['benchmarks.css']?.body.length ?? 0).toBeGreaterThan(0);
  });
});

describe('benchmarks navigation', () => {
  it('sits in the Resources panel of the header, next to Metrics', () => {
    const proof = RESOURCE_SECTIONS.find((section) => section.id === 'proof');
    const hrefs = proof?.items.map((entry) => entry.href) ?? [];
    expect(hrefs.indexOf('/metrics/')).toBe(hrefs.indexOf('/benchmarks/') + 1);
    expect(proof?.items.find((entry) => entry.href === '/benchmarks/')).toMatchObject({
      name: { en: 'Benchmarks', pt: 'Benchmarks' },
    });
    expect(DOCS_LINKS.find((link) => link.key === 'resources')?.menu).toBe('resources');
  });

  it('marks the Resources menu and its link as current on its own page', async () => {
    expect(activeFromPath('/benchmarks/', false)).toBe('resources');
    const html = await (await get('/benchmarks/')).text();
    const start = html.indexOf('<header class="site-header"');
    expect(start).toBeGreaterThanOrEqual(0);
    const header = html.slice(start, html.indexOf('</header>', start));
    expect(header).toMatch(/<button[^>]*aria-controls="resources-menu"[^>]*data-current="true"/);
    const panel = header.slice(header.indexOf('id="resources-menu"'));
    expect(panel).toMatch(/<a[^>]*href="\/benchmarks\/"[^>]*aria-current="page"|<a[^>]*aria-current="page"[^>]*href="\/benchmarks\/"/);
    expect(header.match(/aria-current="page"/g)?.length).toBe(1);
  });

  it('is a static route with a share card', () => {
    expect(extrasPaths()).toEqual(expect.arrayContaining(['/benchmarks/', '/og/benchmarks.png']));
    expect(ogCards.find((card) => card.path === '/benchmarks/')?.label).toBe('Benchmarks');
  });
});

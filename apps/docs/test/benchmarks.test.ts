import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { PageAssets } from '@tupik/pages';
import { BENCHMARK, BENCHMARK_RESULTS } from '../src/data/benchmark-results.js';
import { DOCS_LINKS, RESOURCE_SECTIONS, activeFromPath } from '../src/data/nav.js';
import { ogCards } from '../src/data/og.js';
import { REPO_URL, VERSION } from '../src/data/site.js';
import { DRIVERS, MEASURED, ROUTER, commitUrl, nanoseconds, thousands } from '../src/data/tupik-measurements.js';
import { ROUTER_LIMIT_NS } from '../src/components/benchmarks/sections.js';
import { timesAsMuch } from '../src/lib/benchmark-charts.js';
import { bilingual } from '../src/lib/numbers.js';
import { SITE_CSS, siteCssHref } from '../src/lib/site-assets.js';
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
    expect(html).toContain('<title>Tupik benchmarks: builds, HTTP and router, measured</title>');
    expect(html).toContain('data-title-pt="Benchmarks do Tupik: builds, HTTP e roteador, medidos"');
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
    for (const text of ['783', '747', '130,644', '130.644', '2,849', '2.607', '165,247', '6,819', '4.984', '1,849,974', '1.849.974', '572,316', '672.680']) {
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
      const kB = [result.bytes.html, result.bytes.css, result.bytes.js, result.bytes.other, result.bytes.total].map((bytes) => (bytes / 1000).toFixed(1));
      expect(reference, result.label).toMatch(
        new RegExp(`\\| ${result.label.replace('.', '\\.')} \\| ${result.buildMs.join(' \\| ')} \\| ${result.pages} \\| \\d+ \\| ${kB.join(' \\| ').replaceAll('.', '\\.')} \\|`),
      );
      const ranges = result.buildRangeMs.map(({ min, max }) => `${min} to ${max}`);
      expect(reference, result.label).toContain(`| ${result.label} | ${ranges.join(' | ')} |`);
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

  it('loads its stylesheet with a content hash, served as a CSS file', async () => {
    const html = await (await get('/benchmarks/')).text();
    const href = siteCssHref('benchmarks.css');
    expect(href).toMatch(/^\/assets\/site\/benchmarks\.css\?v=[0-9a-f]{8}$/);
    expect(html).toContain(`href="${href}"`);
    expect(html).toContain('/assets/site/metrics.css');
    expect(SITE_CSS['benchmarks.css']?.body.length ?? 0).toBeGreaterThan(0);
  });
});

/** The part of the page from an element with this id to the next panel. */
function panel(html: string, id: string): string {
  const start = html.indexOf(`<section class="downloads-panel" id="${id}"`);
  expect(start, id).toBeGreaterThanOrEqual(0);
  const end = html.indexOf('<section class="downloads-panel"', start + 1);
  return html.slice(start, end === -1 ? html.indexOf('</main>', start) : end);
}

/** One chart: its bars as drawn, by row id. */
function bars(html: string, chart: string): ReadonlyMap<string, { bar: number; from?: number; to?: number }> {
  const start = html.indexOf(`data-chart="${chart}"`);
  expect(start, chart).toBeGreaterThanOrEqual(0);
  const body = html.slice(start, html.indexOf('</ul>', start));
  return new Map(
    body.split('<li ').slice(1).map((row) => {
      const number = (name: string) => {
        const value = new RegExp(`--${name}: ([\\d.]+)%`).exec(row)?.[1];
        return value === undefined ? undefined : Number(value);
      };
      const [from, to] = [number('from'), number('to')];
      return [/data-row="([^"]+)"/.exec(row)?.[1] ?? '', { bar: number('bar') ?? Number.NaN, ...(from === undefined ? {} : { from }), ...(to === undefined ? {} : { to }) }] as const;
    }),
  );
}

describe('benchmark data', () => {
  it('is internally consistent: totals add up and the published run is inside its range', () => {
    expect(BENCHMARK.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(BENCHMARK.node).toMatch(/^v\d+\.\d+\.\d+$/);
    for (const result of BENCHMARK_RESULTS) {
      const { html, css, js, other, total } = result.bytes;
      expect(html + css + js + other, result.label).toBe(total);
      expect(result.pages, result.label).toBe(BENCHMARK.pages);
      expect(result.buildMs).toHaveLength(BENCHMARK.runs);
      expect(result.buildRangeMs).toHaveLength(BENCHMARK.runs);
      result.buildMs.forEach((ms, run) => {
        const range = result.buildRangeMs[run];
        expect(Number.isInteger(ms) && ms > 0, `${result.label} ${ms}`).toBe(true);
        expect(range?.min, result.label).toBeLessThanOrEqual(ms);
        expect(range?.max, result.label).toBeGreaterThanOrEqual(ms);
      });
      for (const { version } of result.versions) expect(version).toMatch(/^\d+\.\d+\.\d+$/);
    }
  });

  it('names versions that were released', () => {
    for (const { name, version } of BENCHMARK.tupik) {
      const changelog = readFileSync(new URL(`../../../packages/${name.replace('@tupik/', '')}/CHANGELOG.md`, import.meta.url), 'utf8');
      expect(changelog, name).toContain(`\n## ${version}\n`);
    }
  });

  it('uses the versions pinned in the fixtures of the other tools', () => {
    for (const result of BENCHMARK_RESULTS.filter((entry) => entry.id !== 'tupik')) {
      const manifest = JSON.parse(readFileSync(new URL(`../../../benchmarks/pages-bench/fixtures/${result.id}/package.json`, import.meta.url), 'utf8')) as {
        dependencies?: Record<string, string>;
        devDependencies?: Record<string, string>;
      };
      const pinned = { ...manifest.devDependencies, ...manifest.dependencies };
      for (const { name, version } of result.versions) expect(pinned[name], name).toBe(version);
    }
  });
});

describe('benchmarks page layout', () => {
  it('links every section from the top, and every link inside the page has a target', async () => {
    const html = await (await get('/benchmarks/')).text();
    const nav = /<nav class="bench-jump"[\s\S]*?<\/nav>/.exec(html)?.[0] ?? '';
    expect([...nav.matchAll(/href="#([^"]+)"/g)].map((match) => match[1])).toEqual(['build', 'http', 'router', 'method', 'reproduce']);
    expect(nav).toMatch(/aria-label="[^"]+"/);
    expect(nav).toMatch(/data-aria-pt="[^"]+"/);
    const main = html.slice(html.indexOf('<main'), html.indexOf('</main>'));
    const ids = [...html.matchAll(/ id="([^"]+)"/g)].map((match) => match[1]);
    expect(new Set(ids).size).toBe(ids.length);
    for (const [, target] of main.matchAll(/href="#([^"]+)"/g)) expect(ids).toContain(target);
    for (const [, target] of main.matchAll(/aria-labelledby="([^"]+)"/g)) expect(ids).toContain(target);
  });

  it('goes down the headings without skipping a level', async () => {
    const html = await (await get('/benchmarks/')).text();
    const main = html.slice(html.indexOf('<main'), html.indexOf('</main>'));
    const levels = [...main.matchAll(/<h([1-6])[ >]/g)].map((match) => Number(match[1]));
    expect(levels[0]).toBe(1);
    expect(levels.filter((level) => level === 1)).toHaveLength(1);
    levels.forEach((level, index) => expect(level - (levels[index - 1] ?? level)).toBeLessThanOrEqual(1));
  });

  it('says in words which way each metric improves', async () => {
    const html = await (await get('/benchmarks/')).text();
    const direction = (chart: string) => /data-direction="(\w+)"/.exec(html.slice(html.indexOf(`data-chart="${chart}"`)))?.[1];
    for (const chart of ['cold', 'cached', 'output', 'router']) expect(direction(chart), chart).toBe('lower');
    for (const chart of ['get', 'post']) expect(direction(chart), chart).toBe('higher');
    for (const text of ['lower is better', 'menor é melhor', 'higher is better', 'maior é melhor']) expect(html).toContain(text);
  });

  it('gives the table a header for every column and row, one column per tool', async () => {
    const html = await (await get('/benchmarks/')).text();
    const table = /<table[\s\S]*?<\/table>/.exec(html)?.[0] ?? '';
    expect(table.match(/scope="col"/g)).toHaveLength(1 + BENCHMARK_RESULTS.length);
    const rows = table.split('<tr').slice(2).filter((row) => !row.includes('scope="rowgroup"'));
    expect(rows).toHaveLength(8);
    for (const row of rows) {
      expect(row.match(/scope="row"/g)).toHaveLength(1);
      expect(row.match(/<td/g)).toHaveLength(BENCHMARK_RESULTS.length);
    }
    expect(html).toMatch(/role="region" aria-labelledby="benchmarks-table-title" tabindex="0"/);
  });
});

describe('benchmarks charts', () => {
  it('draws the build bars from zero, in proportion to the published times and sizes', async () => {
    const html = await (await get('/benchmarks/')).text();
    for (const [chart, run] of [['cold', 0], ['cached', 1]] as const) {
      const drawn = bars(html, chart);
      const max = Math.max(...BENCHMARK_RESULTS.map((result) => result.buildRangeMs[run]?.max ?? 0));
      for (const result of BENCHMARK_RESULTS) {
        const row = drawn.get(result.id);
        expect(row?.bar, `${chart} ${result.id}`).toBeCloseTo(((result.buildMs[run] ?? 0) / max) * 100, 0);
        expect(row?.from).toBeLessThanOrEqual(row?.bar ?? 0);
        expect(row?.to).toBeGreaterThanOrEqual(row?.bar ?? 0);
        expect(row?.to).toBeLessThanOrEqual(100);
      }
    }
    const output = bars(html, 'output');
    const largest = Math.max(...BENCHMARK_RESULTS.map((result) => result.bytes.total));
    for (const result of BENCHMARK_RESULTS) expect(output.get(result.id)?.bar).toBeCloseTo((result.bytes.total / largest) * 100, 0);
  });

  it('hides the drawing from assistive technology and writes every value as text', async () => {
    const html = await (await get('/benchmarks/')).text();
    const tracks = html.match(/<span class="bench-chart__track"[^>]*>/g) ?? [];
    expect(tracks).toHaveLength(3 * 3 + 3 * 2 + 3);
    for (const track of tracks) expect(track).toContain('aria-hidden="true"');
    const bandTracks = html.match(/<span class="bench-chart__band-track"[^>]*>/g) ?? [];
    expect(bandTracks).toHaveLength(3 * 2 + 3 * 2 + 2);
    for (const track of bandTracks) expect(track).toContain('aria-hidden="true"');
    // The band lives in its own lane under the bar and avoids the legacy `.bench-chart__range` class from older caches.
    expect(html).not.toContain('bench-chart__range');
    expect(html).not.toMatch(/<span class="bench-chart__track"[^>]*><span class="bench-chart__fill"[^>]*><\/span><span class="bench-chart__band"/);
    // Reading order inside every row: label, value, bar track, then optional band track.
    for (const row of html.matchAll(/<li class="bench-chart__row"[\s\S]*?<\/li>/g)) {
      const markup = row[0];
      const positions = ['bench-chart__label', 'bench-chart__value', 'bench-chart__track'].map((name) => markup.indexOf(name));
      expect(positions[0]).toBeLessThan(positions[1] ?? -1);
      expect(positions[1]).toBeLessThan(positions[2] ?? -1);
      const bandPos = markup.indexOf('bench-chart__band-track');
      if (bandPos !== -1) {
        expect(positions[2]).toBeLessThan(bandPos);
        expect(markup.indexOf('class="bench-chart__band"')).toBeGreaterThan(bandPos);
      }
    }
    const http = panel(html, 'http');
    for (const driver of [DRIVERS.node, DRIVERS.workers4, DRIVERS.uws]) {
      for (const result of [driver.get, driver.post]) {
        expect(http).toContain(`<strong><span lang="en">${thousands(result.reqPerSec).en} req/s</span><span lang="pt-BR">${thousands(result.reqPerSec).pt} req/s</span></strong>`);
        expect(http).toContain(`p99 ${result.p99} ms`);
      }
    }
  });

  it('ends the router scale at the limit of the CI gate', async () => {
    const budgets = JSON.parse(readFileSync(new URL('../../../benchmarks/budgets.json', import.meta.url), 'utf8')) as { router: { matchP99MaxNs: number } };
    expect(ROUTER_LIMIT_NS).toBe(budgets.router.matchP99MaxNs);
    const html = await (await get('/benchmarks/')).text();
    const router = bars(html, 'router');
    expect(router.get('gate')?.bar).toBeCloseTo((ROUTER.gateWorst / ROUTER_LIMIT_NS) * 100, 0);
    expect(router.get('mixed')?.bar).toBeCloseTo((ROUTER.mixed.max / ROUTER_LIMIT_NS) * 100, 0);
    expect(panel(html, 'router')).toContain(nanoseconds(ROUTER.gateWorst).pt);
  });
});

describe('honesty of the benchmarks page', () => {
  it('states a verdict that the data supports, with ratios cut and not rounded up', async () => {
    const [tupik, astro, next] = ['tupik', 'astro', 'next'].map((id) => BENCHMARK_RESULTS.find((result) => result.id === id)?.buildMs[0] ?? Number.NaN);
    if (tupik === undefined || astro === undefined || next === undefined) throw new Error('a tool is missing');
    // The sentence and the cards put Tupik ahead: if a new run says otherwise, the text has to be rewritten.
    expect(tupik).toBeLessThan(Math.min(astro, next));
    const total = BENCHMARK_RESULTS.map((result) => result.bytes.total);
    expect(Math.min(...total)).toBe(total[0]);
    const html = await (await get('/benchmarks/')).text();
    const verdict = html.slice(html.indexOf('data-verdict'), html.indexOf('</p>', html.indexOf('data-verdict')));
    for (const other of [astro, next]) {
      expect(verdict).toContain(`${timesAsMuch(other, tupik)} times`);
      expect(timesAsMuch(other, tupik)).toBeLessThanOrEqual(other / tupik);
    }
    expect(verdict).toContain('order of magnitude');
    expect(verdict).toContain('ordem de grandeza');
  });

  it('publishes the conditions of the run and what it does not measure', async () => {
    const method = panel(await (await get('/benchmarks/')).text(), 'method');
    for (const text of [BENCHMARK.date, BENCHMARK.node, BENCHMARK.platform, BENCHMARK.cpu, BENCHMARK.disk, BENCHMARK.load.en, BENCHMARK.load.pt]) expect(method).toContain(text);
    expect(method).toContain('What this does not measure');
    expect(method).toContain('O que isto não mede');
  });

  it('puts the version, the commit and the machine next to the HTTP and router numbers', async () => {
    const html = await (await get('/benchmarks/')).text();
    for (const id of ['http', 'router']) {
      const section = panel(html, id);
      for (const text of [`Tupik ${MEASURED.version}`, MEASURED.commit, MEASURED.date, MEASURED.node, MEASURED.cpu, `href="${commitUrl}"`]) expect(section, id).toContain(text);
    }
    expect(panel(html, 'http')).toContain('No other framework is in this measurement');
  });

  it('says when the numbers are older than the current release, and only then', async () => {
    const html = await (await get('/benchmarks/')).text();
    const core = BENCHMARK.tupik.find((item) => item.name === '@tupik/core')?.version;
    for (const [id, measured] of [['build', core], ['http', MEASURED.version], ['router', MEASURED.version]] as const) {
      const section = panel(html, id);
      if (measured === VERSION) expect(section, id).not.toContain('data-outdated');
      else {
        expect(section, id).toContain(`data-outdated="${measured}"`);
        expect(section, id).toContain(`The current release is ${VERSION}`);
        expect(section, id).toContain(`A versão atual é a ${VERSION}`);
      }
    }
  });

  it('shows only commands that exist in the repository', async () => {
    const section = panel(await (await get('/benchmarks/')).text(), 'reproduce');
    const { scripts } = JSON.parse(readFileSync(new URL('../../../package.json', import.meta.url), 'utf8')) as { scripts: Record<string, string> };
    const commands = [...section.matchAll(/<dt><code>pnpm ([^<]+)<\/code>/g)].map((match) => match[1] ?? '');
    expect(commands).toEqual(['bench:pages', 'bench:drivers', 'bench:ci', 'bench']);
    for (const command of commands) expect(scripts[command], command).toBeDefined();
    expect(section).toContain('data-code-copy');
    // The `//` of the address is not a comment.
    expect(section).toContain(`git clone ${REPO_URL}.git`);
    expect(section).not.toContain('tok-comment');
  });
});

describe('benchmarks stylesheet', () => {
  const css = (file: string) => String(SITE_CSS[file]?.body).replace(/\/\*[\s\S]*?\*\//g, '');

  it('aligns the numbers to the right: the class has to win over `.downloads-table td`', () => {
    expect(css('metrics.css')).toMatch(/\.downloads-table \.downloads-table__num \{\s*text-align: right;/);
  });

  it('lets the table fit a phone and has no motion to turn off', () => {
    expect(css('benchmarks.css')).toMatch(/\.benchmarks-table \{\s*min-width: 0;/);
    expect(css('benchmarks.css')).not.toMatch(/animation|transition/);
    expect(css('benchmarks.css')).toContain('forced-colors: active');
  });

  it('confines every bar and repetition band inside its own row and card, with no stale class collision', () => {
    const sheet = css('benchmarks.css');
    expect(sheet).not.toContain('bench-chart__range');
    expect(sheet).toMatch(/\.bench-chart \{[^}]*position: relative;[^}]*min-width: 0;[^}]*overflow: hidden;/);
    expect(sheet).toMatch(/\.bench-chart__row \{[^}]*position: relative;[^}]*min-width: 0;/);
    expect(sheet).toMatch(/\.bench-chart__label \{[^}]*grid-row: 1;[^}]*grid-column: 1;/);
    expect(sheet).toMatch(/\.bench-chart__value \{[^}]*grid-row: 1;[^}]*grid-column: 2;/);
    expect(sheet).toMatch(/\.bench-chart__track \{[^}]*position: relative;[^}]*grid-row: 2;[^}]*overflow: hidden;/);
    expect(sheet).toMatch(/\.bench-chart__band-track \{[^}]*position: relative;[^}]*grid-row: 3;[^}]*overflow: hidden;/);
    const bandRule = /\.bench-chart__band \{[^}]*\}/.exec(sheet)?.[0] ?? '';
    expect(bandRule).not.toContain('box-shadow');
    expect(bandRule).toContain('left: clamp(0%, var(--from), calc(100% - 4px));');
    expect(bandRule).toContain('max-width: calc(100% - clamp(0%, var(--from), calc(100% - 4px)));');
    expect(bandRule).toContain('border-inline:');
    expect(bandRule).toContain('color-mix(in oklch,');
    expect(sheet).toMatch(/\.bench-chart__row\[data-highlight='true'\] \.bench-chart__band \{[^}]*color-mix\(in oklch,/);
    expect(sheet).toMatch(/@media \(max-width: 30rem\) \{[\s\S]*?\.bench-chart__value \{[^}]*grid-row: 2;/);
    const forced = /@media \(forced-colors: active\) \{[\s\S]*?\}\s*$/.exec(sheet)?.[0] ?? '';
    expect(forced).toMatch(/\.bench-chart__band,[\s\S]*?background: CanvasText;/);
    expect(forced).not.toMatch(/\.bench-chart__band[^{]*\{[^}]*background: Highlight;/);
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

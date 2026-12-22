import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { PageAssets } from '@tupik/pages';
import { measured } from '../src/data/framework.js';
import { homeFacts } from '../src/data/home.js';
import { packageLandings } from '../src/data/package-pages/index.js';
import { REPO_URL } from '../src/data/site.js';
import { DRIVERS, MEASURED, ROUTER, SIZES, commitUrl, kilobytes, measuredOn, percentMore, thousands } from '../src/data/tupik-measurements.js';
import { createSite } from '../src/site.js';
import layout from '../src/pages/_layout.js';
import notFoundPage from '../src/pages/_404.js';
import docsLayout from '../src/pages/docs/_layout.js';
import guidePage from '../src/pages/docs/[slug].js';
import nodePage from '../src/pages/docs/node.js';
import routerPage from '../src/pages/docs/router.js';
import frameworkPage from '../src/pages/framework/index.js';
import packagePage from '../src/pages/packages/[slug].js';

const PAGES = {
  '/pages/framework/index.tsx': frameworkPage,
  '/pages/packages/[slug].tsx': packagePage,
  '/pages/docs/node.tsx': nodePage,
  '/pages/docs/router.tsx': routerPage,
  '/pages/docs/[slug].tsx': guidePage,
  '/pages/docs/_layout.tsx': docsLayout,
  '/pages/_layout.tsx': layout,
  '/pages/_404.tsx': notFoundPage,
} as const;

const NO_ASSETS: PageAssets = {};

async function html(path: string): Promise<string> {
  const res = await createSite(PAGES, NO_ASSETS).fetch(new Request(`http://localhost${path}`, { headers: { accept: 'text/html' } }));
  expect(res.status, path).toBe(200);
  return res.text();
}

const readme = (name: string) => readFileSync(new URL(`../../../packages/${name}/README.md`, import.meta.url), 'utf8');
const landing = (slug: string) => packageLandings.find((entry) => entry.slug === slug);

describe('published measurements of Tupik', () => {
  it('name a released version, a commit that exists and a date', () => {
    expect(MEASURED.version).toMatch(/^\d+\.\d+\.\d+$/);
    // Never `unknown` or `-dirty`, which the benchmarks print when they cannot name the code.
    expect(MEASURED.commit).toMatch(/^[0-9a-f]{7,40}$/);
    expect(MEASURED.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(measuredOn).toBe(`Tupik ${MEASURED.version} · commit ${MEASURED.commit} · Node ${MEASURED.node} · ${MEASURED.date}`);
    expect(commitUrl).toBe(`${REPO_URL}/commit/${MEASURED.commit}`);
    // Every package named had that version when it was measured: its CHANGELOG has the entry.
    for (const name of MEASURED.packages) {
      const changelog = readFileSync(new URL(`../../../packages/${name.replace('@tupik/', '')}/CHANGELOG.md`, import.meta.url), 'utf8');
      expect(changelog, name).toContain(`\n## ${MEASURED.version}\n`);
    }
  });

  it('format numbers in both languages', () => {
    expect(thousands(28221)).toEqual({ en: '28.2k', pt: '28,2 mil' });
    expect(kilobytes(18575)).toEqual({ en: '18.6 kB', pt: '18,6 kB' });
    expect(percentMore({ reqPerSec: 150, min: 0, max: 0, p99: 0 }, { reqPerSec: 100, min: 0, max: 0, p99: 0 })).toBe(50);
  });

  it('stay inside the range of their own rounds and under the published limits', () => {
    for (const driver of [DRIVERS.node, DRIVERS.workers4, DRIVERS.uws]) {
      for (const result of [driver.get, driver.post]) {
        expect(result.reqPerSec).toBeGreaterThanOrEqual(result.min);
        expect(result.reqPerSec).toBeLessThanOrEqual(result.max);
      }
    }
    const budgets = JSON.parse(readFileSync(new URL('../../../benchmarks/budgets.json', import.meta.url), 'utf8')) as {
      core: { maxGzipBytes: number };
      router: { matchP99MaxNs: number };
    };
    expect(SIZES.coreGzipLimit).toBe(budgets.core.maxGzipBytes);
    expect(SIZES.coreGzip).toBeLessThanOrEqual(budgets.core.maxGzipBytes);
    expect(ROUTER.gateWorst).toBeLessThanOrEqual(budgets.router.matchP99MaxNs);
    // The router section says that the mixed suite is under the 150 ns target.
    expect(ROUTER.mixed.max).toBeLessThan(150);
  });

  it('carry the version in the condition of every measured fact, in both languages', () => {
    const conditions = [
      ...measured.map((fact) => fact.condition),
      ...['uws', 'core', 'client', 'schema'].flatMap((slug) => landing(slug)?.facts.flatMap((fact) => fact.condition ?? []) ?? []),
    ];
    expect(conditions.length).toBe(measured.length + 5);
    for (const condition of conditions) {
      expect(condition?.en).toContain(measuredOn);
      expect(condition?.pt).toContain(measuredOn);
    }
    expect(homeFacts.filter((fact) => fact.condition?.en.includes(measuredOn)).length).toBe(4);
  });

  it('show the version, the commit and the date on every page that publishes them', async () => {
    for (const path of ['/framework/', '/packages/uws/', '/docs/node/', '/docs/router/', '/docs/performance/', '/docs/password/', '/docs/audit/', '/docs/security-testing/']) {
      const page = await html(path);
      expect(page, path).toContain(MEASURED.version);
      expect(page, path).toContain(MEASURED.commit);
      expect(page, path).toContain(MEASURED.date);
    }
    for (const path of ['/docs/node/', '/docs/router/', '/docs/performance/']) expect(await html(path), path).toContain(`href="${commitUrl}"`);
  });

  it('put the same numbers on the pages, in both languages', async () => {
    const pages = { '/framework/': [DRIVERS.node.post, DRIVERS.workers4.get], '/docs/node/': [DRIVERS.node.get, DRIVERS.workers4.post], '/docs/performance/': [DRIVERS.node.get, DRIVERS.workers4.get], '/packages/uws/': [DRIVERS.uws.get, DRIVERS.uws.post] };
    for (const [path, results] of Object.entries(pages)) {
      const page = await html(path);
      for (const result of results) {
        const text = thousands(result.reqPerSec);
        expect(page, path).toContain(text.en);
        expect(page, path).toContain(text.pt);
      }
    }
    // Spelled out: a typo in the data file must not pass by formatting itself.
    const router = await html('/docs/router/');
    for (const text of ['82.9 ns', '82,9 ns', '49.6 ns to 64.2 ns', '112,6 ns a 134,9 ns']) expect(router).toContain(text);
    const uws = await html('/packages/uws/');
    for (const text of ['53.3k', '53,3 mil', '22.2k', '28,3 mil', '15.9k']) expect(uws).toContain(text);
  });

  it('match the README of @tupik/uws and @tupik/password', () => {
    const uws = readme('uws');
    for (const text of [MEASURED.version, MEASURED.commit, MEASURED.date, MEASURED.node]) {
      expect(uws).toContain(text);
      expect(readme('password')).toContain(text);
    }
    for (const [route, key] of [['GET /json', 'get'], ['POST /echo', 'post']] as const) {
      const cell = ({ reqPerSec, p99 }: { readonly reqPerSec: number; readonly p99: number }) => `${thousands(reqPerSec).en} req/s, p99 ${p99} ms`;
      expect(uws).toContain(`| \`${route}\` | ${cell(DRIVERS.node[key])} | ${cell(DRIVERS.uws[key])} |`);
    }
  });
});

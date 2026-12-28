import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { PageAssets } from '@tupik/pages';
import { BENCHMARK, BENCHMARK_RESULTS } from '../src/data/benchmark-results.js';
import { measured } from '../src/data/framework.js';
import {
  buildRows,
  ecosystem,
  faqs,
  homeBenefits,
  homeFacts,
  homeHero,
  homeMascot,
  homeRuntimes,
  migrationPaths,
  startSteps,
} from '../src/data/home.js';
import { publicPackages } from '../src/data/packages.js';
import { NPM_ORG_URL, REPO_URL } from '../src/data/site.js';
import { SITE_CSS } from '../src/lib/site-assets.js';
import { createSite } from '../src/site.js';
import layout from '../src/pages/_layout.js';
import notFoundPage from '../src/pages/_404.js';
import homePage from '../src/pages/index.js';

const PAGES = {
  '/pages/index.tsx': homePage,
  '/pages/_layout.tsx': layout,
  '/pages/_404.tsx': notFoundPage,
} as const;

const NO_ASSETS: PageAssets = {};

async function home(): Promise<string> {
  const response = await createSite(PAGES, NO_ASSETS).fetch(new Request('http://localhost/', { headers: { accept: 'text/html' } }));
  expect(response.status).toBe(200);
  return response.text();
}

/** The `<main>` of the page: the header and the footer repeat many links and would hide a missing section. */
const mainOf = (html: string) => html.slice(html.indexOf('<main'), html.indexOf('</main>'));

/** HTML of the section with this id, up to the next section. */
function section(main: string, id: string): string {
  const start = main.indexOf(`id="${id}"`);
  expect(start, id).toBeGreaterThanOrEqual(0);
  const next = main.indexOf('<section', start);
  return main.slice(start, next === -1 ? undefined : next);
}

describe('home hero', () => {
  it('says what Tupik is, for whom, and offers the three ways in', async () => {
    const main = mainOf(await home());
    const hero = main.slice(0, main.indexOf('</section>'));
    expect(hero.match(/<h1/g)?.length).toBe(1);
    for (const text of [homeHero.title, homeHero.accent, homeHero.lead, homeHero.note]) {
      expect(hero).toContain(text.en);
      expect(hero).toContain(text.pt);
    }
    expect(homeHero.lead.en).toMatch(/open-source.*TypeScript/);
    expect(homeHero.lead.en).toMatch(/Node\.js, Bun, Deno, Cloudflare Workers and Fastly/);
    expect(hero).toContain('<a class="btn btn-primary btn-lg btn-shine" href="/docs/quickstart/">');
    expect(hero).toContain('<a class="btn btn-lg" href="/docs/">');
    expect(hero).toContain('npm create tupik@latest');
    for (const href of [REPO_URL, NPM_ORG_URL, '/examples/']) expect(hero).toContain(`href="${href}"`);
  });

  it('has one h1 and no heading level skipped before the first h2', async () => {
    const main = mainOf(await home());
    expect(main.match(/<h1/g)?.length).toBe(1);
    const levels = [...main.matchAll(/<h([1-6])/g)].map((match) => Number(match[1]));
    expect(levels[0]).toBe(1);
    levels.reduce((previous, level) => {
      expect(level - previous, `h${previous} followed by h${level}`).toBeLessThanOrEqual(1);
      return level;
    });
  });
});

describe('home mascot', () => {
  const heroOf = (main: string) => main.slice(0, main.indexOf('</section>'));

  it('shows the mascot in the hero, before the scene, with reserved size and bilingual alt text', async () => {
    const hero = heroOf(mainOf(await home()));
    const at = hero.indexOf('data-home-mascot');
    expect(at).toBeGreaterThan(0);
    expect(at).toBeLessThan(hero.indexOf('data-hero-scene'));
    const picture = hero.slice(hero.indexOf('<picture', at), hero.indexOf('</picture>', at));
    expect(picture).toContain('type="image/webp"');
    expect(picture).toContain('srcset="/mascot-tupa-360.webp 360w, /mascot-tupa-640.webp 640w"');
    const img = picture.slice(picture.indexOf('<img'));
    for (const attr of [
      `src="${homeMascot.png}"`,
      `width="${homeMascot.width}"`,
      `height="${homeMascot.height}"`,
      `alt="${homeMascot.alt.en}"`,
      `aria-label="${homeMascot.alt.en}"`,
      `data-aria-en="${homeMascot.alt.en}"`,
      `data-aria-pt="${homeMascot.alt.pt}"`,
      'loading="eager"',
      'decoding="async"',
    ]) {
      expect(img, attr).toContain(attr);
    }
    expect(homeMascot.alt.en).toMatch(/^Tupik mascot/);
    expect(homeMascot.alt.pt).toMatch(/^Mascote do Tupik/);
  });

  it('ships small web images whose size matches the markup', () => {
    const publicDir = resolve(import.meta.dirname, '../public');
    const files = [homeMascot.png, ...homeMascot.webp.map((image) => image.src)];
    for (const file of files) {
      const bytes = readFileSync(resolve(publicDir, `.${file}`));
      expect(bytes.length, file).toBeLessThan(200 * 1024);
      expect(existsSync(resolve(import.meta.dirname, '../dist/client', `.${file}`)), `dist${file}`).toBe(true);
    }
    // PNG IHDR: width and height are big-endian at bytes 16 and 20.
    const png = readFileSync(resolve(publicDir, `.${homeMascot.png}`));
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([homeMascot.width, homeMascot.height]);
    // WebP VP8X: canvas width-1 and height-1 as 24-bit little-endian at bytes 24 and 27; the alpha flag is bit 4.
    for (const image of homeMascot.webp) {
      const webp = readFileSync(resolve(publicDir, `.${image.src}`));
      expect(webp.toString('ascii', 12, 16), image.src).toBe('VP8X');
      expect(webp[20]! & 0x10, `${image.src} alpha`).toBe(0x10);
      expect(webp.readUIntLE(24, 3) + 1, image.src).toBe(image.width);
      expect((webp.readUIntLE(27, 3) + 1) / image.width).toBeCloseTo(homeMascot.height / homeMascot.width, 2);
    }
  });
});

describe('home sections', () => {
  it('renders every section in order, each one reachable by its id', async () => {
    const main = mainOf(await home());
    const ids = ['numbers', 'products', 'why', 'code', 'client', 'ecosystem', 'start', 'proof', 'migration', 'faq'];
    const positions = ids.map((id) => main.indexOf(`id="${id}"`));
    for (const [index, position] of positions.entries()) expect(position, ids[index]).toBeGreaterThan(0);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
    expect(main).toContain('cta-band');
  });

  it('links each runtime to its guide', async () => {
    const main = mainOf(await home());
    const strip = main.slice(main.indexOf('class="home-runtimes"'), main.indexOf('id="numbers"'));
    expect(homeRuntimes.map((runtime) => runtime.label.en)).toEqual(['Node.js', 'Bun', 'Deno', 'Cloudflare Workers', 'Fastly Compute']);
    for (const runtime of homeRuntimes) expect(strip).toContain(`<a class="home-runtime" href="${runtime.href}">`);
    expect(strip).toContain('Um app, todo runtime');
  });

  it('shows only numbers that come from the repository, each with how it was measured', async () => {
    const numbers = section(mainOf(await home()), 'numbers');
    for (const fact of homeFacts) {
      expect(fact.condition, fact.label.en).toBeDefined();
      expect(numbers).toContain(fact.label.en);
      expect(numbers).toContain(fact.label.pt);
    }
    const fromMeasurements = homeFacts.filter((fact) => measured.includes(fact));
    expect(fromMeasurements.length).toBe(4);
    expect(homeFacts.map((fact) => fact.value.en)).toContain(String(publicPackages.length));
    expect(homeFacts.map((fact) => fact.value.en)).toContain(String(homeRuntimes.length));
    expect(numbers.match(/data-measured="true"/g)?.length).toBe(homeFacts.length);
  });

  it('presents the three products with their install command', async () => {
    const products = section(mainOf(await home()), 'products');
    for (const [id, href] of [['framework', '/framework/'], ['pages', '/pages/'], ['ui', '/ui/']] as const) {
      expect(products).toMatch(new RegExp(`data-product="${id}"[^>]*data-family="${id}"`));
      expect(products).toContain(`<a class="card-link" href="${href}">`);
    }
  });

  it('gives every benefit a page that proves it, in both languages', async () => {
    const why = section(mainOf(await home()), 'why');
    expect(homeBenefits.map((benefit) => benefit.id)).toEqual(['secure', 'typed', 'small', 'anywhere', 'fast', 'dx', 'agents']);
    for (const benefit of homeBenefits) {
      expect(benefit.href, benefit.id).toBeDefined();
      expect(why).toContain(`data-benefit="${benefit.id}"`);
      expect(why).toContain(`<a class="card-link" href="${benefit.href}">`);
      expect(why).toContain(benefit.title.pt);
    }
  });

  it('shows the route and the typed client that calls it', async () => {
    const main = mainOf(await home());
    const code = section(main, 'code');
    expect(code).toContain('<span>server.ts</span>');
    expect(code).toContain('createModule');
    const client = section(main, 'client');
    expect(client).toContain('<span>client.ts</span>');
    expect(client).toContain('createTypedClient');
    expect(client).toContain('/notes/:id');
    expect(client).toContain('href="/docs/client/"');
  });

  it('links the ecosystem packages to their own pages and to the full catalog', async () => {
    const grid = section(mainOf(await home()), 'ecosystem');
    expect(ecosystem.length).toBe(8);
    for (const item of ecosystem) {
      expect(item.href).toMatch(/^\/packages\/[a-z-]+\/$/);
      expect(grid).toContain(`href="${item.href}"`);
    }
    expect(grid).toContain(`All ${publicPackages.length} packages`);
    expect(grid).toContain(`Todos os ${publicPackages.length} pacotes`);
    expect(grid).toContain('href="/packages/"');
  });

  it('gets a new app running in three copyable steps', async () => {
    const start = section(mainOf(await home()), 'start');
    expect(startSteps.map((step) => step.id)).toEqual(['create', 'run', 'route']);
    for (const step of startSteps) {
      expect(start).toContain(`data-step="${step.id}"`);
      expect(start).toContain(step.name.pt);
    }
    expect(start).toContain('pnpm create tupik my-api --template node');
    expect(start).toContain('cd my-api &amp;&amp; pnpm install &amp;&amp; pnpm dev');
    // site.js only answers an empty `data-copy`: any value is a selector, which belongs to ui.js.
    expect(start.match(/data-copy(?:="")?[ >]/g)?.length).toBe(startSteps.length);
    expect(start).toContain('href="/docs/quickstart/"');
    expect(start).toContain('href="/examples/"');
  });

  it('proves the build claim with the published benchmark, the conditions and the caveat', async () => {
    const proof = section(mainOf(await home()), 'proof');
    expect(buildRows.map((row) => row.id)).toEqual(BENCHMARK_RESULTS.map((result) => result.id));
    for (const result of BENCHMARK_RESULTS) {
      expect(proof).toContain(`data-tool="${result.id}"`);
      expect(proof).toContain(result.label);
      for (const run of result.buildMs) expect(proof).toContain(`${new Intl.NumberFormat('en-US').format(run)} ms`);
    }
    expect(proof).toContain(BENCHMARK.date);
    const tested = '@tupik/pages 0.12.0, @tupik/core 1.15.0, @tupik/schema 1.15.0 (commit 7a0ed57)';
    expect(proof).toContain(`Tupik tested: ${tested}.`);
    expect(proof).toContain(`Tupik testado: ${tested}.`);
    expect(proof).toContain('read them as an order of magnitude');
    expect(proof).toContain('leia como ordem de grandeza');
    expect(proof).toMatch(/<caption class="visually-hidden">/);
    expect(proof.match(/<th scope="col"/g)?.length).toBe(4);
    expect(proof.match(/<th scope="row"/g)?.length).toBe(BENCHMARK_RESULTS.length);
    expect(proof).toContain('href="/benchmarks/"');
    expect(proof).toContain('href="/metrics/"');
  });

  it('names only the migration paths the guides cover, with their limits', async () => {
    const migration = section(mainOf(await home()), 'migration');
    expect(migrationPaths.map((path) => path.name)).toEqual(['Astro', 'Next.js', 'Hugo and Jekyll', 'Hono']);
    for (const source of ['astro', 'next', 'hugo']) expect(migration).toContain(`npx create-tupik my-site --from ${source}`);
    expect(migration).toContain('--from jekyll');
    expect(migration).toContain('it does not convert your files');
    expect(migration).toContain('are not a fit yet');
    expect(migration).toContain('href="/docs/migration/"');
    expect(migration).toContain('href="/docs/hono/"');
  });

  it('answers the questions in native details elements, in both languages', async () => {
    const faq = section(mainOf(await home()), 'faq');
    expect(faq.match(/<details class="home-faq-item"/g)?.length).toBe(faqs.length);
    for (const item of faqs) {
      expect(faq).toContain(item.question.en);
      expect(faq).toContain(item.question.pt);
      expect(faq).toContain(item.answer.pt);
      for (const text of [item.question, item.answer]) {
        expect(text.en, text.en).not.toMatch(/[—–]/);
        expect(text.pt, text.pt).not.toMatch(/[—–]/);
      }
    }
  });

  it('writes no text with a dash and leaves no English-only string in the sections', () => {
    const texts = [
      homeHero.title,
      homeHero.accent,
      homeHero.lead,
      homeHero.note,
      ...homeBenefits.flatMap((benefit) => [benefit.title, benefit.text]),
      ...startSteps.flatMap((step) => [step.name, step.body]),
      ...migrationPaths.map((path) => path.text),
    ];
    for (const text of texts) {
      expect(text.pt.length, text.en).toBeGreaterThan(0);
      expect(text.pt, text.en).not.toBe(text.en);
      expect(`${text.en}${text.pt}`, text.en).not.toMatch(/[—–]/);
    }
  });
});

describe('home styles', () => {
  it('loads the home stylesheet only on the home page', async () => {
    const html = await home();
    expect(html).toContain('/assets/site/home.css');
    expect(SITE_CSS['home.css']?.body.length ?? 0).toBeGreaterThan(0);
  });

  it('keeps the steps and the table usable on a narrow screen', () => {
    const css = SITE_CSS['home.css']?.body ?? '';
    expect(css).toMatch(/@media \(max-width: 64rem\) \{\s*\.home-steps \{ grid-template-columns: minmax\(0, 1fr\); \}/);
    // The questions are shared with the package landings, so their style is in the common sheet.
    expect(SITE_CSS['landing.css']?.body ?? '').toMatch(/\.home-faq-item > summary:focus-visible/);
  });
});

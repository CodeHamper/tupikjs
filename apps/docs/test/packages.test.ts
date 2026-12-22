import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import icons from '@tupik/ui-icons/json';
import type { PageAssets } from '@tupik/pages';
import { packageLandings, packagePath } from '../src/data/package-pages/index.js';
import { ogCards } from '../src/data/og.js';
import { catalogGroups } from '../src/data/package-pages/catalog.js';
import { isUnreleased, publicPackages, versionLabel, versionOf } from '../src/data/packages.js';
import { menuTexts } from '../src/data/package-pages/menu-text.js';
import { REPO_URL } from '../src/data/site.js';
import { staticPaths } from '../src/static/index.js';
import { templates as TEMPLATE_CARDS } from '../src/data/templates.js';
import { packages as uiHomePackages } from '../src/data/ui/home.js';
import { createSite } from '../src/site.js';
import layout from '../src/pages/_layout.js';
import notFoundPage from '../src/pages/_404.js';
import packagesIndex from '../src/pages/packages/index.js';
import packagePage from '../src/pages/packages/[slug].js';

const PAGES = {
  '/pages/packages/index.tsx': packagesIndex,
  '/pages/packages/[slug].tsx': packagePage,
  '/pages/_layout.tsx': layout,
  '/pages/_404.tsx': notFoundPage,
} as const;

const NO_ASSETS: PageAssets = {};

async function get(path: string) {
  return createSite(PAGES, NO_ASSETS).fetch(new Request(`http://localhost${path}`, { headers: { accept: 'text/html' } }));
}

describe('package landings', () => {
  it('lists every landing on /packages/ with its link and install command', async () => {
    const response = await get('/packages/');
    expect(response.status).toBe(200);
    const html = await response.text();
    for (const landing of packageLandings) {
      expect(html).toContain(`href="${packagePath(landing.slug)}"`);
      expect(html).toContain(landing.install);
    }
  });

  it('renders each landing with the UI layout, its CSS and a social card', async () => {
    for (const landing of packageLandings) {
      const html = await (await get(packagePath(landing.slug))).text();
      expect(html).toContain(landing.title.en);
      expect(html).toContain(landing.install);
      expect(html).toContain('/assets/site/packages.css');
      expect(html).toContain('/assets/site/landing.css');
      expect(ogCards.some((card) => card.path === packagePath(landing.slug))).toBe(true);
    }
  });

  it('groups every public package on /packages/, with the Pages and UI homes', async () => {
    const html = await (await get('/packages/')).text();
    for (const group of catalogGroups) {
      expect(group.items.length).toBeGreaterThan(0);
      expect(html).toContain(group.title.en);
    }
    const listed = catalogGroups.flatMap((group) => group.items.map((item) => item.name));
    // Every published package, plus the landings of the ones that wait for their first release.
    const waiting = packageLandings.map((landing) => landing.name).filter(isUnreleased);
    expect([...listed].sort()).toEqual([...publicPackages.map((pkg) => pkg.name), ...waiting].sort());
    expect(html).toContain('href="/pages/"');
    expect(html).toContain('href="/ui/"');
  });

  it('gives every landing unique slug, real icons and docs in the site or in its own README', () => {
    const names = new Set(icons.map((icon) => icon.name));
    expect(new Set(packageLandings.map((landing) => landing.slug)).size).toBe(packageLandings.length);
    for (const landing of packageLandings) {
      expect(names.has(landing.icon), `${landing.slug} icon ${landing.icon}`).toBe(true);
      for (const item of landing.benefits.items) expect(names.has(item.icon), `${landing.slug} ${item.id}`).toBe(true);
      const readme = `${REPO_URL}/tree/main/packages/${landing.slug}#readme`;
      expect(landing.docs.href.startsWith('/') || landing.docs.href === readme, landing.docs.href).toBe(true);
    }
  });

  it('answers 404 for a package without a landing', async () => {
    expect((await get('/packages/not-a-package/')).status).toBe(404);
  });

  it('ui-icons ships the explorer with every icon of the installed set and the comparison', async () => {
    const html = await (await get('/packages/ui-icons/')).text();
    expect(html).toContain('icon-explorer');
    expect(html).toContain(`${icons.length} stroke icons`);
    for (const icon of icons.slice(0, 5)) expect(html).toContain(`#i-${icon.name}`);
    expect(html).toContain('comparison__table');
    expect(html).toContain('@tupik/ui-icons');
  });

  it('mounts the live demo of the motion, blocks and charts landings with their own island', async () => {
    const demos = { 'ui-motion': 'motion-demo', 'ui-blocks': 'blocks-demo', 'ui-charts': 'charts-demo' } as const;
    for (const [slug, island] of Object.entries(demos)) {
      const html = await (await get(`/packages/${slug}/`)).text();
      expect(html, slug).toContain(`data-island="${island}"`);
      expect(html, slug).not.toContain('data-island="icon-explorer"');
    }
    const blocks = await (await get('/packages/ui-blocks/')).text();
    for (const file of ['heroes/hero-center.html', 'dashboard/dashboard-chart.html', 'cta/cta-band.html']) {
      expect(blocks, file).toContain(file);
    }
  });

  it('links the packages from the footer', async () => {
    const html = await (await get('/packages/ui-icons/')).text();
    expect(html).toContain('href="/packages/"');
  });

  it('shows every template on the create-tupik landing, with the filters island and the cards CSS', async () => {
    const html = await (await get('/packages/create-tupik/')).text();
    expect(html).toContain('data-island="template-filters"');
    expect(html).toContain('/assets/site/examples-cards.css');
    expect(html).toContain('/assets/site/examples.css');
    for (const template of TEMPLATE_CARDS) expect(html).toContain(`data-template-slug="${template.slug}"`);
    expect(html).toContain('href="/examples/"');
    // Os guias de deploy apontam para as âncoras da vitrine, nunca para âncoras mortas nesta página.
    expect(html).toContain('href="/examples/#deploy-');
    expect(html).not.toContain('href="#deploy-');
    expect(html).toContain('landing, blog, docs, dashboard');
  });
});

describe('@tupik/ui-native landing', () => {
  const NAME = '@tupik/ui-native';
  const PATH = '/packages/ui-native/';
  const REPO_ROOT = resolve(import.meta.dirname, '../../..');
  const landing = packageLandings.find((item) => item.name === NAME)!;

  it('renders in both languages with its install command, links and share image', async () => {
    const response = await get(PATH);
    expect(response.status).toBe(200);
    const html = await response.text();
    for (const text of [landing.title, landing.accent, landing.benefits.heading.title, landing.cta.title]) {
      expect(html).toContain(text.en.trim());
      expect(html).toContain(text.pt.trim());
    }
    expect(html).toContain('npx expo install @tupik/ui-native');
    // The guide is the call to action; the README and the AGENTS.md stay one click away.
    expect(landing.docs.href).toBe('/docs/ui-native/');
    expect(html).toContain('<a class="btn btn-primary btn-lg btn-shine" href="/docs/ui-native/">');
    expect(html).toContain(`href="${REPO_URL}/tree/main/packages/ui-native#readme"`);
    expect(html).toContain(`href="${REPO_URL}/blob/main/packages/ui-native/AGENTS.md"`);
    expect(html).toContain(`href="${REPO_URL}/tree/main/examples/ui-native-demo"`);
    expect(staticPaths()).toContain('/og/packages/ui-native.png');
    for (const island of ['icon-explorer', 'motion-demo', 'blocks-demo', 'charts-demo']) expect(html).not.toContain(`data-island="${island}"`);
  });

  it('is prerendered with the other landings', () => {
    const paths = (packagePage as unknown as { prerender: () => readonly { slug: string }[] }).prerender();
    expect(paths).toContainEqual({ slug: 'ui-native' });
  });

  it('is what the index, the menu and /ui/ link to, not the README', () => {
    const item = catalogGroups.find((group) => group.id === 'ui')!.items.filter((entry) => entry.name === NAME);
    expect(item.map((entry) => entry.href)).toEqual([PATH]);
    expect(item[0]!.badge).toEqual(versionLabel(NAME));
    expect(uiHomePackages.find((entry) => entry.name === NAME)?.href).toBe(PATH);
    expect(menuTexts[NAME]).toBeDefined();
  });

  it('claims a version only after the first release', async () => {
    const html = await (await get(PATH)).text();
    const software = [...html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)]
      .map((match) => JSON.parse(match[1]!) as Record<string, unknown>)
      .find((node) => node['name'] === NAME);
    expect(software).toBeDefined();
    if (isUnreleased(NAME)) {
      expect(software).not.toHaveProperty('softwareVersion');
      expect(html).toContain('Preview: not on npm yet.');
      expect(html).toContain('Prévia: ainda não está no npm.');
      expect(html).not.toContain('v0.0.0');
    } else {
      expect(software!['softwareVersion']).toBe(versionOf(NAME));
      expect(html).toContain(`v${versionOf(NAME)}`);
      expect(html).not.toContain('Preview: not on npm yet.');
    }
  });

  it('shows each screen of the demo with a text alternative in both languages', async () => {
    const demo = landing.demo!;
    if (demo.kind !== 'app-screens') throw new Error('ui-native: the demo is not app-screens');
    const { src, width, screenWidth, gap } = demo.image;
    expect(existsSync(resolve(import.meta.dirname, `../public${src}`))).toBe(true);
    expect(demo.screens.length * (screenWidth + gap) - gap).toBe(width);
    const html = await (await get(PATH)).text();
    for (const { alt } of demo.screens) {
      expect(html).toContain(`alt="${alt.en}"`);
      expect(html).toContain(`data-aria-pt="${alt.pt}"`);
    }
  });

  it('uses only names the package exports, and the peers of its manifest', () => {
    const source = readFileSync(resolve(REPO_ROOT, 'packages/ui-native/src/index.ts'), 'utf8');
    const imported = /import \{([^}]*)\} from '@tupik\/ui-native'/.exec(landing.showcase.code)![1]!.split(',').map((name) => name.trim()).filter(Boolean);
    for (const name of imported) expect(source, name).toMatch(new RegExp(`export \\{[^}]*\\b${name}\\b`));
    const manifest = JSON.parse(readFileSync(resolve(REPO_ROOT, 'packages/ui-native/package.json'), 'utf8')) as {
      dependencies?: Record<string, string>;
      peerDependencies: Record<string, string>;
      peerDependenciesMeta?: Record<string, { optional?: boolean }>;
    };
    expect(Object.keys(manifest.dependencies ?? {})).toEqual([]);
    expect(manifest.peerDependencies).toEqual({ react: '>=19.0.0', 'react-native': '>=0.81.0', 'react-native-svg': '>=15.0.0' });
    // The page calls the third peer optional: it is only for the icons, and an app without it installs with no warning.
    expect(manifest.peerDependenciesMeta).toEqual({ 'react-native-svg': { optional: true } });
  });

  it('counts the components and the icons that the generated reference of the package has', () => {
    const readme = readFileSync(resolve(REPO_ROOT, 'packages/ui-native/README.md'), 'utf8');
    const reference = readme.slice(readme.indexOf('<!-- props:start'), readme.indexOf('<!-- props:end'));
    // `ThemeProvider` is the theme and `Accepted values` is a list: the manifest has neither among the components.
    const components = [...reference.matchAll(/^### (\w+)$/gm)].map((match) => match[1]!).filter((name) => name !== 'ThemeProvider');
    const count = String(components.length);
    expect(landing.facts[0]!.value).toEqual({ en: count, pt: count });
    expect(landing.description.en).toContain(`${count} accessible components`);
    expect(landing.description.pt).toContain(`${count} componentes acessíveis`);
    const icons = /`IconName` has (\d+) names/.exec(reference)![1]!;
    const text = landing.benefits.items.find((item) => item.id === 'icons')!.text;
    expect(text.en).toContain(`${icons} icons`);
    expect(text.pt).toContain(`${icons} ícones`);
  });

  it('presents the icons, the motion and the parts of a screen in both languages', () => {
    const source = readFileSync(resolve(REPO_ROOT, 'packages/ui-native/src/index.ts'), 'utf8');
    const named = {
      screens: ['Screen', 'ListItem', 'Avatar', 'Divider', 'ProgressBar', 'EmptyState', 'Sheet'],
      fields: ['Select', 'Stepper', 'Checkbox', 'Switch', 'DateField', 'Input'],
      icons: ['Icon'],
      motion: ['usePresence', 'usePressScale'],
    };
    for (const [id, names] of Object.entries(named)) {
      const { text } = landing.benefits.items.find((item) => item.id === id)!;
      for (const name of names) {
        expect(source, name).toMatch(new RegExp(`export \\{[^}]*\\b${name}\\b`));
        expect(text.en, id).toContain(`\`${name}\``);
        expect(text.pt, id).toContain(`\`${name}\``);
      }
    }
  });

  it('says that the icons of the sample need the optional peer', () => {
    expect(landing.showcase.code).toContain("import { svgIcons } from '@tupik/ui-native/icons'");
    expect(landing.showcase.code).toContain('icons={svgIcons}');
    const warned = landing.showcase.points.filter(({ en, pt }) => [en, pt].every((text) => text.includes('npx expo install react-native-svg')));
    expect(warned).toHaveLength(1);
  });

  it('names the same code in English and in Portuguese', () => {
    const code = (text: string) => [...text.matchAll(/`([^`]+)`/g)].map((match) => match[1]!).sort();
    const texts = [landing.lead, landing.tagline, ...landing.benefits.items.map((item) => item.text), ...landing.showcase.points];
    for (const { en, pt } of texts) expect(code(pt), en).toEqual(code(en));
  });
});

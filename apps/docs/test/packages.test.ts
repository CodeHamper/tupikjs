import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import icons from '@tupik/ui-icons/json';
import type { PageAssets } from '@tupik/pages';
import { packageLandings, packagePath } from '../src/data/package-pages/index.js';
import { ogCards } from '../src/data/og.js';
import { catalogGroups } from '../src/data/package-pages/catalog.js';
import { isUnreleased, publicPackages, versionLabel, versionOf } from '../src/data/packages.js';
import { AGENTS_PATH, REFERENCE_PATH, componentHref } from '../src/data/content/ui-native/shared.js';
import { apiCorePackages } from '../src/data/api-reference-core.js';
import { docs } from '../src/data/docs.js';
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

describe('@tupik/ui-react', () => {
  it('has every value the package exports in the API reference, and nothing else', () => {
    const source = readFileSync(resolve(import.meta.dirname, '../../..', 'packages/ui-react/src/index.ts'), 'utf8');
    const exported = [...source.matchAll(/export \{([^}]*)\}/g)].flatMap((match) => match[1]!.split(',').map((name) => name.trim())).filter((name) => name !== '' && !name.startsWith('type '));
    const reference = apiCorePackages.find((pkg) => pkg.name === '@tupik/ui-react')!;
    const listed = reference.exports.filter((item) => item.kind !== 'type').flatMap((item) => item.name.split(' / '));
    expect(exported.length).toBeGreaterThan(10);
    expect([...listed].sort()).toEqual([...exported].sort());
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
    // site.js only answers an empty `data-copy`: any value is a selector, which belongs to ui.js.
    expect(html).toMatch(/landing-install"><div class="code-block-header">.*?data-copy(?:="")?[ >]/);
    // The guide is the call to action; the reference and the rules for agents stay one click away, in the site.
    expect(landing.docs.href).toBe('/docs/ui-native/');
    expect(html).toContain('<a class="btn btn-primary btn-lg btn-shine" href="/docs/ui-native/">');
    expect(html).toContain(`href="${REFERENCE_PATH}"`);
    expect(html).toContain(`href="${AGENTS_PATH}"`);
    expect(html).toContain('href="https://www.npmjs.com/package/@tupik/ui-native"');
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
    const DEMO = 'examples/ui-native-demo';
    expect(existsSync(resolve(import.meta.dirname, `../public${src}`))).toBe(true);
    expect(demo.screens.length * (screenWidth + gap) - gap).toBe(width);
    const html = await (await get(PATH)).text();
    for (const { alt } of demo.screens) {
      expect(html).toContain(`alt="${alt.en}"`);
      expect(html).toContain(`data-aria-pt="${alt.pt}"`);
    }
    // Each screen says what it is made of: the file it links to has to use every component it names.
    for (const { id, uses, source: file } of demo.screens) {
      const path = file.href.slice(file.href.indexOf(DEMO));
      const code = readFileSync(resolve(REPO_ROOT, path), 'utf8');
      for (const name of uses) expect(code, `${id}: ${name}`).toMatch(new RegExp(`<${name}\\b`));
      expect(html).toContain(`href="${file.href}"`);
    }
  });

  it('picks the screens with native radios, one of them on, and shows three of them in the hero', async () => {
    const demo = landing.demo!;
    if (demo.kind !== 'app-screens') throw new Error('ui-native: the demo is not app-screens');
    const html = await (await get(PATH)).text();
    const radios = [...html.matchAll(/<input class="app-screens__input"[^>]*>/g)].map((match) => match[0]);
    expect(radios).toHaveLength(demo.screens.length);
    expect(radios.filter((radio) => /\bchecked\b/.test(radio))).toHaveLength(1);
    for (const { id } of demo.screens) expect(html).toContain(`for="screen-${id}"`);
    const hero = html.slice(html.indexOf('hero-phones__stage'), html.indexOf('hero-phones__caption'));
    expect(hero.match(/<img /g)).toHaveLength(3);
    expect(hero.match(/fetchpriority="high"/gi)).toHaveLength(3);
    // Decorative there: the demo below describes the same screens.
    expect(hero.match(/alt(="")?[ >]/g)).toHaveLength(3);
    expect(html).not.toContain('class="pkg-emblem"');
  });

  it('has the peers of its manifest', () => {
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
    for (const text of [landing.description, landing.lead]) {
      expect(text.en).toContain(`${count} accessible components`);
      expect(text.pt).toContain(`${count} componentes acessíveis`);
    }
    expect(landing.secondary!.label.en).toContain(count);
    expect(landing.parts!.heading.title.en).toContain(count);
    expect(landing.parts!.heading.title.pt).toContain(count);
    // The list by task has every component once, each with a link to its entry in the reference.
    const listed = landing.parts!.groups.flatMap((group) => group.parts);
    expect(listed.map((part) => part.name).sort()).toEqual([...components].sort());
    for (const { name, href } of listed) expect(href).toBe(componentHref(name));
    const icons = /`IconName` has (\d+) names/.exec(reference)![1]!;
    const text = landing.benefits.items.find((item) => item.id === 'icons')!.text;
    expect(text.en).toContain(`${icons} icons`);
    expect(text.pt).toContain(`${icons} ícones`);
  });

  it('names only what the package exports', () => {
    const source = readFileSync(resolve(REPO_ROOT, 'packages/ui-native/src/index.ts'), 'utf8');
    for (const name of ['usePresence', 'usePressScale', 'ptBRMessages']) expect(source, name).toMatch(new RegExp(`export \\{[^}]*\\b${name}\\b`));
  });

  it('installs everything the files of the first steps import, with Expo and without it', async () => {
    const [install, ...files] = landing.start!.steps;
    // The files come from the guide, where they are compiled against the types of the package.
    const imported = files
      .flatMap((step) => step.code)
      .flatMap(({ code }) => [...code.matchAll(/from '((?:@[\w-]+\/)?[\w-]+)/g)].map((match) => match[1]!))
      .filter((name) => name !== 'react');
    expect(imported).toContain('react-native-safe-area-context');
    expect(install!.code).toHaveLength(2);
    for (const { code } of install!.code) for (const name of [...imported, 'react-native-svg']) expect(code).toContain(name);
    const html = await (await get(PATH)).text();
    const start = html.slice(html.indexOf('id="start"'), html.indexOf('comparison__table'));
    expect(start.match(/class="code-block__copy"/g)).toHaveLength(landing.start!.steps.flatMap((step) => step.code).length);
  });

  it('answers what to know before shipping, and says what was not tried on a device', async () => {
    const answers = landing.faq!.items.map((item) => item.answer);
    for (const lang of ['en', 'pt'] as const) {
      const all = answers.map((answer) => answer[lang]).join(' ');
      for (const word of ['0.x', 'VoiceOver', 'TalkBack', '`Sheet`']) expect(all, lang).toContain(word);
    }
    const html = await (await get(PATH)).text();
    expect(html.match(/<details class="home-faq-item"/g)).toHaveLength(landing.faq!.items.length);
  });

  it('links to pages of the guide and to anchors that exist', async () => {
    const html = await (await get(PATH)).text();
    const main = html.slice(html.indexOf('class="pkg-page"'));
    const guides = [...main.matchAll(/href="\/docs\/(ui-native[^"#]*)\/(?:#[^"]*)?"/g)].map((match) => match[1]!);
    for (const slug of ['', '/components', '/forms', '/theme', '/icons', '/motion', '/accessibility', '/reference', '/agents']) expect(guides).toContain(`ui-native${slug}`);
    for (const slug of guides) expect(docs.some((doc) => doc.slug === slug), slug).toBe(true);
    for (const [, id] of main.matchAll(/href="#([^"]+)"/g)) expect(html, id).toContain(`id="${id}"`);
  });

  it('names the same code in English and in Portuguese', () => {
    const code = (text: string) => [...text.matchAll(/`([^`]+)`/g)].map((match) => match[1]!).sort();
    const demo = landing.demo!;
    const texts = [
      landing.lead,
      landing.tagline,
      ...landing.benefits.items.map((item) => item.text),
      ...landing.parts!.groups.map((group) => group.text),
      ...landing.start!.steps.map((step) => step.text),
      ...landing.faq!.items.map((item) => item.answer),
      ...(demo.kind === 'app-screens' ? demo.screens.map((screen) => screen.text) : []),
    ];
    for (const { en, pt } of texts) expect(code(pt), en).toEqual(code(en));
  });
});

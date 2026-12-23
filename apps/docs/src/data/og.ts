import { docSections, docs, docsIndexMeta } from './docs';
import { uiDocs, uiGroups, uiMeta } from './ui';
import { catalogMeta, UI_CATALOG_PATH } from './ui/catalog';
import { packageLandings, packagePath, PACKAGES_PATH } from './package-pages';
import { SITE_DESCRIPTION } from './site';

/** Tamanho da imagem de compartilhamento (Open Graph e Twitter summary_large_image). */
export const OG_SIZE = { width: 1200, height: 630 } as const;

/** Conteúdo de um card de compartilhamento: o mesmo caminho da página que o usa. */
export interface OgCard {
  /** Caminho da página (ex.: '/docs/router/'), igual ao `path` passado ao Layout. */
  path: string;
  /** Linha de terminal acima do título, no mesmo tom do eyebrow das páginas. */
  eyebrow: string;
  title: string;
  subtitle: string;
  /** Rótulo pequeno no rodapé do card (seção da documentação). */
  label: string;
}

/** Caminho do PNG gerado para uma página: '/' → '/og/index.png', '/docs/router/' → '/og/docs/router.png'. */
export function ogImagePath(path: string): string {
  const slug = path.replace(/^\/+|\/+$/g, '');
  return `/og/${slug === '' ? 'index' : slug}.png`;
}

const sectionTitle = new Map(docSections.map((section) => [section.id, section.title.en]));
const uiGroupTitle = new Map(uiGroups.map((group) => [group.id, group.title.en]));

/** Um card por página do site: home da família, framework, índice de docs e cada guia de data/docs.ts. Imagem em inglês (idioma padrão). */
export const ogCards: readonly OgCard[] = [
  {
    path: '/',
    eyebrow: '$ npm create tupik@latest',
    title: 'The TypeScript web framework that is secure by default.',
    subtitle: 'Typed APIs with access rules in the route, static sites and a CSS design system. Zero-dependency core on every runtime.',
    label: 'Open source · MIT',
  },
  {
    path: '/framework/',
    eyebrow: '$ npm install @tupik/core',
    title: 'Secure by construction. Even when AI writes the code.',
    subtitle: SITE_DESCRIPTION.en,
    label: 'TypeScript web framework',
  },
  {
    path: '/metrics/',
    eyebrow: '$ npm downloads',
    title: 'Downloads, measured by npm.',
    subtitle: 'Daily download counts for every public Tupik package, collected from the npm registry at every site build.',
    label: 'Metrics',
  },
  {
    path: '/benchmarks/',
    eyebrow: '$ node benchmarks/pages-bench/run.mjs',
    title: 'The same site, three build tools.',
    subtitle: 'Build times and output bytes for one 52-page site built by Tupik Pages, Astro and Next.js, with the method in the repository.',
    label: 'Benchmarks',
  },
  {
    path: '/pages/',
    eyebrow: '$ npm install @tupik/pages',
    title: 'Pages that answer to the route. Secrets never reach the HTML.',
    subtitle: 'Server-rendered Preact with islands on Tupik routes: access on every page and loader data trimmed to the declared props.',
    label: 'Pages',
  },
  {
    path: '/examples/',
    eyebrow: '$ npm create tupik@latest',
    title: 'Start from a working app. Deploy it in minutes.',
    subtitle: 'Ready templates for APIs, realtime, AI and sites, with the create command and the deploy targets each one supports.',
    label: 'Templates',
  },
  {
    path: PACKAGES_PATH,
    eyebrow: '$ npm create tupik@latest',
    title: 'Pick the piece you need.',
    subtitle: 'Every Tupik package with its own page: what it does, what sets it apart and how to start.',
    label: 'Packages',
  },
  ...packageLandings.map((landing) => ({
    path: packagePath(landing.slug),
    eyebrow: `$ ${landing.install}`,
    title: `${landing.title.en}${landing.accent.en}`,
    subtitle: landing.tagline.en,
    label: landing.name,
  })),
  {
    path: '/docs/',
    eyebrow: '$ ls docs/',
    title: docsIndexMeta.title.en,
    subtitle: docsIndexMeta.description.en,
    label: 'Docs',
  },
  ...docs.map((page) => ({
    path: `/docs/${page.slug}/`,
    eyebrow: `$ cat docs/${page.slug}.md`,
    title: page.title.en,
    subtitle: page.description.en,
    label: `Docs · ${sectionTitle.get(page.section) ?? ''}`,
  })),
  {
    path: '/ui/',
    eyebrow: '$ npm install @tupik/ui',
    title: 'Interfaces that look designed, from plain HTML.',
    subtitle: uiMeta.description.en,
    label: 'Tupik UI',
  },
  {
    path: UI_CATALOG_PATH,
    eyebrow: '$ open ui/components/',
    title: catalogMeta.heading.en,
    subtitle: catalogMeta.description.en,
    label: 'Tupik UI · Components',
  },
  ...uiDocs.map((page) => ({
    path: `/ui/docs/${page.slug}/`,
    eyebrow: `$ cat ui/docs/${page.slug}.md`,
    title: page.title.en,
    subtitle: page.description.en,
    label: `Tupik UI · ${uiGroupTitle.get(page.group) ?? ''}`,
  })),
];

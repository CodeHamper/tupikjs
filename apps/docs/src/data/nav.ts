import { COURSE_URL, NPM_ORG_URL, RELEASES_URL, REPO_URL } from './site';
import { l, type Localized } from './i18n';
import type { FamilyId } from './families';
import { PACKAGES_PATH } from './package-pages';

/** Chave de cada item do menu do cabeçalho, usada para marcar a seção atual (`aria-current` ou `data-current`). */
export type NavKey =
  | 'home'
  | 'products'
  | 'packages'
  | 'docs'
  | 'resources'
  | 'components'
  | 'motion'
  | 'charts'
  | 'blocks'
  | 'github';

/** Painel aberto por um item do menu: produtos, pacotes ou recursos. */
export type NavMenuId = 'products' | 'packages' | 'resources';

/** Item do menu do cabeçalho. */
export interface NavLink {
  readonly href: string;
  readonly key: NavKey;
  readonly label: Localized;
  readonly group: 'product' | 'site';
  /** Abre um painel em vez de navegar; `href` vira o link de rodapé do painel. */
  readonly menu?: NavMenuId;
}

/** Link dentro de um painel: nome, uma linha de descrição e o destino. */
export interface NavPanelItem {
  readonly href: string;
  readonly name: Localized;
  readonly text: Localized;
}

/** Coluna de um painel: título (com link opcional), cor da família e os itens. */
export interface NavPanelSection {
  readonly id: string;
  readonly title: Localized;
  readonly href?: string;
  readonly family?: FamilyId;
  /** Frase curta sob o título da coluna. */
  readonly lead?: Localized;
  readonly items: readonly NavPanelItem[];
}

const item = (href: string, name: Localized, text: Localized): NavPanelItem => ({ href, name, text });

/** Painel "Produtos": os três produtos da família, cada um com os atalhos mais procurados. */
export const PRODUCT_SECTIONS: readonly NavPanelSection[] = [
  {
    id: 'framework',
    title: l('Tupik framework', 'Tupik framework'),
    href: '/framework/',
    family: 'framework',
    lead: l('Typed APIs with the access rules in the route.', 'APIs tipadas com as regras de acesso na rota.'),
    items: [
      item('/framework/', l('Overview', 'Visão geral'), l('What it is and what it guarantees', 'O que é e o que garante')),
      item('/docs/security/', l('Security model', 'Modelo de segurança'), l('Access, owners and data classes', 'Acesso, donos e classes de dado')),
      item('/framework/#runtimes', l('Runtimes', 'Runtimes'), l('Node.js, Bun, Deno, Workers and Fastly', 'Node.js, Bun, Deno, Workers e Fastly')),
      item('/docs/api/', l('API reference', 'Referência de API'), l('Every public export, per package', 'Todo export público, por pacote')),
    ],
  },
  {
    id: 'pages',
    title: l('Tupik Pages', 'Tupik Pages'),
    href: '/pages/',
    family: 'pages',
    lead: l('Static sites, server pages and islands.', 'Sites estáticos, páginas no servidor e ilhas.'),
    items: [
      item('/pages/', l('Overview', 'Visão geral'), l('File routes, islands and prerender', 'Rotas por arquivo, ilhas e prerender')),
      item('/docs/pages/', l('Pages guide', 'Guia do Pages'), l('Layouts, loaders, forms and content', 'Layouts, loaders, formulários e conteúdo')),
      item('/docs/markdown/', l('Markdown', 'Markdown'), l('Safe HTML from CommonMark and GFM', 'HTML seguro a partir de CommonMark e GFM')),
      item('/docs/migration/', l('Migration guide', 'Guia de migração'), l('From Astro or Next.js, route by route', 'Do Astro ou do Next.js, rota a rota')),
    ],
  },
  {
    id: 'ui',
    title: l('Tupik UI', 'Tupik UI'),
    href: '/ui/',
    family: 'ui',
    lead: l('A CSS system that looks designed.', 'Um sistema CSS que parece desenhado.'),
    items: [
      item('/ui/', l('Overview', 'Visão geral'), l('Tokens, themes and six brands', 'Tokens, temas e seis marcas')),
      item('/ui/components/', l('Components', 'Componentes'), l('Every component, rendered live', 'Todos os componentes, ao vivo')),
      item('/ui/docs/blocks/', l('Blocks', 'Blocos'), l('Ready sections and full pages', 'Seções prontas e páginas inteiras')),
      item('/ui/docs/charts/', l('Charts and motion', 'Gráficos e animação'), l('Drawn from HTML, no build step', 'A partir de HTML, sem build')),
      item('/docs/ui-native/', l('React Native', 'React Native'), l('The same design in an Expo app', 'O mesmo design num app Expo')),
    ],
  },
];

/** Painel "Recursos": aprender, construir, conferir os números e acompanhar o projeto. */
export const RESOURCE_SECTIONS: readonly NavPanelSection[] = [
  {
    id: 'learn',
    title: l('Learn', 'Aprender'),
    items: [
      item('/docs/quickstart/', l('Quickstart', 'Quickstart'), l('Your first route in five minutes', 'Sua primeira rota em cinco minutos')),
      item('/docs/', l('All guides', 'Todos os guias'), l('Security, schema, client and recipes', 'Segurança, schema, cliente e receitas')),
      item('/docs/middleware/', l('Middleware', 'Middlewares'), l('Sessions, CSRF, rate limit and more', 'Sessão, CSRF, rate limit e outros')),
      item(COURSE_URL, l('Course: Intro to Tupik', 'Curso: Introdução ao Tupik'), l('Free introductory course', 'Curso gratuito de introdução')),
    ],
  },
  {
    id: 'build',
    title: l('Build', 'Construir'),
    items: [
      item('/examples/', l('Templates', 'Templates'), l('APIs, realtime, MCP and full sites', 'APIs, tempo real, MCP e sites inteiros')),
      item('/docs/examples/', l('Example apps', 'Apps de exemplo'), l('Complete apps to read and run', 'Apps completos para ler e rodar')),
      item('/packages/create-tupik/', l('create-tupik', 'create-tupik'), l('A new project in one command', 'Um projeto novo em um comando')),
      item('/docs/mobile/', l('Mobile app', 'App mobile'), l('An Expo app on a Tupik backend', 'Um app Expo com backend Tupik')),
    ],
  },
  {
    id: 'proof',
    title: l('Measured', 'Medido'),
    items: [
      item('/benchmarks/', l('Benchmarks', 'Benchmarks'), l('Build times, HTTP and router', 'Tempo de build, HTTP e roteador')),
      item('/metrics/', l('Metrics', 'Métricas'), l('npm downloads of every package', 'Downloads no npm de cada pacote')),
      item('/docs/support/', l('Support and stability', 'Suporte e estabilidade'), l('Semver, runtimes and releases', 'Semver, runtimes e versões')),
    ],
  },
  {
    id: 'community',
    title: l('Project', 'Projeto'),
    items: [
      item(REPO_URL, l('GitHub', 'GitHub'), l('Source code, issues and discussions', 'Código-fonte, issues e discussões')),
      item(NPM_ORG_URL, l('npm', 'npm'), l('Every published @tupik package', 'Todos os pacotes @tupik publicados')),
      item(RELEASES_URL, l('Releases', 'Versões'), l('What changed in each version', 'O que mudou em cada versão')),
    ],
  },
];

const GITHUB: NavLink = { href: REPO_URL, key: 'github', label: l('GitHub', 'GitHub'), group: 'site' };
const PRODUCTS = { href: '/#products', key: 'products', label: l('Products', 'Produtos'), menu: 'products' } as const;
const PACKAGES = { href: PACKAGES_PATH, key: 'packages', label: l('Packages', 'Pacotes'), menu: 'packages' } as const;
const RESOURCES = { href: '/docs/', key: 'resources', label: l('Resources', 'Recursos'), menu: 'resources' } as const;

/** Cabeçalho do site: produtos e pacotes, depois documentação, recursos e o repositório. */
export const DOCS_LINKS: readonly NavLink[] = [
  { ...PRODUCTS, group: 'product' },
  { ...PACKAGES, group: 'product' },
  { href: '/docs/', key: 'docs', label: l('Docs', 'Docs'), group: 'site' },
  { ...RESOURCES, group: 'site' },
  GITHUB,
];

/**
 * Cabeçalho da vitrine da Tupik UI (/ui/**): as seções da UI e, depois, o caminho de volta para o resto do site.
 * Com cinco links próprios a linha é mais cheia que a do site: o GitHub fica no painel "Recursos" e no rodapé, e
 * o primeiro link ("Docs") já é o começo, então não há chamada extra.
 */
export const SHOWCASE_LINKS: readonly NavLink[] = [
  { href: '/ui/docs/getting-started/', key: 'docs', label: l('Docs', 'Docs'), group: 'product' },
  { href: '/ui/components/', key: 'components', label: l('Components', 'Componentes'), group: 'product' },
  { href: '/ui/docs/motion/', key: 'motion', label: l('Motion', 'Animação'), group: 'product' },
  { href: '/ui/docs/charts/', key: 'charts', label: l('Charts', 'Gráficos'), group: 'product' },
  { href: '/ui/docs/blocks/', key: 'blocks', label: l('Blocks', 'Blocos'), group: 'product' },
  { ...PRODUCTS, group: 'site' },
  { ...PACKAGES, group: 'site' },
  { ...RESOURCES, group: 'site' },
];

/** Rodapé de cada painel de links: o link que resume a seção e uma nota curta. */
export const PANEL_FOOTERS = {
  products: {
    href: PRODUCTS.href,
    label: l('See how the three fit together', 'Veja como os três se encaixam'),
    note: l('Each one installs and works on its own', 'Cada um instala e funciona sozinho'),
  },
  resources: {
    href: RESOURCES.href,
    label: l('Browse the documentation', 'Ver a documentação'),
    note: l('Every guide also ships as Markdown and llms.txt', 'Todos os guias também saem em Markdown e llms.txt'),
  },
} as const;

/** Grupos do menu, separados por um divisor: produtos e depois o resto do site. */
export const NAV_GROUPS = ['product', 'site'] as const;

/** Chamada principal do cabeçalho do site. */
export const HEADER_CTA = { href: '/docs/quickstart/', label: l('Get started', 'Começar') } as const;

/** Todo link interno alcançável pelos painéis "Produtos" e "Recursos" (para testes e para o mapa do rodapé). */
export const PANEL_HREFS: readonly string[] = [...PRODUCT_SECTIONS, ...RESOURCE_SECTIONS].flatMap((section) => [
  ...(section.href ? [section.href] : []),
  ...section.items.map((entry) => entry.href),
]);

const DOCS_PATH_KEYS: readonly { readonly prefix: string; readonly key: NavKey }[] = [
  { prefix: '/framework', key: 'products' },
  { prefix: '/packages', key: 'packages' },
  { prefix: '/pages', key: 'products' },
  { prefix: '/ui', key: 'products' },
  { prefix: '/docs', key: 'docs' },
  { prefix: '/examples', key: 'resources' },
  { prefix: '/metrics', key: 'resources' },
  { prefix: '/benchmarks', key: 'resources' },
];

const SHOWCASE_PATH_KEYS: readonly { readonly prefix: string; readonly key: NavKey }[] = [
  { prefix: '/ui/components', key: 'components' },
  { prefix: '/ui/docs/buttons', key: 'components' },
  { prefix: '/ui/docs/motion', key: 'motion' },
  { prefix: '/ui/docs/charts', key: 'charts' },
  { prefix: '/ui/docs/blocks', key: 'blocks' },
  { prefix: '/ui/docs', key: 'docs' },
  { prefix: '/packages', key: 'packages' },
];

/** Item do menu da página atual, pelo prefixo do caminho. */
export function activeFromPath(path: string | undefined, showcase: boolean): NavKey | undefined {
  if (path === undefined) return undefined;
  const keys = showcase ? SHOWCASE_PATH_KEYS : DOCS_PATH_KEYS;
  if (!showcase && path === '/') return 'home';
  return keys.find((entry) => path.startsWith(entry.prefix))?.key;
}

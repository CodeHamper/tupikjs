import { REPO_URL } from './site';
import { l, type Localized } from './i18n';
import { PACKAGES_PATH } from './package-pages';

/** Chave de cada item do menu do cabeçalho, usada para marcar a página atual (`aria-current`). */
export type NavKey =
  | 'home'
  | 'framework'
  | 'docs'
  | 'pages'
  | 'ui'
  | 'packages'
  | 'metrics'
  | 'benchmarks'
  | 'components'
  | 'motion'
  | 'charts'
  | 'blocks'
  | 'github';

/** Item do menu do cabeçalho. */
export interface NavLink {
  readonly href: string;
  readonly key: NavKey;
  readonly label: Localized;
  readonly group: 'product' | 'site';
  /** Abre o painel de pacotes em vez de navegar; `href` vira o link "Todos os pacotes" do painel. */
  readonly menu?: true;
}

const GITHUB: NavLink = { href: REPO_URL, key: 'github', label: l('GitHub', 'GitHub'), group: 'site' };
const PACKAGES = { href: PACKAGES_PATH, key: 'packages', label: l('Packages', 'Pacotes'), menu: true } as const;

export const DOCS_LINKS: readonly NavLink[] = [
  { href: '/framework/', key: 'framework', label: l('Framework', 'Framework'), group: 'product' },
  { href: '/pages/', key: 'pages', label: l('Pages', 'Pages'), group: 'product' },
  { href: '/ui/', key: 'ui', label: l('UI', 'UI'), group: 'product' },
  { ...PACKAGES, group: 'product' },
  { href: '/docs/', key: 'docs', label: l('Docs', 'Docs'), group: 'site' },
  { href: '/metrics/', key: 'metrics', label: l('Metrics', 'Métricas'), group: 'site' },
  { href: '/benchmarks/', key: 'benchmarks', label: l('Benchmarks', 'Benchmarks'), group: 'site' },
  GITHUB,
];

export const SHOWCASE_LINKS: readonly NavLink[] = [
  { href: '/ui/docs/getting-started/', key: 'docs', label: l('Docs', 'Docs'), group: 'product' },
  { href: '/ui/docs/buttons/', key: 'components', label: l('Components', 'Componentes'), group: 'product' },
  { href: '/ui/docs/motion/', key: 'motion', label: l('Motion', 'Animação'), group: 'product' },
  { href: '/ui/docs/charts/', key: 'charts', label: l('Charts', 'Gráficos'), group: 'product' },
  { href: '/ui/docs/blocks/', key: 'blocks', label: l('Blocks', 'Blocos'), group: 'product' },
  { href: '/framework/', key: 'framework', label: l('Framework', 'Framework'), group: 'site' },
  { href: '/pages/', key: 'pages', label: l('Pages', 'Pages'), group: 'site' },
  { ...PACKAGES, group: 'site' },
  GITHUB,
];

/** Grupos do menu, separados por um divisor: produtos e depois o resto do site. */
export const NAV_GROUPS = ['product', 'site'] as const;

const DOCS_PATH_KEYS: readonly { readonly prefix: string; readonly key: NavKey }[] = [
  { prefix: '/framework', key: 'framework' },
  { prefix: '/packages', key: 'packages' },
  { prefix: '/pages', key: 'pages' },
  { prefix: '/ui', key: 'ui' },
  { prefix: '/docs', key: 'docs' },
  { prefix: '/metrics', key: 'metrics' },
  { prefix: '/benchmarks', key: 'benchmarks' },
];

const SHOWCASE_PATH_KEYS: readonly { readonly prefix: string; readonly key: NavKey }[] = [
  { prefix: '/ui/docs/buttons', key: 'components' },
  { prefix: '/ui/docs/motion', key: 'motion' },
  { prefix: '/ui/docs/charts', key: 'charts' },
  { prefix: '/ui/docs/blocks', key: 'blocks' },
  { prefix: '/ui/docs', key: 'docs' },
  { prefix: '/framework', key: 'framework' },
  { prefix: '/packages', key: 'packages' },
  { prefix: '/pages', key: 'pages' },
];

/** Item do menu da página atual, pelo prefixo do caminho. */
export function activeFromPath(path: string | undefined, showcase: boolean): NavKey | undefined {
  if (path === undefined) return undefined;
  const keys = showcase ? SHOWCASE_PATH_KEYS : DOCS_PATH_KEYS;
  if (!showcase && path === '/') return 'home';
  return keys.find((entry) => path.startsWith(entry.prefix))?.key;
}

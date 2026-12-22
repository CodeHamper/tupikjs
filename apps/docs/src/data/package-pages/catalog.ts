import type { CatalogItem } from '../landing';
import { l, type Localized } from '../i18n';
import { packageFamilies, publicPackages, versionOf } from '../packages';
import { packageLandings, packagePath } from './index';

/** Pacotes sem landing própria: o índice aponta para a página da família ou, no ui-native, para o README. */
const FAMILY_HOMES: readonly { name: string; text: Localized; href: string; install: string }[] = [
  {
    name: '@tupik/pages',
    text: l('File routes, islands and prerender on top of Tupik.', 'Rotas por arquivo, ilhas e prerender em cima do Tupik.'),
    href: '/pages/',
    install: 'npm i @tupik/pages',
  },
  {
    name: '@tupik/ui',
    text: l('The CSS framework: tokens, components and both themes.', 'O framework CSS: tokens, componentes e os dois temas.'),
    href: '/ui/',
    install: 'npm i @tupik/ui',
  },
  {
    name: '@tupik/ui-native',
    text: l('The same tokens and themes for React Native and Expo.', 'Os mesmos tokens e temas para React Native e Expo.'),
    href: 'https://github.com/CodeHamper/tupikjs/tree/main/packages/ui-native#readme',
    install: 'npx expo install @tupik/ui-native',
  },
];

/** Um pacote que ainda não saiu no npm entra no índice sozinho, na primeira versão. */
const isReleased = (name: string): boolean => publicPackages.some((pkg) => pkg.name === name);

const RUNTIMES = new Set(['@tupik/node', '@tupik/bun', '@tupik/edge', '@tupik/hono', '@tupik/uws']);

const family = (id: 'framework' | 'pages' | 'ui') => packageFamilies.find((item) => item.id === id)!;

/** Grupo do índice de /packages/: título, página de referência e quais pacotes entram. */
interface GroupSpec {
  readonly id: string;
  readonly title: Localized;
  readonly href: string;
  readonly match: (name: string) => boolean;
}

const GROUPS: readonly GroupSpec[] = [
  { id: 'framework', title: family('framework').name, href: family('framework').href, match: (name) => family('framework').match(name) && !RUNTIMES.has(name) },
  { id: 'runtimes', title: l('Runtimes', 'Runtimes'), href: '/framework/#runtimes', match: (name) => RUNTIMES.has(name) },
  { id: 'pages', title: family('pages').name, href: family('pages').href, match: family('pages').match },
  { id: 'ui', title: family('ui').name, href: family('ui').href, match: family('ui').match },
];

export interface CatalogGroup {
  readonly id: string;
  readonly title: Localized;
  readonly href: string;
  readonly items: readonly CatalogItem[];
}

const badge = (name: string): Localized => l(`v${versionOf(name)}`, `v${versionOf(name)}`);

/** Índice de /packages/: cada grupo com as suas páginas, a home da família primeiro. */
export const catalogGroups: readonly CatalogGroup[] = GROUPS.map(({ id, title, href, match }) => ({
  id,
  title,
  href,
  items: [
    ...FAMILY_HOMES.filter((home) => match(home.name) && isReleased(home.name)).map((home) => ({ name: home.name, text: home.text, href: home.href, code: home.install, badge: badge(home.name) })),
    ...packageLandings
      .filter((landing) => match(landing.name))
      .map((landing) => ({ name: landing.name, text: landing.tagline, href: packagePath(landing.slug), code: landing.install, badge: badge(landing.name) })),
  ],
}));

/** Grupo do índice em que o pacote entra, para a seção "Mais em <grupo>" da landing. */
export function catalogGroupOf(name: string): CatalogGroup | undefined {
  return catalogGroups.find((group) => group.items.some((item) => item.name === name));
}

import { l, type Localized } from './i18n';

/** Constantes do site: domínio canônico, repositório público e versão exibida. */
export const SITE_URL = 'https://tupik.org';

/** Repositório público com o código do monorepo. */
export const REPO_URL = 'https://github.com/CodeHamper/tupikjs';

/** Organização no npm com todos os pacotes publicados. */
export const NPM_ORG_URL = 'https://www.npmjs.com/org/tupik';

/** Notas de cada versão publicada. */
export const RELEASES_URL = `${REPO_URL}/releases`;

/** Pasta dos apps de exemplo no repositório público (a raiz do repo é tupik-monorepo/). */
export const EXAMPLES_URL = `${REPO_URL}/tree/main/examples`;

/** Curso gratuito "Introdução ao Tupik", hospedado fora do site (conteúdo em português). */
export const COURSE_URL = 'https://cursos.carlosstenzel.com/introducao-tupik/';

/** Versão atual dos pacotes @tupik/* publicada no npm. */
export const VERSION = '1.24.10';

/** Título e descrição padrão (home e qualquer página que não informe os seus). */
export const SITE_TITLE: Localized = l(
  'Tupik: the TypeScript web framework that is secure by default',
  'Tupik: o framework web TypeScript seguro por padrão',
);
export const SITE_DESCRIPTION: Localized = l(
  'Open-source TypeScript web framework: typed APIs with access rules in the route, static sites and a CSS design system. Zero-dependency core on every runtime.',
  'Framework web TypeScript open source: APIs tipadas com regras de acesso na rota, sites estáticos e sistema de design CSS. Core sem dependências em todo runtime.',
);

/** URL absoluta para um caminho do site, sem mexer na barra final. */
export function absoluteUrl(path: string): string {
  return `${SITE_URL}${path.startsWith('/') ? path : `/${path}`}`;
}

/** URL canônica absoluta para um caminho do site (sempre com barra final). */
export function canonicalUrl(path: string): string {
  return absoluteUrl(path.endsWith('/') ? path : `${path}/`);
}

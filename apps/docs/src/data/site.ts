import { l, type Localized } from './i18n';

/** Constantes do site: domínio canônico, repositório público e versão exibida. */
export const SITE_URL = 'https://tupik.pages.dev';

/** Repositório público com o código do monorepo. */
export const REPO_URL = 'https://github.com/CodeHamper/tupikjs';

/** Pasta dos apps de exemplo no repositório público (a raiz do repo é tupik-monorepo/). */
export const EXAMPLES_URL = `${REPO_URL}/tree/main/examples`;

/** Versão atual dos pacotes @tupik/* publicada no npm. */
export const VERSION = '1.2.0';

/** Título e descrição padrão (home e qualquer página que não informe os seus). */
export const SITE_TITLE: Localized = l('Tupik: secure TypeScript web framework', 'Tupik: framework web TypeScript seguro');
export const SITE_DESCRIPTION: Localized = l(
  'Tupik is a TypeScript web framework that is secure by construction, even with code written by AI: mandatory access rules, data classes, audit and fuzz in CI. Node.js, Bun and Cloudflare Workers.',
  'Tupik é um framework web TypeScript seguro por construção, mesmo com código escrito por IA: regra de acesso obrigatória, classes de dado, auditoria e fuzz no CI. Node.js, Bun e Cloudflare Workers.',
);

/** URL absoluta para um caminho do site, sem mexer na barra final. */
export function absoluteUrl(path: string): string {
  return `${SITE_URL}${path.startsWith('/') ? path : `/${path}`}`;
}

/** URL canônica absoluta para um caminho do site (sempre com barra final). */
export function canonicalUrl(path: string): string {
  return absoluteUrl(path.endsWith('/') ? path : `${path}/`);
}

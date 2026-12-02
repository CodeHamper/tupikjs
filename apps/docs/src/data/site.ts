/** Constantes do site: domínio canônico, repositório público e versão exibida. */
export const SITE_URL = 'https://tupik.pages.dev';

/** Repositório público com o código do monorepo. */
export const REPO_URL = 'https://github.com/CodeHamper/tupikjs';

/** Pasta dos apps de exemplo no repositório público (a raiz do repo é tupik-monorepo/). */
export const EXAMPLES_URL = `${REPO_URL}/tree/main/examples`;

/** Versão atual dos pacotes @tupik/* publicada no npm. */
export const VERSION = '1.1.0';

/** URL canônica absoluta para um caminho do site (sempre com barra final). */
export function canonicalUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${SITE_URL}${normalized.endsWith('/') ? normalized : `${normalized}/`}`;
}

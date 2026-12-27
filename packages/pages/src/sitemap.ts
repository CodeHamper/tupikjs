import type { BuildFilePage, StaticFile } from './prerender.js';

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Validates the `sitemap.origin` option: an absolute https origin such as `https://tupik.org`, without a trailing
 * slash, path, query or fragment. Returns it normalized (`new URL(origin).origin`: lowercase host, default port
 * dropped), so `https://EXAMPLE.com` and `https://example.com:443` become `https://example.com`. `file` names the
 * option in the error.
 */
export function validateSitemapOrigin(origin: string, file: 'sitemap' | 'robots' = 'sitemap'): string {
  const message = `pages: ${file} origin must be an https:// origin without a path, such as "https://example.com"`;
  if (/\s/.test(origin)) throw new Error(message);
  let url: URL;
  try {
    url = new URL(origin);
  } catch {
    throw new Error(message);
  }
  if (
    url.protocol !== 'https:' ||
    url.pathname !== '/' ||
    url.search !== '' ||
    url.hash !== '' ||
    origin.endsWith('/') ||
    /[?#]/.test(origin)
  ) {
    throw new Error(message);
  }
  return url.origin;
}

/** Per-path callbacks of the sitemap; both get the page path as prerendered, such as `/blog/hello`. */
export interface SitemapCallbacks {
  readonly lastmod?: ((path: string) => string | undefined) | undefined;
  readonly exclude?: ((path: string) => boolean) | undefined;
}

/** Validates the `sitemap.lastmod` and `sitemap.exclude` options: each a function, when given. */
export function validateSitemapCallbacks(options: { readonly lastmod?: unknown; readonly exclude?: unknown }): void {
  for (const name of ['lastmod', 'exclude'] as const) {
    if (options[name] !== undefined && typeof options[name] !== 'function') throw new Error(`pages: sitemap \`${name}\` must be a function`);
  }
}

/** The date formats the sitemap protocol takes (W3C Datetime): a date, or a date and time with a time zone. */
const W3C_DATE = /^\d{4}(?:-\d{2}(?:-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2}))?)?)?$/;

/**
 * The `sitemap.xml` file: every prerendered page, once each, in a stable order. A page is an HTML file of a path without
 * an extension (`about/index.html` or `about.html`, whichever layout wrote it); `404.html` is not listed. `exclude`
 * leaves a path out; `lastmod` adds `<lastmod>` to the paths it returns a W3C date for (`undefined` or `''`: none).
 */
export function sitemapFile(origin: string, pages: readonly BuildFilePage[], callbacks: SitemapCallbacks = {}): StaticFile {
  const paths = pages
    .filter((page) => page.file.endsWith('.html') && !/\.[^/]+$/.test(page.path) && page.path !== '/404.html')
    .map((page) => page.path)
    .sort();
  const unique = [...new Set(paths)].filter((path) => callbacks.exclude?.(path) !== true);
  const urls = unique
    .map((path) => {
      const lastmod: unknown = callbacks.lastmod?.(path);
      if (lastmod !== undefined && lastmod !== '' && (typeof lastmod !== 'string' || !W3C_DATE.test(lastmod))) {
        throw new Error(
          `pages: sitemap lastmod for "${path}" must be a W3C date such as "2026-01-31" or "2026-01-31T12:00:00Z", got ${JSON.stringify(lastmod)}`,
        );
      }
      const date = lastmod === undefined || lastmod === '' ? '' : `<lastmod>${escapeXml(lastmod)}</lastmod>`;
      return `  <url><loc>${escapeXml(origin + path)}</loc>${date}</url>`;
    })
    .join('\n');
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}${urls === '' ? '' : '\n'}</urlset>\n`;
  return { path: '/sitemap.xml', file: 'sitemap.xml', body, contentType: 'application/xml; charset=utf-8' };
}

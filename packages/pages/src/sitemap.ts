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
 * dropped), so `https://EXAMPLE.com` and `https://example.com:443` become `https://example.com`.
 */
export function validateSitemapOrigin(origin: string): string {
  const message = `pages: sitemap origin must be an https:// origin without a path, such as "https://example.com"`;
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

/**
 * The `sitemap.xml` file: every prerendered page, once each, in a stable order. A page is an HTML file of a path without
 * an extension (`about/index.html` or `about.html`, whichever layout wrote it); `404.html` is not listed.
 */
export function sitemapFile(origin: string, pages: readonly BuildFilePage[]): StaticFile {
  const paths = pages
    .filter((page) => page.file.endsWith('.html') && !/\.[^/]+$/.test(page.path) && page.path !== '/404.html')
    .map((page) => page.path)
    .sort();
  const unique = [...new Set(paths)];
  const urls = unique.map((path) => `  <url><loc>${escapeXml(origin + path)}</loc></url>`).join('\n');
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}${urls === '' ? '' : '\n'}</urlset>\n`;
  return { path: '/sitemap.xml', file: 'sitemap.xml', body, contentType: 'application/xml; charset=utf-8' };
}

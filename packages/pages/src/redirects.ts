import type { StaticFile } from './prerender.js';

/** One validated redirect, sorted by origin. */
export interface Redirect {
  readonly from: string;
  readonly to: string;
}

const CONTROL = /[\u0000-\u001f\u007f]/;

/**
 * A plain path this site can serve: starts with a single `/`, without spaces, control characters, a backslash
 * (browsers read `/\\host` as `//host`), placeholders, query, fragment or `.`/`..` segments (the URL is normalized
 * before routing, so such an origin never matches and a destination would not mean what it says).
 */
function isPath(value: string): boolean {
  if (!value.startsWith('/') || value.startsWith('//')) return false;
  if (/[\s\\:*?#]/.test(value) || CONTROL.test(value)) return false;
  return !value.split('/').some((segment) => segment === '.' || segment === '..');
}

/** An absolute `https://` URL with a host, without spaces, control characters or a backslash. */
function isHttps(value: string): boolean {
  if (!value.startsWith('https://') || value.includes('\\') || /\s/.test(value) || CONTROL.test(value)) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.host !== '';
  } catch {
    return false;
  }
}

/**
 * Validates the `redirects` option and sorts it by origin so `_redirects` is stable. An origin is a path on this site;
 * a destination is a path on this site or an absolute https URL.
 */
export function validateRedirects(redirects: Readonly<Record<string, string>>): Redirect[] {
  const entries: Redirect[] = [];
  for (const [from, to] of Object.entries(redirects)) {
    if (!isPath(from)) {
      throw new Error(`pages: redirect origin "${from}" must be a plain path starting with "/", without placeholders, query, fragment or dot segments`);
    }
    if (!isPath(to) && !isHttps(to)) {
      throw new Error(`pages: redirect "${from}" must point to a path starting with "/" without placeholders, query, fragment or dot segments, or to an https:// URL with a host`);
    }
    if (from === to) throw new Error(`pages: redirect "${from}" redirects to itself`);
    entries.push({ from, to });
  }
  return entries.sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : 0));
}

/** The runtime answer of a redirect route: a 308 without a body. */
export function redirectResponse(to: string): Response {
  return new Response(null, { status: 308, headers: { location: to } });
}

/** The `_redirects` file served by Cloudflare Pages and Netlify, one `origin destination 308` line per redirect. */
export function redirectsFile(entries: readonly Redirect[]): StaticFile {
  const body = entries.length === 0 ? '' : entries.map((entry) => `${entry.from} ${entry.to} 308`).join('\n') + '\n';
  return { path: '/_redirects', file: '_redirects', body, contentType: 'text/plain; charset=utf-8' };
}

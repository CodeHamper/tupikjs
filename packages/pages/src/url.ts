const SCHEME = /^[a-z][a-z0-9+.-]*:/i;
const WEB_SCHEME = /^https?:/i;
const MARKDOWN_SCHEME = /^(?:https?|mailto):/i;

/** Shared core: no control character, space or backslash, and no protocol-relative start. */
function hasSafeShape(href: string): boolean {
  // eslint-disable-next-line no-control-regex
  if (/[\u0000- \u007f]/.test(href)) return false;
  // A protocol-relative URL is not a relative path: it leaves the site. Browsers read `\` as `/`, so `/\host` is one too.
  return !href.includes('\\') && !href.startsWith('//');
}

/** True for a URL a head tag may point at: http(s), or a path relative to or absolute on the site. */
export function isSafeUrl(url: string): boolean {
  return hasSafeShape(url) && !url.startsWith('#') && (!SCHEME.test(url) || WEB_SCHEME.test(url));
}

/** True for a path on this site, such as `/app.js`: `//host` and `/\\host` leave the site, so they are not one. */
export function isSitePath(url: string): boolean {
  return url.startsWith('/') && isSafeUrl(url);
}

/** Keeps http(s), mailto, `#` and relative hrefs; another scheme, a control character or a backslash drops the URL. */
export function safeHref(href: string): string | undefined {
  if (!hasSafeShape(href)) return undefined;
  if (!SCHEME.test(href)) return href;
  return MARKDOWN_SCHEME.test(href) ? href : undefined;
}

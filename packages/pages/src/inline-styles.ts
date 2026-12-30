import type { Header } from './headers.js';
import { ISLAND_TAG } from './island.js';

/**
 * The exact CSS of the inline `<style>` blocks the package writes. `island` is in every page of the default document
 * (it makes `<tupik-island>` wrappers `display: contents`); `viewTransition` is in the head when `viewTransitions` is on.
 */
export const INLINE_STYLE_CSS = {
  island: `${ISLAND_TAG}{display:contents}`,
  viewTransition: '@view-transition{navigation:auto}',
} as const;

/**
 * CSP source expressions that allow each block of `INLINE_STYLE_CSS`: the SHA-256 of its UTF-8 bytes, in base64.
 * Literals, so the runtime needs no crypto API; a test recomputes them from the CSS. Put the ones a site uses in
 * `style-src` (or `style-src-elem`).
 */
export const INLINE_STYLE_HASHES = {
  island: "'sha256-V+zaJ1xn6x5MLpHONka0E7zlPMxYJL8PnkaNPe/fY5k='",
  viewTransition: "'sha256-SREix9zPMZHrSuo8zRSjb672r1gsHIh96MJuaZq6iJo='",
} as const;

type InlineStyle = keyof typeof INLINE_STYLE_CSS;

/** A directive name, as CSP defines it. A policy with any other name is not read (see `blockedStyles`). */
const DIRECTIVE_NAME = /^[a-z0-9-]+$/;

/**
 * The inline styles one serialized policy blocks, or `[]` when it allows them or cannot be read. The directive that
 * governs a `<style>` element is `style-src-elem`, else `style-src`, else `default-src`; with none of them styles are
 * not restricted. A source list allows a block with its hash, or with `'unsafe-inline'` only when it has no hash and
 * no nonce (browsers ignore `'unsafe-inline'` next to either). Deliberately small: a policy with a directive name that
 * is not a CSP token is skipped instead of guessed at, so the check never refuses a policy it misreads.
 */
function blockedStyles(policy: string, needed: readonly InlineStyle[]): InlineStyle[] {
  const directives = new Map<string, string[]>();
  for (const part of policy.split(';')) {
    const [name, ...sources] = part.trim().split(/\s+/);
    if (name === undefined || name === '') continue;
    const directive = name.toLowerCase();
    if (!DIRECTIVE_NAME.test(directive)) return [];
    // The first occurrence of a directive wins; browsers ignore repeats.
    if (!directives.has(directive)) directives.set(directive, sources);
  }
  const sources = directives.get('style-src-elem') ?? directives.get('style-src') ?? directives.get('default-src');
  if (sources === undefined) return [];
  const lower = sources.map((source) => source.toLowerCase());
  const hashOrNonce = lower.some((source) => /^'(sha256|sha384|sha512|nonce)-/.test(source));
  if (!hashOrNonce && lower.includes("'unsafe-inline'")) return [];
  // The algorithm prefix is case-insensitive, the base64 digest is not.
  const hashes = new Set(sources.map((source) => (source.toLowerCase().startsWith("'sha256-") ? `'sha256-${source.slice(8)}` : source)));
  return needed.filter((style) => !hashes.has(INLINE_STYLE_HASHES[style]));
}

/**
 * Checks the inline styles of the default document against the security headers before anything is built, like
 * `validatePrefetch` does for the speculation rules: a Content-Security-Policy that would block them throws, naming
 * the missing hashes, so islands do not silently stop being `display: contents`. With a custom `document` the caller
 * owns the shell and nothing is checked. Each policy of the header (comma-separated) must allow the styles.
 */
export function validateInlineStyles(
  options: { readonly document?: unknown; readonly viewTransitions?: boolean },
  headers: readonly Header[],
): void {
  if (options.document !== undefined) return;
  const needed: InlineStyle[] = options.viewTransitions === true ? ['island', 'viewTransition'] : ['island'];
  const blocked = new Set<InlineStyle>();
  for (const { name, value } of headers) {
    if (name.toLowerCase() !== 'content-security-policy') continue;
    for (const policy of value.split(',')) for (const style of blockedStyles(policy, needed)) blocked.add(style);
  }
  if (blocked.size === 0) return;
  const missing = needed.filter((style) => blocked.has(style)).map((style) => `${INLINE_STYLE_HASHES[style]} (INLINE_STYLE_HASHES.${style})`);
  throw new Error(
    `pages: the default document writes inline <style> blocks that the Content-Security-Policy in headers blocks; ` +
      `add ${missing.join(' and ')} to style-src (or style-src-elem), or 'unsafe-inline' if the directive has no hash or nonce ` +
      `(browsers ignore 'unsafe-inline' once any hash or nonce is present)`,
  );
}

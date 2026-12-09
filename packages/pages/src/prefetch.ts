import type { Header } from './headers.js';
import type { StaticFile } from './prerender.js';

/** How links are prefetched: on hover or press (`hover`), as soon as they are in the page (`eager`), or not at all. */
export type Prefetch = 'hover' | 'eager' | false;

/**
 * How the speculation rules reach the browser. `inline` (default) puts a `<script type="speculationrules">` in every
 * page head, which a CSP must allow with `'inline-speculation-rules'`. `header` serves the rules as
 * `/speculation-rules.json` and announces them with the `Speculation-Rules` response header on HTML, so a strict
 * `script-src` needs no keyword.
 */
export type PrefetchRules = 'inline' | 'header';

/** The same-origin path of the rules file in `header` mode. */
export const SPECULATION_RULES_PATH = '/speculation-rules.json';

/** Content type browsers require for a rules file; any other type is ignored. */
export const SPECULATION_RULES_TYPE = 'application/speculationrules+json';

/** The rules JSON both modes serve: same-origin links, skipping `data-no-prefetch`. */
export function speculationRules(prefetch: Exclude<Prefetch, false>): string {
  return JSON.stringify({
    prefetch: [
      {
        where: { and: [{ href_matches: '/*' }, { not: { selector_matches: '[data-no-prefetch]' } }] },
        eagerness: prefetch === 'eager' ? 'eager' : 'moderate',
      },
    ],
  });
}

/** The rules file the static build writes next to the pages (and the app serves at `SPECULATION_RULES_PATH`). */
export function speculationRulesFile(prefetch: Exclude<Prefetch, false>): StaticFile {
  return {
    path: SPECULATION_RULES_PATH,
    file: SPECULATION_RULES_PATH.slice(1),
    body: speculationRules(prefetch),
    contentType: SPECULATION_RULES_TYPE,
  };
}

/** The `Speculation-Rules` header of HTML pages in `header` mode: the rules file, as a quoted URL list. */
export const SPECULATION_RULES_HEADER: Header = { name: 'Speculation-Rules', value: `"${SPECULATION_RULES_PATH}"` };

/**
 * Checks the prefetch options against the security headers before anything is built. `prefetchRules` only means
 * something with `prefetch`. The inline mode is refused under a Content-Security-Policy that does not allow it, so the
 * prefetch cannot silently stop working: the message names the header mode as the fix.
 */
export function validatePrefetch(prefetch: Prefetch | undefined, rules: PrefetchRules | undefined, headers: readonly Header[]): void {
  if (rules !== undefined && (prefetch === undefined || prefetch === false)) {
    throw new Error(`pages: prefetchRules needs prefetch ('hover' or 'eager')`);
  }
  if (prefetch === undefined || prefetch === false || rules === 'header') return;
  const csp = headers.find(({ name }) => name.toLowerCase() === 'content-security-policy');
  if (csp !== undefined && !csp.value.includes(`'inline-speculation-rules'`)) {
    throw new Error(
      `pages: prefetch injects an inline speculation-rules script, which the Content-Security-Policy in headers blocks; ` +
        `set prefetchRules: 'header', or add 'inline-speculation-rules' to script-src`,
    );
  }
}

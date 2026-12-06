import { h } from 'preact';
import type { ComponentType } from 'preact';
import { renderToString } from 'preact-render-to-string';
import { collectIslands, ISLAND_TAG } from './island.js';

/** Files the HTML links: the client entry (only on pages with islands), always-on scripts and stylesheets. */
export interface PageAssets {
  /** Module scripts that hydrate islands; left out of pages that render none. */
  readonly scripts?: readonly string[];
  /** Module scripts every page loads (the Vite client in dev). */
  readonly always?: readonly string[];
  readonly styles?: readonly string[];
}

/** Pieces of one page, for a custom `document`. */
export interface DocumentParts {
  readonly lang: string;
  readonly title: string;
  /** `<link>` and `<script>` tags, already escaped. */
  readonly head: string;
  /** The rendered page. */
  readonly body: string;
}

/** Escapes text for HTML content and attribute values. */
export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
}

/** The HTML shell around every page. */
export function defaultDocument(parts: DocumentParts): string {
  return (
    `<!doctype html><html lang="${escapeHtml(parts.lang)}"><head><meta charset="utf-8">` +
    `<meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(parts.title)}</title>` +
    `<style>${ISLAND_TAG}{display:contents}</style>${parts.head}</head><body>${parts.body}</body></html>`
  );
}

export interface RenderOptions {
  readonly title: string;
  readonly lang: string;
  readonly assets: PageAssets;
  readonly document: (parts: DocumentParts) => string;
  /** Extra tags for the head, already escaped (view transitions, speculation rules). */
  readonly head?: string;
  /** HTML added at the end of the body (the dev overlay). */
  readonly after?: string;
}

/** How links are prefetched: on hover or press (`hover`), as soon as they are in the page (`eager`), or not at all. */
export type Prefetch = 'hover' | 'eager' | false;

/**
 * Head tags for page navigation with no JavaScript: a cross-document view transition between pages of the same
 * origin, and speculation rules that prefetch same-origin links (skipped for links marked `data-no-prefetch`).
 * Under a Content-Security-Policy, the inline speculation rules need `script-src 'inline-speculation-rules'`.
 */
export function navigationHead(options: { readonly viewTransitions?: boolean; readonly prefetch?: Prefetch }): string {
  let head = options.viewTransitions === true ? '<style>@view-transition{navigation:auto}</style>' : '';
  if (options.prefetch !== undefined && options.prefetch !== false) {
    const rules = {
      prefetch: [
        {
          where: { and: [{ href_matches: '/*' }, { not: { selector_matches: '[data-no-prefetch]' } }] },
          eagerness: options.prefetch === 'eager' ? 'eager' : 'moderate',
        },
      ],
    };
    head += `<script type="speculationrules">${JSON.stringify(rules)}</script>`;
  }
  return head;
}

/** Full HTML of one page; scripts that hydrate islands only when the page rendered one. */
export function renderPage(component: ComponentType<never>, props: unknown, options: RenderOptions): string {
  const { result: body, islands } = collectIslands(() => renderToString(h(component, props as never)));
  const { assets } = options;
  const scripts = [...(assets.always ?? []), ...(islands.size > 0 ? (assets.scripts ?? []) : [])];
  const head =
    (assets.styles ?? []).map((href) => `<link rel="stylesheet" href="${escapeHtml(href)}">`).join('') +
    scripts.map((src) => `<script type="module" src="${escapeHtml(src)}"></script>`).join('') +
    (options.head ?? '');
  return options.document({ lang: options.lang, title: options.title, head, body: body + (options.after ?? '') });
}

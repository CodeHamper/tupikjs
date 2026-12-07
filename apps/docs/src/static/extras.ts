import { ogCards, ogImagePath } from '@site-data/og';
import { uiDocMdHref, uiDocs } from '@site-data/ui';

/** Share images: one PNG per page, at the path `ogImagePath` gives and the pages advertise. */
const OG_PATHS = ogCards.map((card) => ogImagePath(card.path));

/** Markdown twin of every UI docs page, in both languages. */
const UI_MARKDOWN_PATHS = uiDocs.flatMap((doc) => [uiDocMdHref(doc.slug), uiDocMdHref(doc.slug, 'pt-BR')]);

/** Files about the UI package for agents, generated from the package and the docs data. */
const UI_LLMS_PATHS = ['/ui/llms.txt', '/ui/llms-full.txt', '/ui/AGENTS.md'] as const;

/**
 * Static routes owned by the extras phase: metrics, the Open Graph images, the UI Markdown pages
 * and the UI llms files. The root /llms.txt and /llms-full.txt are build copies of
 * scripts/build-llms.mjs, not app routes, so they are not listed here.
 */
export function paths(): readonly string[] {
  return ['/metrics/', ...OG_PATHS, ...UI_MARKDOWN_PATHS, ...UI_LLMS_PATHS];
}

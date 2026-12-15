import { ogCards, ogImagePath } from '@site-data/og';

/** Share images: one PNG per page, at the path `ogImagePath` gives and the pages advertise. */
const OG_PATHS = ogCards.map((card) => ogImagePath(card.path));

/** Files about the UI package for agents, generated from the package and the docs data. */
const UI_LLMS_PATHS = ['/ui/llms.txt', '/ui/llms-full.txt', '/ui/AGENTS.md'] as const;

/**
 * Static routes owned by the extras phase: metrics, benchmarks, the Open Graph images and the UI llms files.
 * The UI Markdown twins come from their own routes, and the root /llms.txt and /llms-full.txt are
 * build copies of scripts/build-llms.mjs, not app routes.
 */
export function paths(): readonly string[] {
  return ['/metrics/', '/benchmarks/', ...OG_PATHS, ...UI_LLMS_PATHS];
}

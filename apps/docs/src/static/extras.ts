import { ogCards, ogImagePath } from '@site-data/og';

/** Share images: one PNG per page, at the path `ogImagePath` gives and the pages advertise. */
const OG_PATHS = ogCards.map((card) => ogImagePath(card.path));

/** Files about the UI package for agents, generated from the package and the docs data. */
const UI_LLMS_PATHS = ['/ui/llms.txt', '/ui/llms-full.txt', '/ui/AGENTS.md', '/ui/manifest.json'] as const;

/** The llms.txt index of the documentation, generated from the docs entries. */
const DOCS_LLMS_PATHS = ['/docs/llms.txt'] as const;

/**
 * Static routes owned by the extras phase: metrics, benchmarks, the Open Graph images and the llms files of the
 * docs and of the UI. The Markdown twins come from their own routes, and the root /llms.txt and /llms-full.txt are
 * build copies of scripts/build-llms.mjs, not app routes.
 */
export function paths(): readonly string[] {
  return ['/metrics/', '/benchmarks/', ...OG_PATHS, ...DOCS_LLMS_PATHS, ...UI_LLMS_PATHS];
}

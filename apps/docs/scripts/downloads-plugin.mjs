/**
 * Vite plugin that refreshes src/data/downloads.json before a production build reads it, so every
 * `vite build` of the site collects the npm downloads, whichever command started it.
 *
 * prebuild-downloads.mjs decides if the collection runs (`CF_PAGES=1` or `TUPIK_FETCH_DOWNLOADS=1`) and
 * turns any failure into a warning. `turbo run build` (the root `pnpm build`) hides both variables from the
 * task, so it never collects: use `pnpm --filter @tupik/docs build` or `vite build`.
 */
import { prebuildDownloads } from './prebuild-downloads.mjs';

const COLLECTED = Symbol.for('tupik.docs.downloads-collected');

/**
 * Vite resolves the config again for each environment (client, ssr) and reloads this module when it does,
 * so the "already ran" mark lives on `globalThis`, not in the module or in the plugin instance.
 */
export function downloadsPlugin({ collect = prebuildDownloads, scope = globalThis } = {}) {
  return {
    name: 'tupik-docs:downloads',
    apply: 'build',
    configResolved() {
      if (scope[COLLECTED]) return;
      scope[COLLECTED] = true;
      collect();
    },
  };
}

import { uiAssetPaths } from '../lib/ui-assets.js';

/** Static files owned by the base: the `@tupik/ui*` package assets, templates, blocks and the site script. */
export function paths(): readonly string[] {
  return uiAssetPaths();
}

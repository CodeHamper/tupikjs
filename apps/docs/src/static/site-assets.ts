import { siteCssPaths } from '../lib/site-assets.js';

/** Site stylesheet files written by the static build. */
export function paths(): readonly string[] {
  return siteCssPaths();
}

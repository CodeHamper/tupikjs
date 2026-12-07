import { TEMPLATE_MEDIA } from '../lib/template-media.js';

/** Static files of the templates marketplace: the card images copied from the repository. */
export function paths(): readonly string[] {
  return Object.keys(TEMPLATE_MEDIA).map((file) => `/examples/media/${file}`);
}

import { uiDocs } from '@site-data/ui';
import { UI_CATALOG_PATH } from '@site-data/ui/catalog';
import { allIframeExamples } from '../components/ui-docs/examples.js';

/** Every route of the UI group: home, component catalog and example iframes. Package files live in `ui-assets.ts`. */
export function paths(): readonly string[] {
  return ['/ui/', UI_CATALOG_PATH, ...allIframeExamples(uiDocs).map(({ slug, id }) => `/ui/examples/${slug}/${id}/`)];
}

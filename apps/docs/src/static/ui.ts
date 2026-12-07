import { uiDocs } from '@site-data/ui';
import { allIframeExamples } from '../components/ui-docs/examples.js';

/** Every route of the UI group: home, docs and example iframes. Package files live in `ui-assets.ts`. */
export function paths(): readonly string[] {
  return [
    '/ui/',
    ...uiDocs.map((doc) => `/ui/docs/${doc.slug}/`),
    ...allIframeExamples(uiDocs).map(({ slug, id }) => `/ui/examples/${slug}/${id}/`),
  ];
}

import { definePage, notFound } from '@tupik/pages';
import { z } from 'zod';
import { uiDocs } from '@site-data/ui';
import { allIframeExamples, findIframeExample } from '../../../../components/ui-docs/examples.js';
import { exampleDocument } from '../../../../components/ui-docs/example-page.js';

const ExampleProps = z.object({ slug: z.string(), id: z.string() });

export default definePage({
  access: 'public',
  props: ExampleProps,
  prerender: () => allIframeExamples(uiDocs).map(({ slug, id }) => ({ slug, id })),
  load: ({ params }) => {
    const entry = findIframeExample(uiDocs, params.slug ?? '', params.id ?? '');
    if (!entry) return notFound();
    return new Response(exampleDocument(entry.block), {
      headers: { 'content-type': 'text/html; charset=utf-8' },
    });
  },
  component: () => null,
});

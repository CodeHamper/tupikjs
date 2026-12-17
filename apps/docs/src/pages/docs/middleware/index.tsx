import { classify } from '@tupik/core';
import { definePage, notFound } from '@tupik/pages';
import { z } from 'zod';
import { docs } from '@site-data/docs';
import type { DocPage } from '@site-data/docs';
import { l } from '@site-data/i18n';
import { Overview } from '../../../components/middleware/Overview.js';
import { docMdHref } from '../../../lib/doc-markdown.js';
import { pageHead } from '../../../lib/head.js';

// zod stays here: z.custom (a typed guard over a data object) is outside the builders
const OverviewProps = classify(
  z.object({
    doc: z.custom<DocPage>((value) => typeof value === 'object' && value !== null),
  }),
  {},
  { fields: ['doc'] },
);

type OverviewData = z.infer<typeof OverviewProps>;

function OverviewPage({ doc }: OverviewData) {
  return <Overview doc={doc} />;
}

export default definePage({
  access: 'public',
  props: OverviewProps,
  prerender: true,
  load: () => {
    const doc = docs.find((entry) => entry.slug === 'middleware');
    return doc ? { doc } : notFound();
  },
  title: (props) => `${props.doc.title.en} · Tupik docs`,
  head: (props) =>
    pageHead({
      title: l(`${props.doc.title.en} · Tupik docs`, `${props.doc.title.pt} · Documentação Tupik`),
      description: props.doc.description,
      path: '/docs/middleware/',
      markdown: docMdHref(props.doc.slug),
    }),
  component: OverviewPage,
});

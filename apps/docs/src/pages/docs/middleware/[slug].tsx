import { classify } from '@tupik/core';
import { definePage, notFound } from '@tupik/pages';
import { z } from 'zod';
import { docs } from '@site-data/docs';
import type { DocPage } from '@site-data/docs';
import { l } from '@site-data/i18n';
import { middlewareGuides } from '@site-data/middleware-guides';
import type { MiddlewareGuide } from '@site-data/middleware-guides';
import { GuideSections } from '../../../components/GuideSections.js';
import { GuideDoc } from '../../../components/middleware/GuideDoc.js';
import { handWritten } from '../../../components/middleware/pages/index.js';
import { DocPage as DocArticle } from '../../../components/shell/DocPage.js';
import { docMdHref } from '../../../lib/doc-markdown.js';
import { pageHead } from '../../../lib/head.js';
import { stringParam } from '../../../lib/params.js';

// zod stays here: z.custom (a typed guard over a data object) is outside the builders
const MiddlewareProps = classify(
  z.object({
    path: z.string(),
    doc: z.custom<DocPage>((value) => typeof value === 'object' && value !== null),
    guide: z.custom<MiddlewareGuide | null>((value) => value === null || typeof value === 'object'),
  }),
  {},
  { fields: ['path', 'doc', 'guide'] },
);

type MiddlewareData = z.infer<typeof MiddlewareProps>;

function MiddlewarePage({ path, doc, guide }: MiddlewareData) {
  if (guide) return <GuideDoc doc={doc} guide={guide} />;

  const content = handWritten[path];
  if (!content) return null;

  return (
    <DocArticle doc={doc} lead={content.lead}>
      <GuideSections sections={content.sections} />
    </DocArticle>
  );
}

export default definePage({
  access: 'public',
  props: MiddlewareProps,
  prerender: () => [
    ...Object.keys(handWritten).map((slug) => ({ slug })),
    ...middlewareGuides.map((guide) => ({ slug: guide.slug })),
  ],
  load: (ctx) => {
    const path = stringParam(ctx, 'slug').replace(/\/+$/, '');
    const doc = docs.find((entry) => entry.slug === `middleware/${path}`);
    if (!doc) return notFound();

    const guide = middlewareGuides.find((entry) => entry.slug === path) ?? null;
    if (!guide && !handWritten[path]) return notFound();

    return { path, doc, guide };
  },
  title: (props) => `${props.doc.title.en} · Tupik docs`,
  head: (props) =>
    pageHead({
      title: l(`${props.doc.title.en} · Tupik docs`, `${props.doc.title.pt} · Documentação Tupik`),
      description: props.doc.description,
      path: `/docs/middleware/${props.path}/`,
      markdown: docMdHref(props.doc.slug),
    }),
  component: MiddlewarePage,
});

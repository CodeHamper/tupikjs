import { classify } from '@tupik/core';
import { definePage, notFound } from '@tupik/pages';
import { z } from 'zod';
import { contentGuides } from '@site-data/content';
import { docs } from '@site-data/docs';
import type { DocPage as DocEntry } from '@site-data/docs';
import type { ContentGuide } from '@site-data/guide-blocks';
import { l } from '@site-data/i18n';
import { GuideSections } from '../../components/GuideSections.js';
import { DocPage } from '../../components/shell/DocPage.js';
import { pageHead } from '../../lib/head.js';
import { isDocPage } from '../../lib/doc-data.js';
import { stringParam } from '../../lib/params.js';

// zod stays here: z.custom (a typed guard over a data object) is outside the builders
const DocsProps = classify(
  z.object({
    path: z.string(),
    doc: z.custom<DocEntry>(isDocPage),
    guide: z.custom<ContentGuide>((value) => typeof value === 'object' && value !== null),
  }),
  {},
  { fields: ['path', 'doc', 'guide'] },
);
type DocsData = z.infer<typeof DocsProps>;

interface ResolvedGuide {
  readonly doc: DocEntry;
  readonly guide: ContentGuide;
}

function resolveGuide(path: string): ResolvedGuide | undefined {
  const guide = contentGuides.find((entry) => entry.slug === path);
  const doc = docs.find((entry) => entry.slug === path);
  if (!guide || !doc) return undefined;
  return { doc, guide };
}

function GuideRoute({ doc, guide }: DocsData) {
  return (
    <DocPage doc={doc} lead={guide.lead}>
      <GuideSections sections={guide.sections} />
    </DocPage>
  );
}

export default definePage({
  access: 'public',
  props: DocsProps,
  prerender: () => [{ path: 'security' }],
  load: (ctx) => {
    const path = stringParam(ctx, 'path').replace(/\/+$/, '');
    const resolved = resolveGuide(path);
    if (!resolved) return notFound();
    return { path, doc: resolved.doc, guide: resolved.guide };
  },
  title: (props) => `${props.doc.title.en} · Tupik docs`,
  head: (props) =>
    pageHead({
      title: l(`${props.doc.title.en} · Tupik docs`, `${props.doc.title.pt} · Documentação Tupik`),
      description: props.doc.description,
      path: `/docs/${props.path}/`,
    }),
  component: GuideRoute,
});

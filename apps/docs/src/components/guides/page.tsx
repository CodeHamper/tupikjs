import { classify } from '@tupik/core';
import { definePage, notFound } from '@tupik/pages';
import { z } from 'zod';
import { contentGuides } from '@site-data/content';
import { docs } from '@site-data/docs';
import type { DocPage as DocEntry } from '@site-data/docs';
import type { ContentGuide } from '@site-data/guide-blocks';
import { l } from '@site-data/i18n';
import { GuideSections } from '../GuideSections.js';
import { DocPage } from '../shell/DocPage.js';
import { isDocPage } from '../../lib/doc-data.js';
import { docMdHref } from '../../lib/doc-markdown.js';
import { pageHead } from '../../lib/head.js';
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

/**
 * The page of the guides written as data, for one folder of /docs: `''` serves `/docs/<slug>/` and `'recipes'`
 * serves `/docs/recipes/<slug>/`, as `'ui-native'` does for `/docs/ui-native/<slug>/`. The route file is `[slug].tsx`, next to the Markdown twins of the same folder.
 */
export function defineGuidePage(folder: '' | 'recipes' | 'ui-native') {
  const prefix = folder === '' ? '' : `${folder}/`;
  return definePage({
    access: 'public',
    props: DocsProps,
    prerender: () =>
      contentGuides
        .filter((guide) => guide.slug.startsWith(prefix) && !guide.slug.slice(prefix.length).includes('/'))
        .map((guide) => ({ slug: guide.slug.slice(prefix.length) })),
    load: (ctx) => {
      const path = `${prefix}${stringParam(ctx, 'slug')}`;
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
        markdown: docMdHref(props.path),
      }),
    component: GuideRoute,
  });
}

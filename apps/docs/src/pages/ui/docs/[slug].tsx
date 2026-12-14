import { classify } from '@tupik/core';
import { definePage, notFound } from '@tupik/pages';
import { z } from 'zod';
import { l } from '@site-data/i18n';
import { uiDocMdHref, uiDocs, uiGroups, type UiDocPage, type UiGroup } from '@site-data/ui';
import { T } from '../../../components/shell/T.js';
import { UiBlocks } from '../../../components/ui-docs/UiBlocks.js';
import { UiDocShell } from '../../../components/ui-docs/UiDocShell.js';
import { pageHead } from '../../../lib/head.js';

// zod stays here: z.custom (a typed guard over a data object) is outside the builders
const UiDocProps = classify(
  z.object({
    slug: z.string(),
    doc: z.custom<UiDocPage>((value) => typeof value === 'object' && value !== null),
    group: z.custom<UiGroup>((value) => typeof value === 'object' && value !== null).optional(),
  }),
  {},
  { fields: ['slug', 'doc', 'group'] },
);

type UiDocData = z.infer<typeof UiDocProps>;

function resolveDoc(slug: string): { slug: string; doc: UiDocPage; group?: UiGroup } | undefined {
  const doc = uiDocs.find((entry) => entry.slug === slug);
  if (!doc) return undefined;
  const group = uiGroups.find((entry) => entry.id === doc.group);
  return group ? { slug, doc, group } : { slug, doc };
}

function UiDoc({ doc }: UiDocData) {
  return (
    <UiDocShell page={doc}>
      {doc.sections.map((section) => (
        <section class="doc-section" id={section.id} key={section.id}>
          <h2 class="doc-h2">
            <a href={`#${section.id}`}>
              <T en={section.title.en} pt={section.title.pt} />
            </a>
          </h2>
          <UiBlocks blocks={section.blocks} examplePath={`/ui/examples/${doc.slug}/${section.id}-`} />
        </section>
      ))}
    </UiDocShell>
  );
}

export default definePage({
  access: 'public',
  props: UiDocProps,
  prerender: () => uiDocs.map(({ slug }) => ({ slug })),
  load: (ctx) => resolveDoc(ctx.params['slug'] ?? '') ?? notFound(),
  title: (props) => `${props.doc.title.en} · Tupik UI`,
  head: (props) => ({
    ...pageHead({
      title: l(`${props.doc.title.en} · Tupik UI`, `${props.doc.title.pt} · Tupik UI`),
      description: props.doc.description,
      path: `/ui/docs/${props.slug}/`,
    }),
    links: [{ rel: 'alternate', type: 'text/markdown', href: uiDocMdHref(props.slug) }],
  }),
  component: UiDoc,
});

import type { ComponentChildren } from 'preact';
import { classify } from '@tupik/core';
import { definePage } from '@tupik/pages';
import { z } from 'zod';
import { docs, type DocPage } from '@site-data/docs';
import { l, type Localized } from '@site-data/i18n';
import { DocPage as DocArticle } from '../shell/DocPage.js';
import { docMdHref } from '../../lib/doc-markdown.js';
import { pageHead } from '../../lib/head.js';
import { isDocPage } from '../../lib/doc-data.js';

/** The docs layout reads `page.props.doc`, so every hand-written page carries its entry. */
// zod stays here: z.custom (a typed guard over a data object) is outside the builders
const DocProps = classify(
  z.object({
    doc: z.custom<DocPage>(isDocPage),
  }),
  {},
  { fields: ['doc'] },
);

type DocData = z.infer<typeof DocProps>;

export interface FrameworkDocOptions {
  readonly slug: string;
  readonly lead: Localized;
  readonly children: ComponentChildren;
}

function entry(slug: string): DocPage {
  const doc = docs.find((candidate) => candidate.slug === slug);
  if (!doc) throw new Error(`Unknown framework docs page: ${slug}`);
  return doc;
}

/** Builds a static docs page: the shared article, its sidebar entry and the current head. */
export function defineFrameworkDocPage({ slug, lead, children }: FrameworkDocOptions) {
  const doc = entry(slug);

  function Article() {
    return (
      <DocArticle doc={doc} lead={lead}>
        {children}
      </DocArticle>
    );
  }

  return definePage({
    access: 'public',
    props: DocProps,
    prerender: true,
    load: (): DocData => ({ doc }),
    title: `${doc.title.en} · Tupik docs`,
    head: pageHead({
      title: l(`${doc.title.en} · Tupik docs`, `${doc.title.pt} · Documentação Tupik`),
      description: doc.description,
      path: `/docs/${doc.slug}/`,
      markdown: docMdHref(doc.slug),
    }),
    component: Article,
  });
}

import { classify } from '@tupik/core';
import { definePage, notFound } from '@tupik/pages';
import { z } from 'zod';
import { l } from '@site-data/i18n';
import { uiDocHref, uiDocs, uiGroups } from '@site-data/ui';
import type { UiDocPage, UiGroup } from '@site-data/ui';
import { T } from '../../../components/T.js';
import { UiBlocks } from '../../../components/UiBlocks.js';
import { pageHead } from '../../../lib/head.js';
import { stringParam } from '../../../lib/params.js';

/**
 * The loader resolves the doc and its group once; the schema declares every field it returns.
 * The custom fields have no JSON Schema, so `classify` lists them and the shaper keeps doc/group whole.
 */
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

function resolveDoc(slug: string): UiDocPage | undefined {
  return uiDocs.find((entry) => entry.slug === slug);
}

const NAV_GROUPS = uiGroups
  .map((entry) => ({ ...entry, pages: uiDocs.filter((doc) => doc.group === entry.id) }))
  .filter((entry) => entry.pages.length > 0);

function UiDoc({ doc: page, group }: UiDocData) {
  return (
    <div class="container container-wide doc-layout">
      <aside class="doc-sidebar" aria-label="Documentation" data-aria-en="Documentation" data-aria-pt="Documentação">
        {NAV_GROUPS.map((entry) => (
          <div class="sidebar-section" key={entry.id}>
            <p class="sidebar-label">
              <T en={entry.title.en} pt={entry.title.pt} />
            </p>
            {entry.pages.map((doc) => (
              <a class="sidebar-link" href={uiDocHref(doc.slug)} aria-current={doc.slug === page.slug ? 'page' : undefined} key={doc.slug}>
                <T en={doc.title.en} pt={doc.title.pt} />
              </a>
            ))}
          </div>
        ))}
      </aside>
      <div class="doc-main">
        <article class="doc-article">
          <header class="doc-header">
            <nav aria-label="Breadcrumb" data-aria-en="Breadcrumb" data-aria-pt="Trilha">
              <ol class="breadcrumb">
                <li>
                  <a href="/">Tupik</a>
                </li>
                {group && (
                  <li>
                    <T en={group.title.en} pt={group.title.pt} />
                  </li>
                )}
              </ol>
            </nav>
            <h1 class="headline">
              <T en={page.title.en} pt={page.title.pt} />
            </h1>
            <p class="lead">
              <T en={page.description.en} pt={page.description.pt} />
            </p>
          </header>
          {page.sections.map((section) => (
            <section class="doc-section" id={section.id} key={section.id}>
              <h2 class="doc-h2">
                <a href={`#${section.id}`}>
                  <T en={section.title.en} pt={section.title.pt} />
                </a>
              </h2>
              <UiBlocks blocks={section.blocks} />
            </section>
          ))}
        </article>
      </div>
    </div>
  );
}

export default definePage({
  access: 'public',
  props: UiDocProps,
  prerender: () => [{ slug: 'buttons' }],
  load: (ctx) => {
    const slug = stringParam(ctx, 'slug').replace(/\/+$/, '');
    const doc = resolveDoc(slug);
    if (!doc) return notFound();
    const group = uiGroups.find((entry) => entry.id === doc.group);
    return { slug, doc, ...(group ? { group } : {}) };
  },
  title: (props) => `${props.doc.title.en} · Tupik UI`,
  head: (props) =>
    pageHead({
      title: l(`${props.doc.title.en} · Tupik UI`, `${props.doc.title.pt} · Tupik UI`),
      description: props.doc.description,
      path: `/ui/docs/${props.slug}/`,
    }),
  component: UiDoc,
});

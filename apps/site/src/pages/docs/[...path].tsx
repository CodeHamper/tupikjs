import { classify } from '@tupik/core';
import { definePage, notFound } from '@tupik/pages';
import { z } from 'zod';
import { contentGuides } from '@site-data/content';
import { docSections, docs } from '@site-data/docs';
import type { DocPage } from '@site-data/docs';
import type { ContentGuide } from '@site-data/guide-blocks';
import { l } from '@site-data/i18n';
import { GuideSections } from '../../components/GuideSections.js';
import { T } from '../../components/T.js';
import { pageHead } from '../../lib/head.js';
import { stringParam } from '../../lib/params.js';

/**
 * The loader resolves the guide and doc once; the schema declares all three fields it returns.
 * The custom fields have no JSON Schema, so `classify` lists them and the shaper keeps doc/guide whole.
 */
const DocsProps = classify(
  z.object({
    path: z.string(),
    doc: z.custom<DocPage>((value) => typeof value === 'object' && value !== null),
    guide: z.custom<ContentGuide>((value) => typeof value === 'object' && value !== null),
  }),
  {},
  { fields: ['path', 'doc', 'guide'] },
);
type DocsData = z.infer<typeof DocsProps>;

interface ResolvedGuide {
  readonly doc: DocPage;
  readonly guide: ContentGuide;
}

function resolveGuide(path: string): ResolvedGuide | undefined {
  const guide = contentGuides.find((entry) => entry.slug === path);
  const doc = docs.find((entry) => entry.slug === path);
  if (!guide || !doc) return undefined;
  return { doc, guide };
}

const NAV_SECTIONS = [...docSections].sort((a, b) => a.order - b.order);

function DocsPage({ doc, guide }: DocsData) {
  return (
    <div class="docs-shell">
      <nav class="docs-sidebar" aria-label="Documentation guides" data-aria-en="Documentation guides" data-aria-pt="Guias de documentação">
        <p class="docs-sidebar__title">~/docs</p>
        {NAV_SECTIONS.map((section) => {
          const pages = docs.filter((entry) => entry.section === section.id);
          if (pages.length === 0) return null;
          return (
            <details class="docs-nav__group" data-docs-section={section.id} open={section.id === doc.section} key={section.id}>
              <summary class="docs-nav__summary">
                <T en={section.title.en} pt={section.title.pt} />
              </summary>
              <ul>
                {pages.map((entry) => (
                  <li key={entry.slug}>
                    <a
                      href={`/docs/${entry.slug}/`}
                      class={entry.slug === doc.slug ? 'is-current' : undefined}
                      aria-current={entry.slug === doc.slug ? 'page' : undefined}
                    >
                      <T en={entry.title.en} pt={entry.title.pt} />
                    </a>
                  </li>
                ))}
              </ul>
            </details>
          );
        })}
      </nav>
      <div class="docs-article">
        <nav class="docs-breadcrumb" aria-label="Breadcrumb" data-aria-en="Breadcrumb" data-aria-pt="Trilha">
          <ol>
            <li>
              <a href="/">
                <T en="Home" pt="Início" />
              </a>
            </li>
            <li aria-current="page">
              <T en={doc.title.en} pt={doc.title.pt} />
            </li>
          </ol>
        </nav>
        <article class="docs-guide">
          <p class="eyebrow">$ cat docs/{guide.slug}.md</p>
          <h1>
            <T en={doc.title.en} pt={doc.title.pt} />
          </h1>
          <p class="lead">
            <T en={guide.lead.en} pt={guide.lead.pt} />
          </p>
          <GuideSections sections={guide.sections} />
        </article>
      </div>
    </div>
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
  component: DocsPage,
});

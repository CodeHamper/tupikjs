import { classify } from '@tupik/core';
import { definePage, notFound } from '@tupik/pages';
import { z } from 'zod';
import { l } from '@site-data/i18n';
import { uiDocMdHref, uiDocs, uiGroups, type UiDocPage, type UiGroup } from '@site-data/ui';
import { uiPageMarkdown } from '@site-lib/ui-page-markdown';
import { T } from '../../../components/shell/T.js';
import { UiBlocks } from '../../../components/ui-docs/UiBlocks.js';
import { UiDocShell } from '../../../components/ui-docs/UiDocShell.js';
import { pageHead } from '../../../lib/head.js';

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

const DOCS_PREFIX = '/ui/docs/';
const MARKDOWN_SUFFIX = '.md';
const PT_MARKDOWN_SUFFIX = '.pt-BR.md';

type DocsRequest =
  | { readonly kind: 'page'; readonly slug: string }
  | { readonly kind: 'markdown'; readonly slug: string; readonly lang: 'en' | 'pt-BR' };

/** Read a single-segment docs request: a page slug or its Markdown twin. */
function readRequest(pathname: string): DocsRequest | undefined {
  if (!pathname.startsWith(DOCS_PREFIX)) return undefined;
  const file = pathname.slice(DOCS_PREFIX.length);
  if (file.endsWith(MARKDOWN_SUFFIX)) {
    const lang = file.endsWith(PT_MARKDOWN_SUFFIX) ? 'pt-BR' : 'en';
    const suffix = lang === 'pt-BR' ? PT_MARKDOWN_SUFFIX : MARKDOWN_SUFFIX;
    const slug = file.slice(0, -suffix.length);
    return slug.length > 0 && !slug.includes('/') ? { kind: 'markdown', slug, lang } : undefined;
  }
  const slug = file.replace(/\/+$/, '');
  return slug.length > 0 && !slug.includes('/') ? { kind: 'page', slug } : undefined;
}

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
  prerender: () => uiDocs.map(({ slug }) => ({ file: slug })),
  load: (ctx) => {
    const url = new URL(ctx.req.url);
    const request = readRequest(url.pathname);
    if (request === undefined) return notFound();
    if (request.kind === 'markdown') {
      const doc = uiDocs.find((entry) => entry.slug === request.slug);
      if (doc === undefined) return notFound();
      return new Response(uiPageMarkdown(doc, request.lang), {
        headers: { 'content-type': 'text/markdown; charset=utf-8' },
      });
    }
    if (!url.pathname.endsWith('/')) {
      return new Response(null, { status: 308, headers: { location: `${url.pathname}/${url.search}` } });
    }
    return resolveDoc(request.slug) ?? notFound();
  },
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

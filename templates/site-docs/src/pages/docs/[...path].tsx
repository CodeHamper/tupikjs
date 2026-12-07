import { classify } from '@tupik/core';
import { definePage } from '@tupik/pages';
import { z } from 'zod';
import { Article } from '../../components/Article.js';
import { Layout } from '../../components/Layout.js';
import { DOC_PAGES, neighbours } from '../../data/docs.js';
import { stringParam } from '../../params.js';

const DocLinkSchema = z.object({ href: z.string(), label: z.string() }).nullable();

// `internalNotes` is secret: the loader returns it, the schema cuts it before the component sees it.
const DocProps = classify(
  z.object({
    slug: z.string(),
    section: z.string(),
    title: z.string(),
    paragraphs: z.array(z.string()),
    internalNotes: z.string(),
    prev: DocLinkSchema,
    next: DocLinkSchema,
  }),
  { internalNotes: 'secret' },
);

export default definePage({
  access: 'public',
  props: DocProps,
  load: (ctx) => {
    const slug = stringParam(ctx, 'path') ?? '';
    const first = DOC_PAGES[0];
    if (slug === '' && first !== undefined) return ctx.redirect('/docs/' + first.slug);
    const page = DOC_PAGES.find((candidate) => candidate.slug === slug);
    if (page === undefined) return new Response('Not found', { status: 404 });
    return { ...page, ...neighbours(slug) };
  },
  title: (page) => page.title,
  component: (page) => (
    <Layout current="/docs">
      <Article slug={page.slug} section={page.section} title={page.title} paragraphs={page.paragraphs} prev={page.prev} next={page.next} />
    </Layout>
  ),
});

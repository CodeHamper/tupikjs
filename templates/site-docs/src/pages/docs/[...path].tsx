import { classify } from '@tupik/core';
import { definePage, notFound } from '@tupik/pages';
import { z } from 'zod';
import { Article } from '../../components/Article.js';
import { Layout } from '../../components/Layout.js';
import { Sidebar } from '../../components/Sidebar.js';
import { Toc } from '../../components/Toc.js';
import { SITE } from '../../config.js';
import { docs, navGroups, neighbours, orderedDocs } from '../../content/collection.js';
import { markdownCopy } from '../../content/feeds.js';
import { stringParam } from '../../params.js';

const TocItem = z.object({ depth: z.number(), id: z.string(), text: z.string() });
const DocLink = z.object({ href: z.string(), label: z.string() }).nullable();

// `internalNotes` is secret. The collection already cuts it; declaring it here too means a loader that returns it cannot leak it.
const DocProps = classify(
  z.object({
    slug: z.string(),
    title: z.string(),
    description: z.string(),
    section: z.string(),
    updated: z.string(),
    html: z.string(),
    toc: z.array(TocItem),
    editHref: z.string(),
    prev: DocLink,
    next: DocLink,
    internalNotes: z.string().optional(),
  }),
  { internalNotes: 'secret' },
);

export default definePage({
  access: 'public',
  props: DocProps,
  prerender: () => orderedDocs().map((entry) => ({ path: entry.slug })),
  load: (ctx) => {
    const path = stringParam(ctx, 'path') ?? '';
    const first = orderedDocs()[0];
    if (path === '' && first !== undefined) return ctx.redirect('/docs/' + first.slug);
    // `/docs/<slug>.md` is the Markdown copy of the page (the static build writes one per page, see `staticPaths`).
    const markdown = path.endsWith('.md');
    const slug = markdown ? path.slice(0, -'.md'.length) : path;
    const entry = docs.get(slug);
    if (entry === undefined) return markdown ? new Response('Not found', { status: 404 }) : notFound();
    if (markdown) return new Response(markdownCopy(entry), { headers: { 'content-type': 'text/markdown; charset=utf-8' } });
    return {
      slug: entry.slug,
      title: entry.data.title,
      description: entry.data.description,
      section: entry.data.section,
      updated: entry.data.updated,
      html: entry.html,
      toc: entry.toc,
      editHref: SITE.editBase + entry.slug + (entry.Content === undefined ? '.md' : '.mdx'),
      ...neighbours(slug),
    };
  },
  title: (page) => `${page.title} · ${SITE.name}`,
  head: (page) => ({
    description: page.description,
    canonical: `${SITE.origin}/docs/${page.slug}`,
    meta: [{ property: 'og:title', content: page.title }],
  }),
  component: (page) => {
    // An MDX page has a component and no HTML. It cannot travel in the props (they are JSON), so it is read here.
    const Content = docs.get(page.slug)?.Content;
    return (
      <Layout>
        <div class="container section grid gap-10 lg:grid-cols-4">
          <Sidebar groups={navGroups()} current={page.slug} />
          <Article
            slug={page.slug}
            title={page.title}
            description={page.description}
            section={page.section}
            updated={page.updated}
            html={page.html}
            editHref={page.editHref}
            prev={page.prev}
            next={page.next}
          >
            {Content === undefined ? undefined : <Content />}
          </Article>
          <Toc items={page.toc} />
        </div>
      </Layout>
    );
  },
});

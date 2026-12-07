import type { FileMap } from '../templates.js';
import { PARAMS_FILES } from './shared.js';

/** The `docs` theme: a documentation site with a sidebar, an article page and previous/next links. */

const CONFIG = (brand: string): string => `import type { FooterGroup } from './components/Footer.js';
import type { NavLink } from './components/Navbar.js';

export const SITE = {
  name: ${JSON.stringify(brand)},
  tagline: 'Documentation, rendered on the server.',
} as const;

export const NAV_LINKS: readonly NavLink[] = [{ href: '/docs', label: 'Docs' }];

export const FOOTER_GROUPS: readonly FooterGroup[] = [
  {
    title: 'Docs',
    links: [
      { href: '/docs/introduction', label: 'Introduction' },
      { href: '/docs/installation', label: 'Installation' },
    ],
  },
];
`;

const DATA: FileMap = {
  'src/data/docs.ts': `export interface DocPage {
  readonly slug: string;
  readonly section: string;
  readonly title: string;
  readonly paragraphs: readonly string[];
  /** Internal: the docs page marks it \`secret\`, so it never reaches the HTML. */
  readonly internalNotes: string;
}

export interface DocLink {
  readonly href: string;
  readonly label: string;
}

/** Sidebar order: each section lists the pages that name it. */
export const SECTIONS: readonly string[] = ['Start', 'Guides'];

// DEMO DATA: replace with your documentation (markdown files, a CMS or a database).
export const DOC_PAGES: readonly DocPage[] = [
  {
    slug: 'introduction',
    section: 'Start',
    title: 'Introduction',
    paragraphs: ['Welcome. These pages are rendered on the server and ship no JavaScript except the feedback buttons.'],
    internalNotes: 'DEMO_NOTE_NOT_PUBLIC: rewrite the intro.',
  },
  {
    slug: 'installation',
    section: 'Start',
    title: 'Installation',
    paragraphs: ['Install the packages, then run the dev server.', 'The build writes the client to dist/client and the server to dist/server.'],
    internalNotes: 'DEMO_NOTE_NOT_PUBLIC: add the Windows steps.',
  },
  {
    slug: 'writing-pages',
    section: 'Guides',
    title: 'Writing pages',
    paragraphs: ['Every file under src/pages is a route. Every page declares who may open it.'],
    internalNotes: 'DEMO_NOTE_NOT_PUBLIC: add an access example.',
  },
  {
    slug: 'deploying',
    section: 'Guides',
    title: 'Deploying',
    paragraphs: ['Serve dist/client and dist/server with Node, or deploy the same build to Cloudflare Workers.'],
    internalNotes: 'DEMO_NOTE_NOT_PUBLIC: link the platform guides.',
  },
];

/** Previous and next page in reading order (the order of DOC_PAGES). */
export function neighbours(slug: string): { readonly prev: DocLink | null; readonly next: DocLink | null } {
  const index = DOC_PAGES.findIndex((page) => page.slug === slug);
  const link = (page: DocPage | undefined): DocLink | null => (page === undefined ? null : { href: '/docs/' + page.slug, label: page.title });
  return { prev: link(DOC_PAGES[index - 1]), next: link(DOC_PAGES[index + 1]) };
}
`,
};

const COMPONENTS: FileMap = {
  'src/components/Sidebar.tsx': `import { DOC_PAGES, SECTIONS } from '../data/docs.js';

export function Sidebar({ slug }: { readonly slug: string }) {
  return (
    <aside class="stack stack-lg" aria-label="Documentation">
      {SECTIONS.map((section) => (
        <nav key={section} class="sidebar-section" aria-label={section}>
          <p class="sidebar-label">{section}</p>
          {DOC_PAGES.filter((page) => page.section === section).map((page) => (
            <a key={page.slug} class="sidebar-link" href={'/docs/' + page.slug} aria-current={page.slug === slug ? 'page' : undefined}>
              {page.title}
            </a>
          ))}
        </nav>
      ))}
    </aside>
  );
}
`,
  'src/components/DocNav.tsx': `import type { DocLink } from '../data/docs.js';

interface DocNavProps {
  readonly prev: DocLink | null;
  readonly next: DocLink | null;
}

/** Previous and next links under an article; an empty slot keeps the other link on its side. */
export function DocNav({ prev, next }: DocNavProps) {
  return (
    <nav class="cluster cluster-between" aria-label="Pagination">
      {prev === null ? <span /> : <a class="btn" href={prev.href}>{'← ' + prev.label}</a>}
      {next === null ? <span /> : <a class="btn btn-primary" href={next.href}>{next.label + ' →'}</a>}
    </nav>
  );
}
`,
  'src/islands/Helpful.tsx': `import { useState } from 'preact/hooks';
import { island } from '@tupik/pages';

const ANSWERS: readonly string[] = ['Yes', 'No'];

/** Island: "Was this page helpful?" with a thank-you after a click. Props are public JSON. */
function Helpful({ page }: { readonly page: string }) {
  const [answer, setAnswer] = useState<string | null>(null);
  if (answer !== null) return <p class="text-muted">Thanks for the feedback on {page}.</p>;
  return (
    <div class="cluster">
      <span class="text-muted">Was this page helpful?</span>
      {ANSWERS.map((label) => (
        <button key={label} type="button" class="btn btn-sm" onClick={() => setAnswer(label)}>
          {label}
        </button>
      ))}
    </div>
  );
}

export default island('Helpful', Helpful);
`,
  'src/components/Article.tsx': `import Helpful from '../islands/Helpful.js';
import type { DocLink } from '../data/docs.js';
import { DocNav } from './DocNav.js';
import { Sidebar } from './Sidebar.js';

interface ArticleProps {
  readonly slug: string;
  readonly section: string;
  readonly title: string;
  readonly paragraphs: readonly string[];
  readonly prev: DocLink | null;
  readonly next: DocLink | null;
}

/** Sidebar on the left, the article and its previous/next links on the right. */
export function Article({ slug, section, title, paragraphs, prev, next }: ArticleProps) {
  return (
    <div class="container section grid gap-10 lg:grid-cols-4">
      <Sidebar slug={slug} />
      <article class="stack stack-lg lg:col-span-3">
        <div class="stack stack-sm">
          <span class="eyebrow">{section}</span>
          <h1 class="headline">{title}</h1>
        </div>
        <div class="prose">
          {paragraphs.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </div>
        <Helpful page={title} />
        <DocNav prev={prev} next={next} />
      </article>
    </div>
  );
}
`,
};

const PAGES: FileMap = {
  'src/pages/index.tsx': `import { definePage } from '@tupik/pages';
import { Layout } from '../components/Layout.js';
import { DOC_PAGES } from '../data/docs.js';

export default definePage({
  access: 'public',
  component: () => (
    <Layout current="/docs">
      <section class="section">
        <div class="container container-narrow stack stack-lg">
          <span class="eyebrow">Documentation</span>
          <h1 class="display">Everything you need, in order.</h1>
          <div class="grid-auto grid-auto-sm">
            {DOC_PAGES.map((page) => (
              <a key={page.slug} class="card card-link" href={'/docs/' + page.slug}>
                <div class="card-body stack stack-sm">
                  <span class="eyebrow">{page.section}</span>
                  <h2 class="title">{page.title}</h2>
                </div>
              </a>
            ))}
          </div>
        </div>
      </section>
    </Layout>
  ),
});
`,
  'src/pages/docs/[...path].tsx': `import { classify } from '@tupik/core';
import { definePage } from '@tupik/pages';
import { z } from 'zod';
import { Article } from '../../components/Article.js';
import { Layout } from '../../components/Layout.js';
import { DOC_PAGES, neighbours } from '../../data/docs.js';
import { stringParam } from '../../params.js';

const DocLinkSchema = z.object({ href: z.string(), label: z.string() }).nullable();

// \`internalNotes\` is secret: the loader returns it, the schema cuts it before the component sees it.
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
`,
};

const TEST = `import { describe, expect, it } from 'vitest';
import { createSite } from '../src/site.js';
import docs from '../src/pages/docs/[...path].js';
import index from '../src/pages/index.js';

// The page modules are imported directly (no Vite); the keys match import.meta.glob('./pages/**/*.tsx').
const makeApp = () => createSite({ '/pages/index.tsx': index, '/pages/docs/[...path].tsx': docs }, {});

describe('docs', () => {
  it('renders the home page with every doc page', async () => {
    const response = await makeApp().fetch(new Request('http://localhost/'));
    expect(response.status).toBe(200);
    expect(await response.text()).toContain('Installation');
  });

  it('renders an article with sidebar, next link and island, and never the internal notes', async () => {
    const response = await makeApp().fetch(new Request('http://localhost/docs/installation'));
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain('sidebar-link');
    expect(html).toContain('Writing pages');
    expect(html).toContain('data-island="Helpful"');
    expect(html).not.toContain('DEMO_NOTE_NOT_PUBLIC');
  });

  it('answers 404 for an unknown page', async () => {
    expect((await makeApp().fetch(new Request('http://localhost/docs/nope'))).status).toBe(404);
  });
});
`;

export function docsFiles(brand: string): FileMap {
  return { 'src/config.ts': CONFIG(brand), ...PARAMS_FILES, ...DATA, ...COMPONENTS, ...PAGES, 'test/pages.test.ts': TEST };
}

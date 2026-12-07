import type { FileMap } from '../templates.js';
import { PARAMS_FILES } from './shared.js';

/** The `blog` theme: a post list and a post page loaded from a typed array (author email is pii, editor notes are secret). */

const CONFIG = (brand: string): string => `import type { FooterGroup } from './components/Footer.js';
import type { NavLink } from './components/Navbar.js';

export const SITE = {
  name: ${JSON.stringify(brand)},
  tagline: 'Notes on building for the web, written in the open.',
} as const;

export const NAV_LINKS: readonly NavLink[] = [{ href: '/', label: 'Posts' }];

export const FOOTER_GROUPS: readonly FooterGroup[] = [
  {
    title: 'Read',
    links: [{ href: '/', label: 'All posts' }],
  },
];
`;

const DATA: FileMap = {
  'src/data/posts.ts': `export interface Post {
  readonly slug: string;
  readonly title: string;
  readonly excerpt: string;
  /** ISO date (YYYY-MM-DD). */
  readonly date: string;
  readonly authorName: string;
  /** Personal data: the post page marks it \`pii\`. */
  readonly authorEmail: string;
  readonly paragraphs: readonly string[];
  /** Internal: the post page marks it \`secret\`, so it never reaches the HTML. */
  readonly editorNotes: string;
}

// DEMO DATA: replace with your posts (a CMS, markdown files or a database).
export const POSTS: readonly Post[] = [
  {
    slug: 'hello-world',
    title: 'Hello, world',
    excerpt: 'Why this blog exists and what to expect from it.',
    date: '2026-01-12',
    authorName: 'Ana Souza',
    authorEmail: 'ana@example.com',
    paragraphs: ['Every blog starts with a first post. This one explains why we write.', 'Expect short posts, honest numbers and the occasional mistake we learned from.'],
    editorNotes: 'DEMO_NOTE_NOT_PUBLIC: check the tone before publishing.',
  },
  {
    slug: 'fast-pages',
    title: 'Pages that ship almost no JavaScript',
    excerpt: 'Render on the server, hydrate only the parts that need it.',
    date: '2026-02-03',
    authorName: 'Bruno Lima',
    authorEmail: 'bruno@example.com',
    paragraphs: ['Most of a blog is text. Text does not need a framework in the browser.', 'Islands keep the interactive parts small: a like button hydrates, the article does not.'],
    editorNotes: 'DEMO_NOTE_NOT_PUBLIC: add the benchmark chart.',
  },
  {
    slug: 'private-by-default',
    title: 'Private by default',
    excerpt: 'Every page declares who may open it and which fields leave the server.',
    date: '2026-03-18',
    authorName: 'Ana Souza',
    authorEmail: 'ana@example.com',
    paragraphs: ['A page without an access rule does not compile. That is the whole idea.', 'Fields marked secret are cut from the props before the page is rendered.'],
    editorNotes: 'DEMO_NOTE_NOT_PUBLIC: link the security post.',
  },
];
`,
};

const COMPONENTS: FileMap = {
  'src/components/PostCard.tsx': `import type { Post } from '../data/posts.js';

export function PostCard({ post }: { readonly post: Post }) {
  return (
    <article class="card card-interactive">
      <div class="card-body stack">
        <p class="text-sm text-muted">
          <time dateTime={post.date}>{post.date}</time> · {post.authorName}
        </p>
        <h2 class="title">
          <a href={'/posts/' + post.slug}>{post.title}</a>
        </h2>
        <p class="text-muted">{post.excerpt}</p>
      </div>
    </article>
  );
}
`,
  'src/components/PostHeader.tsx': `interface PostHeaderProps {
  readonly title: string;
  readonly date: string;
  readonly authorName: string;
  readonly authorEmail: string;
}

export function PostHeader({ title, date, authorName, authorEmail }: PostHeaderProps) {
  return (
    <header class="stack stack-lg">
      <nav class="breadcrumb" aria-label="Breadcrumb">
        <a href="/">Posts</a>
        <span aria-current="page">{title}</span>
      </nav>
      <h1 class="display">{title}</h1>
      <div class="cluster cluster-between">
        <div class="person">
          <span class="avatar">{authorName.slice(0, 1)}</span>
          <span>
            <span class="person-name block">{authorName}</span>
            <a class="person-meta block" href={'mailto:' + authorEmail}>
              {authorEmail}
            </a>
          </span>
        </div>
        <p class="text-sm text-muted">
          <time dateTime={date}>{date}</time>
        </p>
      </div>
    </header>
  );
}
`,
  'src/islands/LikeButton.tsx': `import { useState } from 'preact/hooks';
import { island } from '@tupik/pages';

/** Island: the only JavaScript a post page ships. Props are public JSON. */
function LikeButton({ initial }: { readonly initial: number }) {
  const [likes, setLikes] = useState(initial);
  return (
    <button type="button" class="btn btn-soft" onClick={() => setLikes(likes + 1)}>
      Like · {likes}
    </button>
  );
}

export default island('LikeButton', LikeButton);
`,
};

const PAGES: FileMap = {
  'src/pages/index.tsx': `import { definePage } from '@tupik/pages';
import { Layout } from '../components/Layout.js';
import { PostCard } from '../components/PostCard.js';
import { POSTS } from '../data/posts.js';

export default definePage({
  access: 'public',
  component: () => (
    <Layout current="/">
      <section class="section">
        <div class="container container-narrow stack stack-lg">
          <div class="stack stack-sm">
            <span class="eyebrow">Blog</span>
            <h1 class="display">Latest posts</h1>
          </div>
          {POSTS.map((post) => (
            <PostCard key={post.slug} post={post} />
          ))}
        </div>
      </section>
    </Layout>
  ),
});
`,
  'src/pages/posts/[slug].tsx': `import { classify } from '@tupik/core';
import { definePage } from '@tupik/pages';
import { z } from 'zod';
import { Layout } from '../../components/Layout.js';
import { PostHeader } from '../../components/PostHeader.js';
import { POSTS } from '../../data/posts.js';
import LikeButton from '../../islands/LikeButton.js';
import { stringParam } from '../../params.js';

// \`authorEmail\` is pii (rendered, but auditable); \`editorNotes\` is secret: cut before the component sees it.
const PostProps = classify(
  z.object({
    title: z.string(),
    date: z.string(),
    authorName: z.string(),
    authorEmail: z.string(),
    paragraphs: z.array(z.string()),
    editorNotes: z.string(),
  }),
  { authorEmail: 'pii', editorNotes: 'secret' },
);

export default definePage({
  access: 'public',
  props: PostProps,
  load: (ctx) => {
    const post = POSTS.find((candidate) => candidate.slug === stringParam(ctx, 'slug'));
    if (post === undefined) return new Response('Not found', { status: 404 });
    return post;
  },
  title: (post) => post.title,
  component: (post) => (
    <Layout current="/">
      <article class="section">
        <div class="container container-narrow stack stack-lg">
          <PostHeader title={post.title} date={post.date} authorName={post.authorName} authorEmail={post.authorEmail} />
          <div class="prose prose-lg">
            {post.paragraphs.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>
          <LikeButton initial={0} />
        </div>
      </article>
    </Layout>
  ),
});
`,
};

const TEST = `import { describe, expect, it } from 'vitest';
import { createSite } from '../src/site.js';
import index from '../src/pages/index.js';
import post from '../src/pages/posts/[slug].js';

// The page modules are imported directly (no Vite); the keys match import.meta.glob('./pages/**/*.tsx').
const makeApp = () => createSite({ '/pages/index.tsx': index, '/pages/posts/[slug].tsx': post }, {});

describe('blog', () => {
  it('lists the posts', async () => {
    const response = await makeApp().fetch(new Request('http://localhost/'));
    expect(response.status).toBe(200);
    expect(await response.text()).toContain('Hello, world');
  });

  it('renders a post with its island and never the editor notes', async () => {
    const response = await makeApp().fetch(new Request('http://localhost/posts/hello-world'));
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain('data-island="LikeButton"');
    expect(html).toContain('ana@example.com');
    expect(html).not.toContain('DEMO_NOTE_NOT_PUBLIC');
  });

  it('answers 404 for an unknown post', async () => {
    expect((await makeApp().fetch(new Request('http://localhost/posts/nope'))).status).toBe(404);
  });
});
`;

export function blogFiles(brand: string): FileMap {
  return { 'src/config.ts': CONFIG(brand), ...PARAMS_FILES, ...DATA, ...COMPONENTS, ...PAGES, 'test/pages.test.ts': TEST };
}

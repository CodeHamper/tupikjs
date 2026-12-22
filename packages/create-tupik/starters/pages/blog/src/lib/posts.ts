import * as s from '@tupik/schema/builders';
import { AUTHORS } from '../data/authors.js';
import { posts } from '../content/posts.js';

type Entry = ReturnType<typeof posts.all>[number];

export const PostLinkSchema = s.object({ slug: s.string(), title: s.string() });

export const PostSummarySchema = s.object({
  slug: s.string(),
  title: s.string(),
  description: s.string(),
  date: s.string(),
  tags: s.array(s.string()),
  cover: s.string(),
  coverAlt: s.string(),
  authorName: s.string(),
  readingMinutes: s.number(),
});

export type PostSummary = s.Infer<typeof PostSummarySchema>;
export type PostLink = s.Infer<typeof PostLinkSchema>;

/** Everything the post page shows. `authorEmail` is pii and `authorNote` secret: the page cuts them by its `classify`. */
export const PostDetailSchema = s.object({
  ...PostSummarySchema.entries,
  html: s.string(),
  toc: s.array(s.object({ depth: s.number(), id: s.string(), text: s.string() })),
  authorRole: s.string(),
  authorBio: s.string(),
  authorEmail: s.string(),
  authorNote: s.string(),
  previous: PostLinkSchema.nullable(),
  next: PostLinkSchema.nullable(),
  related: s.array(PostSummarySchema),
});

export type PostDetail = s.Infer<typeof PostDetailSchema>;

/** Minutes to read at about 220 words per minute, never less than one. */
export function readingMinutes(body: string): number {
  const words = body.split(/\s+/).filter((word) => word !== '').length;
  return Math.max(1, Math.round(words / 220));
}

/** Wraps each fenced block in the `code-block` component of @tupik/ui, with its language as the header. */
export function withCodeBlocks(html: string): string {
  return html
    .replace(/<pre><code(?: class="language-([\w-]+)")?>/g, (_match, language: string | undefined) => {
      const header = language === undefined ? '' : `<div class="code-block-header"><span>${language}</span></div>`;
      return `<div class="code-block">${header}<pre tabindex="0"><code>`;
    })
    .replace(/<\/code><\/pre>/g, '</code></pre></div>');
}

/** `2026-03-04` to `March 4, 2026`, in UTC so the server and the reader agree. */
export function formatDate(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
}

function summarize(entry: Entry): PostSummary {
  const { data } = entry;
  return {
    slug: entry.slug,
    title: data.title,
    description: data.description,
    date: data.date,
    tags: data.tags,
    cover: data.cover,
    coverAlt: data.coverAlt,
    authorName: AUTHORS[data.author].name,
    readingMinutes: readingMinutes(entry.body),
  };
}

/** Published posts, newest first. */
export function listPosts(): PostSummary[] {
  return posts.all().map(summarize);
}

export function allTags(): string[] {
  return [...new Set(listPosts().flatMap((post) => post.tags))].sort();
}

export function postsWithTag(tag: string): PostSummary[] {
  return listPosts().filter((post) => post.tags.includes(tag));
}

/** Posts that share the most tags with `post`, newest first on a tie. */
function relatedTo(post: PostSummary, all: readonly PostSummary[], count = 3): PostSummary[] {
  return all
    .filter((other) => other.slug !== post.slug)
    .map((other) => ({ other, shared: other.tags.filter((tag) => post.tags.includes(tag)).length }))
    .sort((a, b) => b.shared - a.shared || b.other.date.localeCompare(a.other.date))
    .slice(0, count)
    .map((item) => item.other);
}

const toLink = (post: PostSummary): PostLink => ({ slug: post.slug, title: post.title });

/** The post page data for `slug`, or `undefined` for an unknown slug (drafts are not in the collection). */
export function findPostDetail(slug: string): PostDetail | undefined {
  const entry = posts.get(slug);
  if (entry === undefined) return undefined;
  const all = listPosts();
  const index = all.findIndex((post) => post.slug === slug);
  const summary = summarize(entry);
  const author = AUTHORS[entry.data.author];
  const older = all[index + 1];
  const newer = all[index - 1];
  return {
    ...summary,
    html: withCodeBlocks(entry.html),
    toc: entry.toc.filter((heading) => heading.depth >= 2 && heading.depth <= 3).map((heading) => ({ depth: heading.depth, id: heading.id, text: heading.text })),
    authorRole: author.role,
    authorBio: author.bio,
    authorEmail: author.email,
    authorNote: author.note,
    previous: older === undefined ? null : toLink(older),
    next: newer === undefined ? null : toLink(newer),
    related: relatedTo(summary, all),
  };
}

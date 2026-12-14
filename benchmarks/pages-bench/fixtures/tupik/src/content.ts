import { defineCollection } from '@tupik/pages/content';
import * as s from '@tupik/schema/builders';

/** The 50 generated posts. */
export const posts = defineCollection({
  schema: s.object({ title: s.string(), date: s.string(), excerpt: s.string() }),
  files: import.meta.glob('./content/posts/*.md', { eager: true, query: '?raw', import: 'default' }),
});

/** `home` and `sobre`. */
export const sitePages = defineCollection({
  schema: s.object({ title: s.string(), excerpt: s.string() }),
  files: import.meta.glob('./content/pages/*.md', { eager: true, query: '?raw', import: 'default' }),
});

/** Posts in slug order, the order every fixture lists them in. */
export const sortedPosts = posts.all().toSorted((a, b) => a.slug.localeCompare(b.slug));

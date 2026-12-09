import { classify } from '@tupik/core';
import { defineCollection } from '@tupik/pages/content';
import { z } from 'zod';
import { AUTHOR_KEYS } from '../data/authors.js';

/** Frontmatter of a post. `editorNotes` is secret: it is validated, then cut, so it never leaves the collection. */
export const POST_SCHEMA = classify(
  z.object({
    title: z.string(),
    description: z.string(),
    date: z.string(),
    tags: z.array(z.string()),
    author: z.enum(AUTHOR_KEYS),
    cover: z.string(),
    coverAlt: z.string(),
    draft: z.boolean().default(false),
    editorNotes: z.string(),
  }),
  { editorNotes: 'secret' },
);

/** Markdown posts in `src/content/posts`: newest first, drafts skipped, unknown frontmatter fields fail the build. */
export const posts = defineCollection({
  schema: POST_SCHEMA,
  files: import.meta.glob('./posts/*.md', { eager: true, query: '?raw', import: 'default' }),
  unknownFields: 'error',
  markdown: { headingIds: true },
});

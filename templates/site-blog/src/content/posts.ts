import { classify } from '@tupik/core';
import { defineCollection } from '@tupik/pages/content';
import * as s from '@tupik/schema/builders';
import { AUTHOR_KEYS } from '../data/authors.js';

/** Frontmatter of a post. `editorNotes` is secret: it is validated, then cut, so it never leaves the collection. */
export const POST_SCHEMA = classify(
  s.object({
    title: s.string(),
    description: s.string(),
    date: s.string(),
    tags: s.array(s.string()),
    author: s.enum(AUTHOR_KEYS),
    cover: s.string(),
    coverAlt: s.string(),
    draft: s.boolean().default(false),
    editorNotes: s.string(),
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

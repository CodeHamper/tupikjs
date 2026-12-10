import { defineCollection } from '@tupik/pages/content';
import { classify } from '@tupik/core';
import { z } from 'zod';

// Markdown release notes shown on the overview. `unknownFields: 'error'` fails the build on a typo in a frontmatter key.
export const releases = defineCollection({
  schema: classify(z.object({ title: z.string(), date: z.string(), tag: z.string() }), {}),
  files: import.meta.glob('../content/releases/*.md', { eager: true, query: '?raw', import: 'default' }),
  unknownFields: 'error',
});

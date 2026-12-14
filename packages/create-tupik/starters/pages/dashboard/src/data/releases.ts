import { defineCollection } from '@tupik/pages/content';
import { classify } from '@tupik/core';
import * as s from '@tupik/schema/builders';

// Markdown release notes shown on the overview. `unknownFields: 'error'` fails the build on a typo in a frontmatter key.
export const releases = defineCollection({
  schema: classify(s.object({ title: s.string(), date: s.string(), tag: s.string() }), {}),
  files: import.meta.glob('../content/releases/*.md', { eager: true, query: '?raw', import: 'default' }),
  unknownFields: 'error',
});

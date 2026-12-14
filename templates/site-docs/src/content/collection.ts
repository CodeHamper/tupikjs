import { classify } from '@tupik/core';
import { defineCollection } from '@tupik/pages/content';
import * as s from '@tupik/schema/builders';
import { SECTIONS } from '../config.js';
import type { Section } from '../config.js';
import { renderDoc } from './render.js';

/** Frontmatter of every file in `src/content/docs`. `internalNotes` is secret: it never reaches a page, a feed or the search index. */
export const DocSchema = classify(
  s.object({
    title: s.string(),
    description: s.string(),
    section: s.enum(SECTIONS),
    order: s.number({ int: true }),
    updated: s.string(),
    internalNotes: s.string(),
  }),
  { internalNotes: 'secret' },
);

export const docs = defineCollection({
  schema: DocSchema,
  // Markdown arrives as text. An `.mdx` file arrives compiled (`@mdx-js/rollup` in vite.config.ts) as a module with
  // the component and its `frontmatter` export; that entry has `Content` to render and no `html`.
  files: {
    ...import.meta.glob('./docs/*.md', { eager: true, query: '?raw', import: 'default' }),
    ...import.meta.glob('./docs/*.mdx', { eager: true }),
  },
  unknownFields: 'error',
  render: renderDoc,
});

export type DocEntry = ReturnType<typeof docs.all>[number];

export interface DocLink {
  readonly href: string;
  readonly label: string;
}

export interface NavPage {
  readonly slug: string;
  readonly href: string;
  readonly title: string;
}

export interface NavGroup {
  readonly section: Section;
  readonly pages: readonly NavPage[];
}

const sectionRank = (section: Section): number => SECTIONS.indexOf(section);

/** Every page in reading order: by section (as listed in `SECTIONS`), then by `order`. */
export function orderedDocs(): DocEntry[] {
  return docs.all().sort((a, b) => sectionRank(a.data.section) - sectionRank(b.data.section) || a.data.order - b.data.order);
}

/** The sidebar and the home cards: one group per section, in reading order. */
export function navGroups(): NavGroup[] {
  const pages = orderedDocs();
  return SECTIONS.map((section) => ({
    section,
    pages: pages
      .filter((entry) => entry.data.section === section)
      .map((entry) => ({ slug: entry.slug, href: `/docs/${entry.slug}`, title: entry.data.title })),
  }));
}

/** Previous and next page in reading order; `null` at either end or for an unknown slug. */
export function neighbours(slug: string): { prev: DocLink | null; next: DocLink | null } {
  const pages = orderedDocs();
  const index = pages.findIndex((entry) => entry.slug === slug);
  if (index < 0) return { prev: null, next: null };
  const link = (entry: DocEntry | undefined): DocLink | null =>
    entry === undefined ? null : { href: `/docs/${entry.slug}`, label: entry.data.title };
  return { prev: index > 0 ? link(pages[index - 1]) : null, next: link(pages[index + 1]) };
}

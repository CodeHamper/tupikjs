import { docs, type DocPage } from '@site-data/docs';

/** The real docs entry for a doc-shaped prop, or `undefined` when the prop is not one of them. */
export function docPageFrom(value: unknown): DocPage | undefined {
  if (typeof value !== 'object' || value === null || !('slug' in value)) return undefined;
  const { slug } = value;
  if (typeof slug !== 'string') return undefined;
  return docs.find((doc) => doc.slug === slug);
}

/** `z.custom` guard: the prop must be the exact docs entry, not a partial copy. */
export function isDocPage(value: unknown): value is DocPage {
  return docPageFrom(value) === value;
}

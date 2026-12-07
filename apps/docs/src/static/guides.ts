import { contentGuides } from '@site-data/content';

/** Static routes owned by the guides phase: the docs index and every data guide. */
export function paths(): readonly string[] {
  return ['/docs/', ...contentGuides.map((guide) => `/docs/${guide.slug}/`)];
}

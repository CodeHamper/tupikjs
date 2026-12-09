import { SECTIONS, SITE } from '../config.js';
import type { SearchEntry } from '../types.js';
import { orderedDocs } from './collection.js';
import type { DocEntry } from './collection.js';

/** One row per page and one per heading (levels 1 to 3): what the search box matches. */
export function searchIndex(): SearchEntry[] {
  return orderedDocs().flatMap((entry) => {
    const base = { section: entry.data.section, title: entry.data.title, description: entry.data.description };
    const href = `/docs/${entry.slug}`;
    const headings = entry.toc
      .filter((heading) => heading.depth <= 3)
      .map((heading) => ({ ...base, href: `${href}#${heading.id}`, heading: heading.text }));
    return [{ ...base, href }, ...headings];
  });
}

/** The llms.txt index: every page with the link to its `.md` copy. */
export function llmsText(): string {
  const lines = [`# ${SITE.name}`, '', `> ${SITE.tagline}`, ''];
  for (const section of SECTIONS) {
    lines.push(`## ${section}`, '');
    for (const entry of orderedDocs().filter((doc) => doc.data.section === section)) {
      lines.push(`- [${entry.data.title}](${SITE.origin}/docs/${entry.slug}.md): ${entry.data.description}`);
    }
    lines.push('');
  }
  return lines.join('\n');
}

/** The `.md` copy of a page: title, summary and the Markdown body (the frontmatter and the secret notes are not in it). */
export function markdownCopy(entry: DocEntry): string {
  return `# ${entry.data.title}\n\n${entry.data.description}\n\n${entry.body.trim()}\n`;
}

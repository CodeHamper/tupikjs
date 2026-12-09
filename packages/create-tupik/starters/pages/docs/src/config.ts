/** Sidebar and home order of the sections; a page's `section` frontmatter must be one of these. */
export const SECTIONS = ['Getting started', 'Guides', 'Reference'] as const;

export type Section = (typeof SECTIONS)[number];

export const SITE = {
  name: '__TUPIK_BRAND__',
  tagline: 'Guides and reference for building documentation sites with Tupik Pages.',
  /** Public origin for the sitemap, canonical links and llms.txt. Change it to your domain. */
  origin: 'https://docs.example.com',
  /** Folder of the Markdown files in your repository. The edit link is this, then the slug and `.md`. */
  editBase: 'https://github.com/your-org/your-docs/edit/main/src/content/docs/',
} as const;

export const FOOTER_LINKS = [
  { href: '/docs', label: 'Documentation' },
  { href: '/llms.txt', label: 'llms.txt' },
] as const;

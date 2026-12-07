export interface DocPage {
  readonly slug: string;
  readonly section: string;
  readonly title: string;
  readonly paragraphs: readonly string[];
  /** Internal: the docs page marks it `secret`, so it never reaches the HTML. */
  readonly internalNotes: string;
}

export interface DocLink {
  readonly href: string;
  readonly label: string;
}

/** Sidebar order: each section lists the pages that name it. */
export const SECTIONS: readonly string[] = ['Start', 'Guides'];

// DEMO DATA: replace with your documentation (markdown files, a CMS or a database).
export const DOC_PAGES: readonly DocPage[] = [
  {
    slug: 'introduction',
    section: 'Start',
    title: 'Introduction',
    paragraphs: ['Welcome. These pages are rendered on the server and ship no JavaScript except the feedback buttons.'],
    internalNotes: 'DEMO_NOTE_NOT_PUBLIC: rewrite the intro.',
  },
  {
    slug: 'installation',
    section: 'Start',
    title: 'Installation',
    paragraphs: ['Install the packages, then run the dev server.', 'The build writes the client to dist/client and the server to dist/server.'],
    internalNotes: 'DEMO_NOTE_NOT_PUBLIC: add the Windows steps.',
  },
  {
    slug: 'writing-pages',
    section: 'Guides',
    title: 'Writing pages',
    paragraphs: ['Every file under src/pages is a route. Every page declares who may open it.'],
    internalNotes: 'DEMO_NOTE_NOT_PUBLIC: add an access example.',
  },
  {
    slug: 'deploying',
    section: 'Guides',
    title: 'Deploying',
    paragraphs: ['Serve dist/client and dist/server with Node, or deploy the same build to Cloudflare Workers.'],
    internalNotes: 'DEMO_NOTE_NOT_PUBLIC: link the platform guides.',
  },
];

/** Previous and next page in reading order (the order of DOC_PAGES). */
export function neighbours(slug: string): { readonly prev: DocLink | null; readonly next: DocLink | null } {
  const index = DOC_PAGES.findIndex((page) => page.slug === slug);
  const link = (page: DocPage | undefined): DocLink | null => (page === undefined ? null : { href: '/docs/' + page.slug, label: page.title });
  return { prev: link(DOC_PAGES[index - 1]), next: link(DOC_PAGES[index + 1]) };
}

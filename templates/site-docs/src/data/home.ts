import type { Section } from '../config.js';

/** One line per section for the home cards. */
export const SECTION_BLURBS: Record<Section, string> = {
  'Getting started': 'Install the starter, run it and learn how a page becomes a route.',
  Guides: 'Pages, Markdown content, islands and the places you can deploy.',
  Reference: 'Every option of definePage, defineCollection and createPages in one table each.',
};

export interface QuickStep {
  readonly title: string;
  readonly file: string;
  readonly code: string;
}

export const QUICKSTART: readonly QuickStep[] = [
  { title: 'Install and run', file: 'Terminal', code: 'npm install\nnpm run dev' },
  {
    title: 'Build for production',
    file: 'Terminal',
    code: 'npm run build\nnpm start',
  },
  {
    title: 'Add a page',
    file: 'src/content/docs/my-page.md',
    code: '---\ntitle: My page\ndescription: What this page covers.\nsection: Guides\norder: 4\nupdated: 2026-12-09\ninternalNotes: Reviewer notes, never rendered.\n---\n\n## First section\n\nWrite the page in Markdown.',
  },
];

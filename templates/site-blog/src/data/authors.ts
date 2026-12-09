export const AUTHOR_KEYS = ['ana', 'bruno'] as const;

export type AuthorKey = (typeof AUTHOR_KEYS)[number];

export interface Author {
  readonly name: string;
  readonly role: string;
  readonly bio: string;
  /** Personal data: the post page marks it `pii`. */
  readonly email: string;
  /** Internal: the post page marks it `secret`, so it never reaches the HTML. */
  readonly note: string;
}

// DEMO DATA: replace with your own team. The notes are internal and must never be rendered.
export const AUTHORS: Readonly<Record<AuthorKey, Author>> = {
  ana: {
    name: 'Ana Souza',
    role: 'Writer and editor',
    bio: 'Ana edits the blog and writes about content design, accessibility and the small details that make long pages pleasant to read.',
    email: 'ana@example.com',
    note: 'DEMO_NOTE_NOT_PUBLIC: guest post fee stays in the contract.',
  },
  bruno: {
    name: 'Bruno Lima',
    role: 'Engineer',
    bio: 'Bruno builds the site and measures it. He writes about rendering, caching and the cost of every script we ship to a reader.',
    email: 'bruno@example.com',
    note: 'DEMO_NOTE_NOT_PUBLIC: benchmark numbers need a second run.',
  },
};

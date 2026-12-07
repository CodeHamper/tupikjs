export interface Post {
  readonly slug: string;
  readonly title: string;
  readonly excerpt: string;
  /** ISO date (YYYY-MM-DD). */
  readonly date: string;
  readonly authorName: string;
  /** Personal data: the post page marks it `pii`. */
  readonly authorEmail: string;
  readonly paragraphs: readonly string[];
  /** Internal: the post page marks it `secret`, so it never reaches the HTML. */
  readonly editorNotes: string;
}

// DEMO DATA: replace with your posts (a CMS, markdown files or a database).
export const POSTS: readonly Post[] = [
  {
    slug: 'hello-world',
    title: 'Hello, world',
    excerpt: 'Why this blog exists and what to expect from it.',
    date: '2026-01-12',
    authorName: 'Ana Souza',
    authorEmail: 'ana@example.com',
    paragraphs: ['Every blog starts with a first post. This one explains why we write.', 'Expect short posts, honest numbers and the occasional mistake we learned from.'],
    editorNotes: 'DEMO_NOTE_NOT_PUBLIC: check the tone before publishing.',
  },
  {
    slug: 'fast-pages',
    title: 'Pages that ship almost no JavaScript',
    excerpt: 'Render on the server, hydrate only the parts that need it.',
    date: '2026-02-03',
    authorName: 'Bruno Lima',
    authorEmail: 'bruno@example.com',
    paragraphs: ['Most of a blog is text. Text does not need a framework in the browser.', 'Islands keep the interactive parts small: a like button hydrates, the article does not.'],
    editorNotes: 'DEMO_NOTE_NOT_PUBLIC: add the benchmark chart.',
  },
  {
    slug: 'private-by-default',
    title: 'Private by default',
    excerpt: 'Every page declares who may open it and which fields leave the server.',
    date: '2026-03-18',
    authorName: 'Ana Souza',
    authorEmail: 'ana@example.com',
    paragraphs: ['A page without an access rule does not compile. That is the whole idea.', 'Fields marked secret are cut from the props before the page is rendered.'],
    editorNotes: 'DEMO_NOTE_NOT_PUBLIC: link the security post.',
  },
];

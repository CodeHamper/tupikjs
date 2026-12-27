import { describe, expect, it } from 'vitest';
import { createSite } from '../src/site.js';
import { matchEntries } from '../src/content/search.js';
import docs from '../src/pages/docs/[...path].js';
import notFoundPage from '../src/pages/_404.js';
import index from '../src/pages/index.js';
import { THEME_SCRIPT, THEME_TOGGLE_SCRIPT } from '../src/theme.js';

// The page modules are imported directly (no Vite); the keys match import.meta.glob('./pages/**/*.tsx').
const makeApp = () =>
  createSite(
    {
      '/pages/index.tsx': index,
      '/pages/docs/[...path].tsx': docs,
      '/pages/_404.tsx': notFoundPage,
    },
    {},
  );

// Every frontmatter `internalNotes` starts with this marker, so the tests can check it never leaves the server.
const SECRET_MARKER = 'INTERNAL_NOTE_NOT_PUBLIC';

describe('docs', () => {
  it('renders the home page with the quick start and a card per section', async () => {
    const response = await makeApp().fetch(new Request('http://localhost/'));
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain('Quick start');
    for (const section of ['Getting started', 'Guides', 'Reference']) expect(html).toContain(section);
    expect(html).not.toContain(SECRET_MARKER);
  });

  it('renders an article with sidebar, breadcrumbs, table of contents, feedback island and pager', async () => {
    const response = await makeApp().fetch(new Request('http://localhost/docs/installation'));
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain('sidebar-link');
    expect(html).toContain('aria-current="page"');
    expect(html).toContain('Installation');
    expect(html).toContain('code-block-header');
    expect(html).toContain('On this page');
    expect(html).toContain('data-island="Helpful"');
    expect(html).toContain('Pagination');
    expect(html).not.toContain(SECRET_MARKER);
  });

  it('follows the system theme unless one is saved, applied before anything is painted', async () => {
    const html = await (await makeApp().fetch(new Request('http://localhost/'))).text();
    expect(html).toMatch(/<html[^>]* data-theme="auto"/);
    const script = html.indexOf(THEME_SCRIPT);
    expect(script).toBeGreaterThan(-1);
    expect(script).toBeLessThan(html.indexOf('</head>'));
    expect(html.includes(THEME_TOGGLE_SCRIPT)).toBe(true);
    expect(html).toContain('data-theme-toggle');
  });

  it('keeps the hooks the theme stylesheets style', async () => {
    const home = await (await makeApp().fetch(new Request('http://localhost/'))).text();
    for (const hook of ['dc-home', 'dc-hero', 'dc-steps', 'dc-section']) expect(home, hook).toContain(hook);
    const article = await (await makeApp().fetch(new Request('http://localhost/docs/installation'))).text();
    for (const hook of ['dc-sidebar', 'dc-nav', 'dc-article-head', 'dc-prose', 'dc-toc', 'dc-pager']) expect(article, hook).toContain(hook);
  });

  it('renders an MDX page through its component, in the same collection and sidebar', async () => {
    const response = await makeApp().fetch(new Request('http://localhost/docs/mdx-content'));
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain('<h2>What is different</h2>');
    expect(html).toContain('<p class="alert-title">Components in the text</p>');
    expect(html).toContain('<strong>MDX content</strong>');
    expect(html).toContain('href="/docs/mdx-content"');
    expect(html).not.toContain(SECRET_MARKER);
  });

  it('serves the Markdown copy of a page without its secret notes', async () => {
    const response = await makeApp().fetch(new Request('http://localhost/docs/installation.md'));
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('text/markdown');
    const text = await response.text();
    expect(text.startsWith('# Installation')).toBe(true);
    expect(text).not.toContain(SECRET_MARKER);
  });

  it('serves the search index with pages and headings, without secret notes', async () => {
    const response = await makeApp().fetch(new Request('http://localhost/search.json'));
    expect(response.status).toBe(200);
    const rows = (await response.json()) as { title: string; href: string; heading?: string }[];
    expect(rows.some((row) => row.title === 'Installation' && row.href === '/docs/installation')).toBe(true);
    expect(rows.some((row) => row.heading !== undefined)).toBe(true);
    expect(JSON.stringify(rows)).not.toContain(SECRET_MARKER);
  });

  it('lists every page in llms.txt', async () => {
    const text = await (await makeApp().fetch(new Request('http://localhost/llms.txt'))).text();
    expect(text).toContain('(https://docs.example.com/docs/installation.md)');
    expect(text).not.toContain(SECRET_MARKER);
  });

  it('answers 404 for an unknown page and an unknown Markdown copy', async () => {
    expect((await makeApp().fetch(new Request('http://localhost/docs/nope'))).status).toBe(404);
    expect((await makeApp().fetch(new Request('http://localhost/docs/nope.md'))).status).toBe(404);
  });
});

describe('code blocks', () => {
  it('have a title, a copy button and keyboard scrolling', async () => {
    const html = await (await makeApp().fetch(new Request('http://localhost/docs/installation'))).text();
    const blocks = html.match(/<div class="code-block">/g) ?? [];
    expect(blocks.length).toBeGreaterThan(0);
    expect(html.match(/<button type="button" data-copy/g)).toHaveLength(blocks.length);
    expect(html.match(/<pre tabindex="0">/g)).toHaveLength(blocks.length);
  });
});

describe('search', () => {
  const entry = (title: string, heading?: string) => ({ title, section: 'Guides', description: 'About islands.', href: '/' + title, ...(heading === undefined ? {} : { heading }) });

  it('needs every word, ignores case and accents, and puts name matches first', () => {
    const index = [entry('Pages'), entry('Islands'), entry('Pages', 'Configuração')];
    expect(matchEntries(index, 'islands').map((item) => item.title)[0]).toBe('Islands');
    expect(matchEntries(index, 'configuracao')).toHaveLength(1);
    expect(matchEntries(index, 'islands nowhere')).toEqual([]);
    expect(matchEntries(index, '  ')).toEqual([]);
  });

  it('caps the list', () => {
    expect(matchEntries(Array.from({ length: 30 }, (_, n) => entry('Page ' + n)), 'page')).toHaveLength(8);
  });

  it('renders the palette closed, with a named field and a visible trigger', async () => {
    const html = await (await makeApp().fetch(new Request('http://localhost/'))).text();
    expect(html).toContain('class="modal command"');
    expect(html).not.toMatch(/<dialog[^>]* open/);
    expect(html).toContain('aria-keyshortcuts="Control+K Meta+K"');
  });
});

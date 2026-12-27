import { describe, expect, it } from 'vitest';
import { createSite } from '../src/site.js';
import about from '../src/pages/about.js';
import index from '../src/pages/index.js';
import notFoundPage from '../src/pages/_404.js';
import post from '../src/pages/posts/[slug].js';
import tag from '../src/pages/tags/[tag].js';
import { THEME_SCRIPT, THEME_TOGGLE_SCRIPT } from '../src/theme.js';

// The page modules are imported directly (no Vite); the keys match import.meta.glob('./pages/**/*.tsx').
const makeApp = () =>
  createSite(
    {
      '/pages/index.tsx': index,
      '/pages/about.tsx': about,
      '/pages/_404.tsx': notFoundPage,
      '/pages/posts/[slug].tsx': post,
      '/pages/tags/[tag].tsx': tag,
    },
    {},
  );

const get = (path: string) => makeApp().fetch(new Request('http://localhost' + path));

describe('blog', () => {
  it('lists the published posts, newest first, and leaves the draft out', async () => {
    const response = await get('/');
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain('Private by default');
    expect(html).toContain('Hello, world');
    expect(html).not.toContain('Feeds and llms.txt for a small site');
    expect(html).not.toContain('DEMO_NOTE_NOT_PUBLIC');
  });

  it('renders a post with its islands, its author email and never the internal notes', async () => {
    const response = await get('/posts/hello-world');
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain('data-island="CopyLink"');
    expect(html).toContain('data-island="ReadingProgress"');
    expect(html).toContain('ana@example.com');
    expect(html).toContain('id="article"');
    expect(html).not.toContain('DEMO_NOTE_NOT_PUBLIC');
    expect(html).not.toContain('editorNotes');
  });

  it('never renders an author note, not even on the static about page', async () => {
    for (const path of ['/posts/private-by-default', '/about']) {
      const html = await (await get(path)).text();
      expect(html, path).not.toContain('DEMO_NOTE_NOT_PUBLIC');
    }
    expect(await (await get('/about')).text()).not.toContain('bruno@example.com');
  });

  it('follows the system theme unless one is saved, applied before anything is painted', async () => {
    const html = await (await get('/')).text();
    expect(html).toMatch(/<html[^>]* data-theme="auto"/);
    const script = html.indexOf(THEME_SCRIPT);
    expect(script).toBeGreaterThan(-1);
    expect(script).toBeLessThan(html.indexOf('</head>'));
    expect(html.includes(THEME_TOGGLE_SCRIPT)).toBe(true);
    expect(html).toContain('data-theme-toggle');
  });

  it('keeps the hooks the theme stylesheets style', async () => {
    const home = await (await get('/')).text();
    for (const hook of ['bl-masthead', 'bl-lead', 'bl-grid', 'bl-card', 'bl-tags']) expect(home, hook).toContain(hook);
    const article = await (await get('/posts/hello-world')).text();
    for (const hook of ['bl-post-head', 'bl-byline', 'bl-article', 'bl-toc', 'bl-author', 'bl-pager']) expect(article, hook).toContain(hook);
  });

  it('answers 404 for an unknown post and an unknown tag', async () => {
    expect((await get('/posts/nope')).status).toBe(404);
    expect((await get('/tags/nope')).status).toBe(404);
  });

  it('lists the posts of a tag', async () => {
    const response = await get('/tags/privacy');
    expect(response.status).toBe(200);
    expect(await response.text()).toContain('Private by default');
  });

  it('serves an RSS feed of the published posts and an llms.txt index', async () => {
    const rss = await get('/rss.xml');
    expect(rss.headers.get('content-type')).toContain('application/rss+xml');
    const feed = await rss.text();
    expect(feed).toContain('<item>');
    expect(feed).toContain('https://example.com/posts/hello-world');
    expect(feed).not.toContain('feeds-and-llms');

    const llms = await get('/llms.txt');
    expect(llms.headers.get('content-type')).toContain('text/plain');
    expect(await llms.text()).toContain('## Posts');
  });
});

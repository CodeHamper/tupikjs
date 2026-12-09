import { describe, expect, it } from 'vitest';
import { createSite } from '../src/site.js';
import index from '../src/pages/index.js';
import post from '../src/pages/posts/[slug].js';

// The page modules are imported directly (no Vite); the keys match import.meta.glob('./pages/**/*.tsx').
const makeApp = () => createSite({ '/pages/index.tsx': index, '/pages/posts/[slug].tsx': post }, {});

describe('blog', () => {
  it('lists the posts', async () => {
    const response = await makeApp().fetch(new Request('http://localhost/'));
    expect(response.status).toBe(200);
    expect(await response.text()).toContain('Hello, world');
  });

  it('renders a post with its island and never the editor notes', async () => {
    const response = await makeApp().fetch(new Request('http://localhost/posts/hello-world'));
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain('data-island="LikeButton"');
    expect(html).toContain('ana@example.com');
    expect(html).not.toContain('DEMO_NOTE_NOT_PUBLIC');
  });

  it('answers 404 for an unknown post', async () => {
    expect((await makeApp().fetch(new Request('http://localhost/posts/nope'))).status).toBe(404);
  });
});

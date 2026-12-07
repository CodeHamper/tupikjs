import { describe, expect, it } from 'vitest';
import { createSite } from '../src/site.js';
import docs from '../src/pages/docs/[...path].js';
import index from '../src/pages/index.js';

// The page modules are imported directly (no Vite); the keys match import.meta.glob('./pages/**/*.tsx').
const makeApp = () => createSite({ '/pages/index.tsx': index, '/pages/docs/[...path].tsx': docs }, {});

describe('docs', () => {
  it('renders the home page with every doc page', async () => {
    const response = await makeApp().fetch(new Request('http://localhost/'));
    expect(response.status).toBe(200);
    expect(await response.text()).toContain('Installation');
  });

  it('renders an article with sidebar, next link and island, and never the internal notes', async () => {
    const response = await makeApp().fetch(new Request('http://localhost/docs/installation'));
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain('sidebar-link');
    expect(html).toContain('Writing pages');
    expect(html).toContain('data-island="Helpful"');
    expect(html).not.toContain('DEMO_NOTE_NOT_PUBLIC');
  });

  it('answers 404 for an unknown page', async () => {
    expect((await makeApp().fetch(new Request('http://localhost/docs/nope'))).status).toBe(404);
  });
});

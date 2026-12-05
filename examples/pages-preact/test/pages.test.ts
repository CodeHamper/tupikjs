import { describe, expect, it } from 'vitest';
import type { PageAssets } from '@tupik/pages';
import { createSite } from '../src/site.js';
import indexPage from '../src/pages/index.js';
import userPage from '../src/pages/users/[id].js';
import docsPage from '../src/pages/docs/[...path].js';
import { Layout } from '../src/pages/_layout.js';

// The page modules are imported directly (no Vite); keys match `import.meta.glob('./pages/**/*.tsx')`.
const PAGES = {
  '/pages/index.tsx': indexPage,
  '/pages/users/[id].tsx': userPage,
  '/pages/docs/[...path].tsx': docsPage,
  '/pages/_layout.tsx': Layout, // shared component, not a route
} as const;

const NO_ASSETS: PageAssets = {};

function makeApp() {
  return createSite(PAGES, NO_ASSETS);
}

const DEMO_COOKIE = 'session=demo';

describe('pages-preact example', () => {
  it('index renders and includes the Counter island wrapper', async () => {
    const res = await makeApp().fetch(new Request('http://localhost/'));
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain('Tupik Pages');
    expect(html).toContain('tupik-island');
    expect(html).toContain('data-island="Counter"');
  });

  it('GET /users/1 without the demo cookie is 401', async () => {
    const res = await makeApp().fetch(new Request('http://localhost/users/1'));
    expect(res.status).toBe(401);
  });

  it('GET /users/1 with session=demo renders the name and never the secret', async () => {
    const res = await makeApp().fetch(new Request('http://localhost/users/1', { headers: { cookie: DEMO_COOKIE } }));
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain('Ana');
    expect(html).not.toContain('DEMO_SECRET_HASH_NOT_A_REAL_PASSWORD'); // `secret` field cut
    expect(html).not.toContain('passwordHash'); // secret key name never rendered
  });

  it('GET /users/unknown with session=demo is 404', async () => {
    const res = await makeApp().fetch(new Request('http://localhost/users/999', { headers: { cookie: DEMO_COOKIE } }));
    expect(res.status).toBe(404);
  });

  it('GET /docs/a/b renders the wildcard', async () => {
    const res = await makeApp().fetch(new Request('http://localhost/docs/a/b'));
    expect(res.status).toBe(200);
    expect(await res.text()).toContain('a/b');
  });
});

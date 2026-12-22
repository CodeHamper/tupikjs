import { describe, expect, it } from 'vitest';
import type { PageAssets } from '@tupik/pages';
import { createSite } from '../src/site.js';
import indexPage from '../src/pages/index.js';
import userPage from '../src/pages/users/[id].js';
import docsPage from '../src/pages/docs/[...path].js';
import layout from '../src/pages/_layout.js';
import notFoundPage from '../src/pages/_404.js';
import contactPage from '../src/pages/contact.js';
import signInPage from '../src/pages/sign-in.js';

// The page modules are imported directly (no Vite); keys match `import.meta.glob('./pages/**/*.tsx')`.
const PAGES = {
  '/pages/index.tsx': indexPage,
  '/pages/users/[id].tsx': userPage,
  '/pages/docs/[...path].tsx': docsPage,
  '/pages/contact.tsx': contactPage,
  '/pages/sign-in.tsx': signInPage,
  '/pages/_layout.tsx': layout, // wraps every page, not a route
  '/pages/_404.tsx': notFoundPage,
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

  it('keeps the hooks the example stylesheet styles', async () => {
    const html = await (await makeApp().fetch(new Request('http://localhost/'))).text();
    for (const hook of ['ex-main', 'ex-heading', 'ex-routes', 'ex-route', 'ex-stage']) expect(html, hook).toContain(hook);
  });

  it('GET /users/1 without the demo cookie is 401', async () => {
    const res = await makeApp().fetch(new Request('http://localhost/users/1'));
    expect(res.status).toBe(401);
  });

  it('a browser without a session goes to the sign-in page, and its form opens the profile', async () => {
    const res = await makeApp().fetch(new Request('http://localhost/users/1', { headers: { accept: 'text/html' } }));
    expect(res.status).toBe(303);
    expect(res.headers.get('location')).toBe('http://localhost/sign-in');
    const post = (action: string) =>
      makeApp().fetch(
        new Request('http://localhost/sign-in?action=' + action, {
          method: 'POST',
          headers: { 'content-type': 'application/x-www-form-urlencoded', origin: 'http://localhost' },
          body: '',
        }),
      );
    const enter = await post('enter');
    expect(enter.status).toBe(303);
    expect(enter.headers.get('location')).toBe('/users/1');
    const cookie = enter.headers.get('set-cookie')?.split(';')[0] ?? '';
    expect((await makeApp().fetch(new Request('http://localhost/users/1', { headers: { cookie } }))).status).toBe(200);
    expect((await post('leave')).headers.get('set-cookie')).toContain('Max-Age=0');
  });

  it('GET /users/1 with session=demo renders the name and never the secret', async () => {
    const res = await makeApp().fetch(new Request('http://localhost/users/1', { headers: { cookie: DEMO_COOKIE } }));
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain('Ana');
    expect(html).not.toContain('DEMO_SECRET_HASH_NOT_A_REAL_PASSWORD'); // `secret` field cut
    expect(html).not.toContain('passwordHash'); // secret key name never rendered
  });

  it('GET /users/unknown with session=demo renders the 404 page inside the layout', async () => {
    const res = await makeApp().fetch(
      new Request('http://localhost/users/999', { headers: { cookie: DEMO_COOKIE, accept: 'text/html' } }),
    );
    expect(res.status).toBe(404);
    const html = await res.text();
    expect(html).toContain('Page not found');
    expect(html).toContain('navbar-links');
  });

  it('an unknown URL renders the 404 page for a browser and JSON for an API client', async () => {
    const page = await makeApp().fetch(new Request('http://localhost/nope', { headers: { accept: 'text/html' } }));
    expect(page.status).toBe(404);
    expect(await page.text()).toContain('Page not found');
    const api = await makeApp().fetch(new Request('http://localhost/nope'));
    expect(api.headers.get('content-type')).toContain('application/json');
  });

  it('the contact form re-renders with errors and redirects after a valid post', async () => {
    const post = (body: string) =>
      makeApp().fetch(
        new Request('http://localhost/contact', {
          method: 'POST',
          body,
          headers: { 'content-type': 'application/x-www-form-urlencoded', origin: 'http://localhost' },
        }),
      );
    const invalid = await post('name=Ana&email=nope&message=hi');
    expect(invalid.status).toBe(422);
    const html = await invalid.text();
    expect(html).toContain('must be an email address');
    expect(html).toContain('value="Ana"');
    const valid = await post('name=Ana&email=ana%40example.com&message=Hello%20there%20Tupik');
    expect(valid.status).toBe(303);
    expect(valid.headers.get('location')).toBe('/contact?sent=1');
    const sent = await makeApp().fetch(new Request('http://localhost/contact?sent=1'));
    expect(await sent.text()).toContain('Your message passed every check');
  });

  it('a cross-site post is refused', async () => {
    const res = await makeApp().fetch(
      new Request('http://localhost/contact', {
        method: 'POST',
        body: 'name=a',
        headers: { 'content-type': 'application/x-www-form-urlencoded', origin: 'https://evil.example' },
      }),
    );
    expect(res.status).toBe(403);
  });

  it('GET /docs/a/b renders the wildcard', async () => {
    const res = await makeApp().fetch(new Request('http://localhost/docs/a/b'));
    expect(res.status).toBe(200);
    expect(await res.text()).toContain('a/b');
  });
});

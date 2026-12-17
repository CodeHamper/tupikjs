import { describe, expect, it } from 'vitest';
import { createSite } from '../src/site.js';
import account from '../src/pages/account.js';
import index from '../src/pages/index.js';
import invoices from '../src/pages/invoices.js';
import signIn from '../src/pages/sign-in.js';

// The page modules are imported directly (no Vite); the keys match import.meta.glob('./pages/**/*.tsx').
const makeApp = () =>
  createSite({ '/pages/index.tsx': index, '/pages/account.tsx': account, '/pages/invoices.tsx': invoices, '/pages/sign-in.tsx': signIn }, {});
const SESSION = { cookie: 'session=demo' };

describe('dashboard', () => {
  it('sends an authenticated page to 401 without a session', async () => {
    expect((await makeApp().fetch(new Request('http://localhost/'))).status).toBe(401);
  });

  it('renders the overview for a session, with the theme island and the chart elements', async () => {
    const response = await makeApp().fetch(new Request('http://localhost/', { headers: SESSION }));
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain('Good morning, Carla');
    expect(html).toContain('data-island="ThemeToggle"');
    expect(html).toContain('<tk-chart');
  });

  it('keeps the hooks the theme stylesheets style', async () => {
    const overview = await (await makeApp().fetch(new Request('http://localhost/', { headers: SESSION }))).text();
    expect(overview).toContain('app-shell db-app');
    const signInPage = await (await makeApp().fetch(new Request('http://localhost/sign-in'))).text();
    for (const hook of ['db-auth', 'db-backdrop', 'db-stage']) expect(signInPage, hook).toContain(hook);
  });

  it('renders the invoice table island with its data', async () => {
    const html = await (await makeApp().fetch(new Request('http://localhost/invoices', { headers: SESSION }))).text();
    expect(html).toContain('data-island="InvoiceTable"');
    expect(html).toContain('INV-1052');
  });

  it('account renders for a session and never the secret', async () => {
    const response = await makeApp().fetch(new Request('http://localhost/account', { headers: SESSION }));
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain('Hello, Carla');
    expect(html).not.toContain('tk_live_DEMO_KEY_NOT_REAL');
  });

  it('sign-in is public and the demo action sets the session cookie', async () => {
    const page = await makeApp().fetch(new Request('http://localhost/sign-in'));
    expect(page.status).toBe(200);
    expect(await page.text()).toContain('Sign in to Studio Lume');

    const post = await makeApp().fetch(
      new Request('http://localhost/sign-in', {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded', 'sec-fetch-site': 'same-origin' },
        body: 'email=carla%40studiolume.com&password=demo-pass-1',
      }),
    );
    expect(post.status).toBe(303);
    expect(post.headers.get('set-cookie')).toContain('session=demo');
  });
});

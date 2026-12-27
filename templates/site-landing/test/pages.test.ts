import { describe, expect, it } from 'vitest';
import { createSite } from '../src/site.js';
import account from '../src/pages/account.js';
import index from '../src/pages/index.js';
import signIn from '../src/pages/sign-in.js';
import signOut from '../src/pages/sign-out.js';
import { THEME_SCRIPT, THEME_TOGGLE_SCRIPT } from '../src/theme.js';

// The page modules are imported directly (no Vite); the keys match import.meta.glob('./pages/**/*.tsx').
const makeApp = () =>
  createSite(
    { '/pages/index.tsx': index, '/pages/account.tsx': account, '/pages/sign-in.tsx': signIn, '/pages/sign-out.tsx': signOut },
    {},
  );
const post = (path: string, body = '') =>
  makeApp().fetch(
    new Request('http://localhost' + path, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', 'sec-fetch-site': 'same-origin' }, body }),
  );

describe('landing', () => {
  it('renders the landing page with the pricing island', async () => {
    const response = await makeApp().fetch(new Request('http://localhost/'));
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain('data-island="PricingToggle"');
    expect(html).toContain('Questions before you start');
  });

  it('follows the system theme unless one is saved, applied before anything is painted', async () => {
    const html = await (await makeApp().fetch(new Request('http://localhost/'))).text();
    expect(html).toMatch(/<html[^>]* data-theme="auto"/);
    const script = html.indexOf(THEME_SCRIPT);
    expect(script).toBeGreaterThan(-1);
    expect(script).toBeLessThan(html.indexOf('</head>'));
    expect(html.includes(THEME_TOGGLE_SCRIPT)).toBe(false);
    expect(html).toContain('data-island="ThemeToggle"');
  });

  it('keeps the hooks the theme stylesheets style', async () => {
    const html = await (await makeApp().fetch(new Request('http://localhost/'))).text();
    for (const hook of ['lp-hero', 'lp-stage', 'lp-bento', 'lp-steps', 'lp-plan', 'lp-faq', 'lp-cta']) expect(html, hook).toContain(hook);
  });

  it('account is 401 without a session', async () => {
    expect((await makeApp().fetch(new Request('http://localhost/account'))).status).toBe(401);
  });

  it('account renders for a session and never the secret', async () => {
    const response = await makeApp().fetch(new Request('http://localhost/account', { headers: { cookie: 'session=demo' } }));
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain('Hello, Ana');
    expect(html).not.toContain('DEMO_KEY_NOT_REAL');
  });

  it('sends a browser without a session to the sign-in page', async () => {
    const response = await makeApp().fetch(new Request('http://localhost/account', { headers: { accept: 'text/html' } }));
    expect(response.status).toBe(303);
    expect(response.headers.get('location')).toBe('http://localhost/sign-in');
  });

  it('signs in through the form: the cookie it sets opens the account', async () => {
    const response = await post('/sign-in', 'email=ana%40example.com&password=demo-pass-1');
    expect(response.status).toBe(303);
    expect(response.headers.get('location')).toBe('/account');
    const cookie = response.headers.get('set-cookie')?.split(';')[0] ?? '';
    const page = await makeApp().fetch(new Request('http://localhost/account', { headers: { cookie } }));
    expect(page.status).toBe(200);
  });

  it('a rejected sign-in keeps the email and never sends the password back', async () => {
    const response = await post('/sign-in', 'email=ana%40example.com&password=short');
    expect(response.status).toBe(422);
    const html = await response.text();
    expect(html).toContain('value="ana@example.com"');
    expect(html).toContain('aria-invalid="true"');
    expect(html).not.toContain('value="short"');
  });

  it('signs out with a post that clears the cookie', async () => {
    const response = await post('/sign-out');
    expect(response.status).toBe(303);
    expect(response.headers.get('set-cookie')).toContain('Max-Age=0');
  });

  it('the account has the app menu on phones, and the quotes are a carousel that works without script', async () => {
    const page = await (await makeApp().fetch(new Request('http://localhost/account', { headers: { cookie: 'session=demo' } }))).text();
    expect(page).toContain('data-open="app-menu"');
    expect(page).toContain('class="modal drawer drawer-start"');
    const home = await (await makeApp().fetch(new Request('http://localhost/'))).text();
    expect(home).toMatch(/class="carousel-track[^"]*" tabindex="0"/);
    expect(home).not.toMatch(/data-autoplay|<marquee/);
  });
});

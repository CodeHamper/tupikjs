import { describe, expect, it } from 'vitest';
import { createSite } from '../src/site.js';
import { inPeriod, queryInvoices, readFilters } from '../src/components/invoices/query.js';
import { CUSTOMERS } from '../src/data/customers.js';
import { INVOICES } from '../src/data/invoices.js';
import account from '../src/pages/account.js';
import inbox from '../src/pages/inbox.js';
import index from '../src/pages/index.js';
import invoices from '../src/pages/invoices.js';
import newInvoice from '../src/pages/new-invoice.js';
import signIn from '../src/pages/sign-in.js';
import { THEME_SCRIPT, THEME_TOGGLE_SCRIPT } from '../src/theme.js';

// The page modules are imported directly (no Vite); the keys match import.meta.glob('./pages/**/*.tsx').
const makeApp = () =>
  createSite(
    {
      '/pages/index.tsx': index,
      '/pages/account.tsx': account,
      '/pages/inbox.tsx': inbox,
      '/pages/invoices.tsx': invoices,
      '/pages/new-invoice.tsx': newInvoice,
      '/pages/sign-in.tsx': signIn,
    },
    {},
  );
const SESSION = { cookie: 'session=demo' };
const get = (path: string) => makeApp().fetch(new Request('http://localhost' + path, { headers: SESSION }));
const postInvoice = (fields: Record<string, string>) =>
  makeApp().fetch(
    new Request('http://localhost/new-invoice', {
      method: 'POST',
      headers: { ...SESSION, 'content-type': 'application/x-www-form-urlencoded', 'sec-fetch-site': 'same-origin' },
      body: new URLSearchParams(fields).toString(),
    }),
  );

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

  it('follows the system theme unless one is saved, applied before anything is painted', async () => {
    const html = await (await get('/')).text();
    expect(html).toMatch(/<html[^>]* data-theme="auto"/);
    const script = html.indexOf(THEME_SCRIPT);
    expect(script).toBeGreaterThan(-1);
    expect(script).toBeLessThan(html.indexOf('</head>'));
    expect(html.includes(THEME_TOGGLE_SCRIPT)).toBe(false);
    expect(html).toContain('data-island="ThemeToggle"');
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

describe('invoice filters', () => {
  it('reads the address and drops what it does not know', () => {
    const read = (query: string) => readFilters(new URLSearchParams(query));
    expect(read('q=lume&status=overdue&from=2026-03-01&to=2026-03-31')).toEqual({ q: 'lume', status: 'overdue', from: '2026-03-01', to: '2026-03-31' });
    expect(read('status=lost&from=yesterday&to=2026-02-31')).toEqual({ q: '', status: 'all', from: '', to: '' });
    expect(read('from=2026-03-31&to=2026-03-01')).toMatchObject({ from: '2026-03-01', to: '2026-03-31' });
  });

  it('includes both ends of the period and matches text', () => {
    expect(inPeriod(INVOICES, { from: '2026-03-19', to: '2026-03-20' }).map((row) => row.number)).toEqual(['INV-1052', 'INV-1051']);
    expect(inPeriod(INVOICES, { from: '', to: '' })).toHaveLength(INVOICES.length);
    expect(queryInvoices(INVOICES, { text: 'brisa', status: 'all', sortKey: 'due', direction: 'ascending' })).toHaveLength(1);
  });

  it('applies the period on the page and in the API, which needs a session', async () => {
    const html = await (await get('/invoices?from=2026-03-19&to=2026-03-20')).text();
    expect(html).toContain('INV-1052');
    expect(html).not.toContain('INV-1043');
    expect(html).toContain('Due Mar 19, 2026 to Mar 20, 2026');
    const rows = (await (await get('/api/invoices?from=2026-03-19&to=2026-03-20')).json()) as { number: string }[];
    expect(rows.map((row) => row.number)).toEqual(['INV-1052', 'INV-1051']);
    expect((await makeApp().fetch(new Request('http://localhost/api/invoices'))).status).toBe(401);
  });

  it('says so when no invoice is due in the period', async () => {
    expect(await (await get('/invoices?from=2020-01-01&to=2020-01-02')).text()).toContain('No invoices due in this period');
  });
});

describe('new invoice', () => {
  const VALID = { customer: 'Casa Brisa Bakery', amount: '120.50', due: '2026-04-06', note: '' };

  it('accepts a valid invoice and goes to the list', async () => {
    const response = await postInvoice(VALID);
    expect(response.status).toBe(303);
    expect(response.headers.get('location')).toBe('/invoices?created');
  });

  it.each([
    ['an unknown customer', { customer: 'Nobody' }, 'Choose a customer from the list'],
    ['a weekend', { due: '2026-04-04' }, 'Choose a weekday'],
    ['a past date', { due: '2026-03-02' }, 'Choose a date from today on'],
  ])('rejects %s, says why and keeps the other fields', async (_name, change, message) => {
    const response = await postInvoice({ ...VALID, ...change });
    expect(response.status).toBe(422);
    const html = await response.text();
    expect(html).toContain(message);
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain('value="120.50"');
  });
});

describe('app shell and inbox', () => {
  it('opens the command palette from a link, with pages, actions and every customer as options', async () => {
    const html = await (await get('/')).text();
    expect(html).toMatch(/<a [^>]*href="\/invoices"[^>]*data-open="command-menu"[^>]*data-hotkey="mod\+k"/);
    expect(html).toContain('id="command-menu"');
    expect(html).toContain('data-value="theme"');
    for (const customer of CUSTOMERS) expect(html).toContain(`/invoices?q=${encodeURIComponent(customer.name)}`);
  });

  it('opens the phone menu from the start side', async () => {
    expect(await (await get('/')).text()).toContain('class="modal drawer drawer-start"');
  });

  it('keeps role="log" on the wrapper, so the messages stay a list', async () => {
    const html = await (await get('/inbox')).text();
    expect(html).toMatch(/<div[^>]*role="log"[^>]*><ol class="chat">/);
    expect(html).toContain('data-composer');
    expect(html).toContain('data-resizable');
  });
});

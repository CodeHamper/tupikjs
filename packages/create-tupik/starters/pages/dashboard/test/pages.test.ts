import { describe, expect, it } from 'vitest';
import { createSite } from '../src/site.js';
import account from '../src/pages/account.js';
import index from '../src/pages/index.js';

// The page modules are imported directly (no Vite); the keys match import.meta.glob('./pages/**/*.tsx').
const makeApp = () => createSite({ '/pages/index.tsx': index, '/pages/account.tsx': account }, {});

describe('landing', () => {
  it('renders the landing page with the pricing island', async () => {
    const response = await makeApp().fetch(new Request('http://localhost/'));
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain('data-island="PricingToggle"');
    expect(html).toContain('Questions before you start');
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
});

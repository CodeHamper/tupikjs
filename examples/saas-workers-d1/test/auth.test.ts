import { describe, expect, it } from 'vitest';
import { createLocalApp } from './support/app.js';
import { browser } from './support/browser.js';
import { PASSWORD } from './support/clinic.js';

const account = { email: 'dora@clinic.example', password: PASSWORD, name: 'Dora', workspace: 'Dora Clinic' };

async function code(response: Response): Promise<unknown> {
  return ((await response.json()) as { code?: unknown }).code;
}

describe('sign-up, sign-in and session', () => {
  const { app } = createLocalApp();

  it('signs up into a new workspace and keeps the session in a cookie', async () => {
    const tab = browser(app);
    const { userId } = await tab.signUp(account);
    expect(await (await tab.send('GET', '/auth/me')).json()).toEqual({ userId });
  });

  it('refuses a second account with the same email', async () => {
    const tab = browser(app);
    await tab.send('GET', '/auth/me');
    expect(await code(await tab.send('POST', '/auth/signup', account))).toBe('EMAIL_TAKEN');
  });

  it('signs in with the password and out again', async () => {
    const tab = browser(app);
    expect(await code(await tab.signIn(account.email, 'wrong password here'))).toBe('INVALID_CREDENTIALS');
    expect(await code(await tab.signIn('nobody@clinic.example', PASSWORD))).toBe('INVALID_CREDENTIALS');
    expect((await tab.signIn(account.email, PASSWORD)).status).toBe(200);
    expect((await tab.send('POST', '/auth/logout')).status).toBe(204);
    expect(await (await tab.send('GET', '/auth/me')).json()).toEqual({ userId: null });
  });

  it('refuses a write without the CSRF token', async () => {
    const response = await app.fetch(new Request('https://app.example.com/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: account.email, password: PASSWORD }),
    }));
    expect([response.status, await code(response)]).toEqual([403, 'CSRF_INVALID']);
  });

  it('limits password guessing per client IP (Durable Object counters)', async () => {
    const tab = browser(app);
    await tab.send('GET', '/auth/me');
    const guess = () => tab.fetch(new Request('https://app.example.com/auth/login', {
      method: 'POST',
      headers: { 'cf-connecting-ip': '203.0.113.7', 'content-type': 'application/json' },
      body: JSON.stringify({ email: account.email, password: 'guess number n' }),
    }));
    const statuses = [];
    for (let attempt = 0; attempt < 11; attempt += 1) statuses.push((await guess()).status);
    expect(statuses).toEqual([...Array<number>(10).fill(401), 429]);
  });
});

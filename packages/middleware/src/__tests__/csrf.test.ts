import { describe, expect, it } from 'vitest';
import { csrf } from '../csrf.js';
import { harness, request } from './helpers.js';

const SECRET = 'tupik-csrf-test-secret-with-32-bytes!!';
const ORIGIN = 'https://app.example';

/** Full `name=value` pair from the first Set-Cookie header. */
function issuedCookie(response: Response): string {
  const [cookie] = response.headers.getSetCookie();
  if (cookie === undefined) throw new Error('missing set-cookie');
  const pair = cookie.split(';')[0];
  if (pair === undefined) throw new Error('malformed set-cookie');
  return pair;
}

function issuedToken(response: Response): string {
  const pair = issuedCookie(response);
  return pair.slice(pair.indexOf('=') + 1);
}

/** Issues a token through a safe GET and returns both the pair and the raw token. */
async function issue(app: { fetch(request: Request): Promise<Response> }): Promise<{ cookie: string; token: string }> {
  const response = await app.fetch(request('/'));
  expect(response.status).toBeLessThan(400);
  return { cookie: issuedCookie(response), token: issuedToken(response) };
}

function post(headers: Record<string, string>): Request {
  return request('/', { method: 'POST', headers });
}

function tamper(token: string): string {
  const dot = token.indexOf('.');
  const nonce = token.slice(0, dot);
  const signature = token.slice(dot + 1);
  const first = signature[0] === 'A' ? 'B' : 'A';
  return nonce + '.' + first + signature.slice(1);
}

describe('csrf — safe methods', () => {
  it('sets a signed token cookie on GET without one', async () => {
    const { app } = harness(csrf({ secret: SECRET }));
    const response = await app.fetch(request('/'));

    expect(response.status).toBe(200);
    const [cookie] = response.headers.getSetCookie();
    expect(cookie).toMatch(
      /^__Host-tupik_csrf=[A-Za-z0-9_-]{43}\.[A-Za-z0-9_-]{43}; Path=\/; Secure; SameSite=Lax$/,
    );
    expect(cookie).not.toContain('Domain');
    expect(cookie).not.toContain('HttpOnly');
  });

  it('does not rotate a valid token cookie', async () => {
    const { app, calls } = harness(csrf({ secret: SECRET }));
    const { cookie } = await issue(app);

    const response = await app.fetch(request('/', { headers: { cookie } }));
    expect(response.status).toBe(200);
    expect(response.headers.getSetCookie()).toEqual([]);
    expect(calls()).toBe(2);
  });

  it('replaces a malformed token cookie on GET', async () => {
    const { app, calls } = harness(csrf({ secret: SECRET }));
    const response = await app.fetch(request('/', { headers: { cookie: '__Host-tupik_csrf=not-a-token' } }));

    expect(response.status).toBe(200);
    expect(response.headers.getSetCookie()).toHaveLength(1);
    expect(issuedToken(response)).not.toBe('not-a-token');
    expect(calls()).toBe(1);
  });

  it('uses custom cookie and header names with configured flags', async () => {
    const { app } = harness(
      csrf({ secret: SECRET, cookieName: 'csrf_cookie', headerName: 'x-xsrf-token', secure: false, sameSite: 'Strict' }),
    );
    const response = await app.fetch(request('/'));

    const [cookie] = response.headers.getSetCookie();
    expect(cookie).toMatch(/^csrf_cookie=[A-Za-z0-9_-]{43}\.[A-Za-z0-9_-]{43}; Path=\/; SameSite=Strict$/);
    expect(cookie).not.toContain('Secure');
    expect(cookie).not.toContain('HttpOnly');

    const { cookie: pair, token } = await issue(app);
    const ok = await app.fetch(post({ cookie: pair, 'x-xsrf-token': token }));
    expect(ok.status).toBe(200);
  });

  it('omits Secure when disabled', async () => {
    const { app } = harness(csrf({ secret: SECRET, secure: false, cookieName: 'dev_csrf' }));
    const response = await app.fetch(request('/'));

    const [cookie] = response.headers.getSetCookie();
    expect(cookie).toMatch(/^dev_csrf=.*; Path=\/; SameSite=Lax$/);
    expect(cookie).not.toContain('Secure');
  });

  it("emits Secure for sameSite 'None' with the default secure: true", async () => {
    const { app } = harness(csrf({ secret: SECRET, sameSite: 'None' }));
    const response = await app.fetch(request('/'));

    const [cookie] = response.headers.getSetCookie();
    expect(cookie).toMatch(/; Path=\/; Secure; SameSite=None$/);
  });

  it('appends the cookie to a handler response without dropping its headers', async () => {
    const { app } = harness(
      csrf({ secret: SECRET }),
      () => new Response('created', { status: 201, headers: { 'x-app': 'one', 'set-cookie': 'app=1; Path=/' } }),
    );
    const response = await app.fetch(request('/'));

    expect(response.status).toBe(201);
    await expect(response.text()).resolves.toBe('created');
    expect(response.headers.get('x-app')).toBe('one');
    const cookies = response.headers.getSetCookie();
    expect(cookies).toHaveLength(2);
    expect(cookies[0]).toContain('app=1');
    expect(cookies[1]).toContain('__Host-tupik_csrf=');
  });

  it('appends the cookie through ctx.resHeaders when the handler returns undefined', async () => {
    const { app } = harness(csrf({ secret: SECRET }), () => undefined);
    const response = await app.fetch(request('/'));

    expect(response.status).toBe(204);
    const [cookie] = response.headers.getSetCookie();
    expect(cookie).toContain('__Host-tupik_csrf=');
  });

  it('treats OPTIONS as safe', async () => {
    const { app, calls } = harness(csrf({ secret: SECRET }));
    const response = await app.fetch(request('/', { method: 'OPTIONS' }));

    expect(response.status).toBe(200);
    expect(response.headers.getSetCookie()).toHaveLength(1);
    expect(calls()).toBe(1);
  });
});

describe('csrf — unsafe methods', () => {
  it('rejects POST without the header and does not call the handler', async () => {
    const { app, calls } = harness(csrf({ secret: SECRET }));
    const { cookie } = await issue(app);
    const before = calls();

    const response = await app.fetch(post({ cookie }));
    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({ code: 'CSRF_INVALID', message: 'Invalid CSRF token' });
    expect(calls()).toBe(before);
  });

  it('rejects a missing cookie, a malformed token, a bad signature and a mismatch', async () => {
    const first = harness(csrf({ secret: SECRET }));
    const second = harness(csrf({ secret: SECRET }));
    const { cookie, token } = await issue(first.app);
    const other = await issue(second.app);

    const cases: Array<Record<string, string>> = [
      { 'x-csrf-token': token },
      { cookie: '__Host-tupik_csrf=abc', 'x-csrf-token': 'abc' },
      { cookie: '__Host-tupik_csrf=' + tamper(token), 'x-csrf-token': tamper(token) },
      { cookie, 'x-csrf-token': other.token },
    ];
    for (const headers of cases) {
      const response = await first.app.fetch(post(headers));
      expect(response.status).toBe(403);
      await expect(response.json()).resolves.toMatchObject({ code: 'CSRF_INVALID' });
    }
    expect(first.calls()).toBe(1);
  });

  it('passes a matching header and cookie and preserves the handler response', async () => {
    const { app, calls } = harness(
      csrf({ secret: SECRET }),
      () => new Response(JSON.stringify({ created: true }), { status: 201, headers: { 'content-type': 'application/json' } }),
    );
    const { cookie, token } = await issue(app);

    const response = await app.fetch(post({ cookie, 'x-csrf-token': token }));
    expect(response.status).toBe(201);
    await expect(response.json()).resolves.toEqual({ created: true });
    expect(calls()).toBe(2);
  });
});

describe('csrf — origins', () => {
  it('accepts an exact matching Origin', async () => {
    const { app } = harness(csrf({ secret: SECRET, origins: [ORIGIN] }));
    const { cookie, token } = await issue(app);

    const response = await app.fetch(post({ cookie, 'x-csrf-token': token, origin: ORIGIN }));
    expect(response.status).toBe(200);
  });

  it('rejects an Origin outside the list even when Sec-Fetch-Site says same-origin', async () => {
    const { app, calls } = harness(csrf({ secret: SECRET, origins: [ORIGIN] }));
    const { cookie, token } = await issue(app);
    const before = calls();

    const different = await app.fetch(
      post({ cookie, 'x-csrf-token': token, origin: 'https://evil.example', 'sec-fetch-site': 'same-origin' }),
    );
    expect(different.status).toBe(403);
    expect(calls()).toBe(before);
  });

  it('without Origin, accepts only same-origin, same-site, none or an absent Sec-Fetch-Site', async () => {
    for (const origins of [[ORIGIN], undefined]) {
      const { app } = harness(csrf(origins === undefined ? { secret: SECRET } : { secret: SECRET, origins }));
      const { cookie, token } = await issue(app);
      for (const site of ['same-origin', 'same-site', 'none', undefined]) {
        const headers: Record<string, string> = { cookie, 'x-csrf-token': token };
        if (site !== undefined) headers['sec-fetch-site'] = site;
        expect((await app.fetch(post(headers))).status).toBe(200);
      }
      const cross = await app.fetch(post({ cookie, 'x-csrf-token': token, 'sec-fetch-site': 'cross-site' }));
      expect(cross.status).toBe(403);
    }
  });

  it('without origins, a cross-site request is rejected even with a valid token', async () => {
    const { app } = harness(csrf({ secret: SECRET }));
    const { cookie, token } = await issue(app);
    const response = await app.fetch(
      post({ cookie, 'x-csrf-token': token, origin: 'https://evil.example', 'sec-fetch-site': 'cross-site' }),
    );
    expect(response.status).toBe(403);
  });
});

describe('csrf — configuration', () => {
  it('throws TypeError for an empty secret', () => {
    expect(() => csrf({ secret: '' })).toThrow(TypeError);
    expect(() => csrf({ secret: '' })).toThrow(/secret/);
  });

  it("throws TypeError for sameSite 'None' with secure: false", () => {
    expect(() => csrf({ secret: SECRET, sameSite: 'None', secure: false, cookieName: 'c' })).toThrow(TypeError);
  });

  it('throws when the default __Host- cookie would be sent without Secure', () => {
    expect(() => csrf({ secret: SECRET, secure: false })).toThrow(/__Host-/);
  });
});

describe('csrf — session binding', () => {
  it('binds the token to the session id: a token from another session is rejected and replaced', async () => {
    let session: string | undefined = 'session-a';
    const { app, calls } = harness(csrf({ secret: SECRET, session: () => session }));
    const { cookie, token } = await issue(app);

    expect((await app.fetch(post({ cookie, 'x-csrf-token': token }))).status).toBe(200);

    session = 'session-b';
    expect((await app.fetch(post({ cookie, 'x-csrf-token': token }))).status).toBe(403);
    const refreshed = await app.fetch(request('/', { headers: { cookie } }));
    expect(refreshed.headers.getSetCookie()).toHaveLength(1);
    const next = { cookie: issuedCookie(refreshed), token: issuedToken(refreshed) };
    expect((await app.fetch(post({ cookie: next.cookie, 'x-csrf-token': next.token }))).status).toBe(200);

    session = undefined;
    expect((await app.fetch(post({ cookie: next.cookie, 'x-csrf-token': next.token }))).status).toBe(403);
    expect(calls()).toBe(4);
  });

  it('rejects a secret shorter than 32 bytes at creation, naming the option', () => {
    expect(() => csrf({ secret: 'short-secret' })).toThrow(TypeError);
    expect(() => csrf({ secret: 'short-secret' })).toThrow(/at least 32 bytes/);
  });

  it('issues a token for a cookieName that names an Object.prototype member', async () => {
    const { app } = harness(csrf({ secret: SECRET, cookieName: 'constructor', secure: false }));
    const response = await app.fetch(request('/'));
    expect(response.status).toBe(200);
    expect(response.headers.getSetCookie()[0]).toMatch(/^constructor=/);
  });
});

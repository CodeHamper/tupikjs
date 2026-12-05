import { createApp, createModule } from '@tupik/core';
import { describe, expect, it } from 'vitest';
import { csrf, MemorySessionStore, session } from '../index.js';
import type { SessionStore } from '../index.js';
import { request } from './helpers.js';

interface Data {
  userId: string;
  role: 'admin' | 'member';
}

function setup(options: { idleTimeoutMs?: number; absoluteTimeoutMs?: number } = {}) {
  const clock = { now: 1_000_000 };
  const store = new MemorySessionStore({ now: () => clock.now });
  const sessions = session<Data>({ store, now: () => clock.now, ...options });
  const module = createModule('', { access: 'public' })
    .use(sessions)
    .post('/login', {
      handler: async (ctx) => {
        await sessions.get(ctx).create({ userId: 'u1', role: 'member' }, { userId: 'u1' });
        return { ok: true };
      },
    })
    .get('/me', { handler: (ctx) => ({ data: sessions.get(ctx).data ?? null }) })
    .post('/rotate', {
      handler: async (ctx) => {
        await sessions.get(ctx).rotate();
        return { ok: true };
      },
    })
    .post('/role', {
      handler: async (ctx) => {
        const current = sessions.get(ctx);
        if (current.data !== undefined) await current.update({ ...current.data, role: 'admin' });
        return new Response('raw');
      },
    })
    .post('/logout', {
      handler: async (ctx) => {
        await sessions.get(ctx).destroy();
        return { ok: true };
      },
    })
    .post('/logout-all', {
      handler: async (ctx) => ({ revoked: await sessions.get(ctx).revokeAll() }),
    });
  const app = createApp();
  app.register(module);
  return { app, clock, store, sessions };
}

function cookieOf(response: Response): string {
  const [header] = response.headers.getSetCookie();
  if (header === undefined) throw new Error('no set-cookie');
  return header.split(';')[0] ?? '';
}

async function login(app: { fetch(request: Request): Promise<Response> }): Promise<string> {
  return cookieOf(await app.fetch(request('/login', { method: 'POST' })));
}

const me = async (app: { fetch(request: Request): Promise<Response> }, cookie: string) =>
  (await (await app.fetch(request('/me', { headers: { cookie } }))).json()) as { data: Data | null };

describe('session', () => {
  it('creates a __Host- cookie with an opaque random id and reads typed data back', async () => {
    const { app } = setup();
    const response = await app.fetch(request('/login', { method: 'POST' }));
    const [header] = response.headers.getSetCookie();
    expect(header).toMatch(/^__Host-tupik_session=[A-Za-z0-9_-]{43}; Path=\/; Max-Age=604800; Secure; HttpOnly; SameSite=Lax$/);
    expect(await me(app, cookieOf(response))).toEqual({ data: { userId: 'u1', role: 'member' } });
    expect(await me(app, '__Host-tupik_session=' + 'A'.repeat(43))).toEqual({ data: null });
  });

  it('never hands the raw id to the store', async () => {
    const seen: string[] = [];
    const inner = new MemorySessionStore();
    const store: SessionStore = {
      get: (key) => inner.get(key),
      set: (key, record) => {
        seen.push(key);
        inner.set(key, record);
      },
      delete: (key) => inner.delete(key),
      deleteByUser: (user) => inner.deleteByUser(user),
    };
    const sessions = session({ store });
    const app = createApp();
    app.register(createModule('', { access: 'public' }).use(sessions).post('/', { handler: async (ctx) => (await sessions.get(ctx).create({ a: 1 }), {}) }));
    const id = cookieOf(await app.fetch(request('/', { method: 'POST' }))).split('=')[1] ?? '';
    expect(seen).toHaveLength(1);
    expect(seen[0]).toMatch(/^[0-9a-f]{64}$/);
    expect(seen[0]).not.toContain(id);
  });

  it('clears an unknown or malformed cookie', async () => {
    const { app } = setup();
    const response = await app.fetch(request('/me', { headers: { cookie: '__Host-tupik_session=bad' } }));
    expect(response.headers.getSetCookie()[0]).toMatch(/^__Host-tupik_session=; Path=\/; Max-Age=0;/);
  });

  it('slides the idle expiry and enforces the absolute one', async () => {
    const { app, clock } = setup({ idleTimeoutMs: 60_000, absoluteTimeoutMs: 150_000 });
    const cookie = await login(app);
    clock.now += 50_000;
    expect((await me(app, cookie)).data).not.toBeNull();
    clock.now += 50_000; // 100 s after login, 50 s after the last use
    expect((await me(app, cookie)).data).not.toBeNull();
    clock.now += 70_000; // idle expired
    expect((await me(app, cookie)).data).toBeNull();

    const other = await login(app);
    for (let step = 0; step < 3; step += 1) {
      clock.now += 50_000;
      await me(app, other);
    }
    expect((await me(app, other)).data).toBeNull(); // 150 s absolute
  });

  it('rotate() issues a new id and kills the old one; destroy() clears the cookie', async () => {
    const { app } = setup();
    const cookie = await login(app);
    const rotated = cookieOf(await app.fetch(request('/rotate', { method: 'POST', headers: { cookie } })));
    expect(rotated).not.toBe(cookie);
    expect((await me(app, cookie)).data).toBeNull();
    expect((await me(app, rotated)).data).not.toBeNull();

    const logout = await app.fetch(request('/logout', { method: 'POST', headers: { cookie: rotated } }));
    expect(logout.headers.getSetCookie()[0]).toMatch(/Max-Age=0/);
    expect((await me(app, rotated)).data).toBeNull();
  });

  it('update() persists on raw Responses; create() replaces a previous session (fixation)', async () => {
    const { app } = setup();
    const cookie = await login(app);
    expect((await app.fetch(request('/role', { method: 'POST', headers: { cookie } }))).status).toBe(200);
    expect((await me(app, cookie)).data?.role).toBe('admin');
    const again = cookieOf(await app.fetch(request('/login', { method: 'POST', headers: { cookie } })));
    expect(again).not.toBe(cookie);
    expect((await me(app, cookie)).data).toBeNull();
  });

  it('revokes every session of a user', async () => {
    const { app, sessions } = setup();
    const first = await login(app);
    const second = await login(app);
    const response = await app.fetch(request('/logout-all', { method: 'POST', headers: { cookie: first } }));
    expect(await response.json()).toEqual({ revoked: 2 });
    expect((await me(app, second)).data).toBeNull();
    const third = await login(app);
    expect(await sessions.revokeUser('u1')).toBe(1);
    expect((await me(app, third)).data).toBeNull();
  });

  it('validates options and requires the middleware before get()', () => {
    const store = new MemorySessionStore();
    expect(() => session({ store, cookie: { domain: 'example.com' } })).toThrow(/__Host-/);
    expect(() => session({ store, idleTimeoutMs: 0 })).toThrow(TypeError);
    expect(() => session({ store, idleTimeoutMs: 10, absoluteTimeoutMs: 5 })).toThrow(TypeError);
    expect(() => session({ store }).get({ rawStore: new Map() })).toThrow(/register/);
  });

  it('binds csrf tokens to the session id with no glue', async () => {
    const store = new MemorySessionStore();
    const sessions = session<{ n: number }>({ store });
    const app = createApp();
    app.register(
      createModule('', { access: 'public' })
        .use(sessions)
        .use(csrf({ secret: 'csrf-secret-with-at-least-32-bytes!!', session: sessions }))
        .get('/', { handler: () => ({}) })
        .post('/login', { handler: async (ctx) => (await sessions.get(ctx).create({ n: 1 }), {}) })
        .post('/act', { handler: () => ({ done: true }) }),
    );
    const anon = await app.fetch(request('/'));
    const csrfCookie = anon.headers.getSetCookie()[0]?.split(';')[0] ?? '';
    const token = csrfCookie.slice(csrfCookie.indexOf('=') + 1);
    const loginResponse = await app.fetch(
      request('/login', { method: 'POST', headers: { cookie: csrfCookie, 'x-csrf-token': token } }),
    );
    expect(loginResponse.status).toBe(200);
    const sessionCookie = loginResponse.headers.getSetCookie().find((value) => value.startsWith('__Host-tupik_session'))?.split(';')[0] ?? '';
    // The anonymous token no longer validates once a session exists.
    const stale = await app.fetch(
      request('/act', { method: 'POST', headers: { cookie: `${csrfCookie}; ${sessionCookie}`, 'x-csrf-token': token } }),
    );
    expect(stale.status).toBe(403);
    const fresh = await app.fetch(request('/', { headers: { cookie: `${csrfCookie}; ${sessionCookie}` } }));
    const bound = fresh.headers.getSetCookie()[0]?.split(';')[0] ?? '';
    const boundToken = bound.slice(bound.indexOf('=') + 1);
    const ok = await app.fetch(
      request('/act', { method: 'POST', headers: { cookie: `${bound}; ${sessionCookie}`, 'x-csrf-token': boundToken } }),
    );
    expect(ok.status).toBe(200);
  });
});

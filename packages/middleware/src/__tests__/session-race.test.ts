import { createApp, createModule } from '@tupik/core';
import type { TupikApp } from '@tupik/core';
import { describe, expect, it } from 'vitest';
import { D1SessionStore, KVSessionStore, MemorySessionStore, session } from '../index.js';
import type { SessionHandle, SessionStore } from '../index.js';
import { SqliteD1, FakeKV } from './fakes.js';
import { request } from './helpers.js';

interface Data {
  userId: string;
  n: number;
}

const MINUTE = 60_000;
type Clock = { now: number };
type Factory = (clock: Clock) => SessionStore;

function deferred(): { promise: Promise<void>; resolve: () => void } {
  let resolve: () => void = () => undefined;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

/** A third-party store that predates the optional `touch` method. */
function withoutTouch(inner: SessionStore): SessionStore {
  return {
    get: (key, context) => inner.get(key, context),
    set: (key, record, context) => inner.set(key, record, context),
    delete: (key, context) => inner.delete(key, context),
    deleteByUser: (userId, context) => inner.deleteByUser(userId, context),
  };
}

/** A third-party store that has `touch` and predates the optional `extend` method. */
function withoutExtend(inner: MemorySessionStore): SessionStore {
  return { ...withoutTouch(inner), touch: (key, record) => inner.touch(key, record) };
}

const stores: [string, Factory][] = [
  ['MemorySessionStore', (clock) => new MemorySessionStore({ now: () => clock.now })],
  ['D1SessionStore', (clock) => new D1SessionStore({ database: new SqliteD1(), now: () => clock.now })],
  ['KVSessionStore', (clock) => new KVSessionStore({ namespace: new FakeKV(clock), now: () => clock.now })],
  ['a store without touch() and extend()', (clock) => withoutTouch(new MemorySessionStore({ now: () => clock.now }))],
  ['a store with touch() and without extend()', (clock) => withoutExtend(new MemorySessionStore({ now: () => clock.now }))],
];

interface Harness {
  app: TupikApp<Record<string, unknown>>;
  clock: Clock;
  store: SessionStore;
  revokeUser: () => Promise<number>;
  /** Action run by the slow `/slow` request once it is released; set before each race. */
  act: { run: (handle: SessionHandle<Data>) => Promise<void> };
  entered: { promise: Promise<void>; resolve: () => void };
  release: { promise: Promise<void>; resolve: () => void };
}

function setup(make: Factory): Harness {
  const clock: Clock = { now: 1_000_000 };
  const store = make(clock);
  const sessions = session<Data>({ store, now: () => clock.now });
  const harness: Harness = {
    app: createApp(),
    clock,
    store,
    revokeUser: () => sessions.revokeUser('u1'),
    act: { run: async () => undefined },
    entered: deferred(),
    release: deferred(),
  };
  const module = createModule('', { access: 'public' })
    .use(sessions)
    .post('/login', {
      handler: async (ctx) => {
        await sessions.get(ctx).create({ userId: 'u1', n: 0 }, { userId: 'u1' });
        return { ok: true };
      },
    })
    .get('/me', { handler: (ctx) => ({ data: sessions.get(ctx).data ?? null }) })
    .post('/slow', {
      handler: async (ctx) => {
        // The request is in flight (session loaded) until the test releases it.
        harness.entered.resolve();
        await harness.release.promise;
        await harness.act.run(sessions.get(ctx));
        return { ok: true };
      },
    })
    .post('/set', {
      handler: async (ctx) => {
        await sessions.get(ctx).update({ userId: 'u1', n: Number(new URL(ctx.req.url).searchParams.get('n')) });
        return { kept: sessions.get(ctx).data !== undefined };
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
  harness.app.register(module);
  return harness;
}

function cookieOf(response: Response): string {
  const header = response.headers.getSetCookie().find((value) => value.startsWith('__Host-tupik_session=') && !value.includes('Max-Age=0'));
  return header?.split(';')[0] ?? '';
}

async function login(h: Harness): Promise<string> {
  return cookieOf(await h.app.fetch(request('/login', { method: 'POST' })));
}

async function call(h: Harness, path: string, cookie: string): Promise<Response> {
  return h.app.fetch(request(path, { method: 'POST', headers: { cookie } }));
}

async function me(h: Harness, cookie: string): Promise<unknown> {
  return ((await (await h.app.fetch(request('/me', { headers: { cookie } }))).json()) as { data: unknown }).data;
}

/**
 * Starts a slow request with `cookie`, runs `rival` while it is in flight, then
 * lets it finish. Returns the slow request's response.
 */
async function race(h: Harness, cookie: string, act: Harness['act']['run'], rival: () => Promise<unknown>): Promise<Response> {
  h.act.run = act;
  h.entered = deferred();
  h.release = deferred();
  const slow = call(h, '/slow', cookie);
  await h.entered.promise;
  await rival();
  h.release.resolve();
  return slow;
}

const noop = async (): Promise<void> => undefined;

describe.each(stores)('session races on %s', (_name, make) => {
  it('a request that started before a logout does not re-create the session when it ends', async () => {
    const h = setup(make);
    const cookie = await login(h);
    const response = await race(h, cookie, noop, async () => {
      h.clock.now += 2 * MINUTE; // the sliding expiry is due at the end of the slow request
      await call(h, '/logout', cookie);
    });
    expect(response.status).toBe(200);
    expect(await me(h, cookie)).toBeNull();
    expect(await h.revokeUser()).toBe(0);
  });

  it('a dirty update() after a logout does not resurrect the destroyed session', async () => {
    const h = setup(make);
    const cookie = await login(h);
    const response = await race(
      h,
      cookie,
      async (handle) => handle.update({ userId: 'u1', n: 1 }),
      () => call(h, '/logout', cookie),
    );
    expect(response.status).toBe(200);
    expect(await me(h, cookie)).toBeNull();
    expect(await h.revokeUser()).toBe(0);
    // The browser may already carry the cookie of a new sign-in: a stale answer must not clear it.
    expect(response.headers.getSetCookie()).toEqual([]);
  });

  it('a rotate() after a logout issues no working session', async () => {
    const h = setup(make);
    const cookie = await login(h);
    const response = await race(
      h,
      cookie,
      async (handle) => handle.rotate(),
      () => call(h, '/logout', cookie),
    );
    expect(response.status).toBe(200);
    const issued = cookieOf(response);
    if (issued !== '') expect(await me(h, issued)).toBeNull();
    expect(await me(h, cookie)).toBeNull();
    expect(await h.revokeUser()).toBe(0);
  });

  it('a request that started before revokeAll() does not restore any session of the user', async () => {
    const h = setup(make);
    const first = await login(h);
    const second = await login(h);
    const response = await race(h, first, noop, async () => {
      h.clock.now += 2 * MINUTE;
      expect(await (await call(h, '/logout-all', second)).json()).toEqual({ revoked: 2 });
    });
    expect(response.status).toBe(200);
    expect(await me(h, first)).toBeNull();
    expect(await me(h, second)).toBeNull();
    expect(await h.revokeUser()).toBe(0);
  });

  it('a sliding renewal keeps the data another request wrote meanwhile', async () => {
    const h = setup(make);
    const cookie = await login(h);
    const startedAt = h.clock.now;
    await race(h, cookie, noop, async () => {
      h.clock.now += 5 * MINUTE; // the sliding expiry is due at the end of the slow request
      await call(h, '/set?n=2', cookie);
    });
    expect(await me(h, cookie)).toEqual({ userId: 'u1', n: 2 });
    // The renewal itself still happened: the session outlives the expiry it was created with.
    h.clock.now = startedAt + 32 * MINUTE;
    expect(await me(h, cookie)).toEqual({ userId: 'u1', n: 2 });
    expect(await h.revokeUser()).toBe(1);
  });

  it('a rotate() keeps the data another request wrote meanwhile', async () => {
    const h = setup(make);
    const cookie = await login(h);
    const response = await race(h, cookie, async (handle) => handle.rotate(), () => call(h, '/set?n=2', cookie));
    expect(await me(h, cookieOf(response))).toEqual({ userId: 'u1', n: 2 });
    expect(await me(h, cookie)).toBeNull();
  });

  it('a rotate() after an update() of the same request keeps that update', async () => {
    const h = setup(make);
    const cookie = await login(h);
    const act = async (handle: SessionHandle<Data>): Promise<void> => {
      await handle.update({ userId: 'u1', n: 3 });
      await handle.rotate();
      expect(handle.data).toEqual({ userId: 'u1', n: 3 });
    };
    const response = await race(h, cookie, act, async () => undefined);
    expect(await me(h, cookieOf(response))).toEqual({ userId: 'u1', n: 3 });
  });

  it('keeps the session alive for a request that is not raced (control)', async () => {
    const h = setup(make);
    const cookie = await login(h);
    const response = await race(h, cookie, async (handle) => handle.update({ userId: 'u1', n: 7 }), async () => undefined);
    expect(response.status).toBe(200);
    expect(await me(h, cookie)).toEqual({ userId: 'u1', n: 7 });
    expect(await h.revokeUser()).toBe(1);
  });
});

// The stores with an atomic `rotate`. In the others an update between the copy and the delete is still lost.
describe.each(stores.slice(0, 2))('rotate() next to an update() on %s', (_name, make) => {
  it('keeps every update that was accepted, wherever it lands', async () => {
    const kept: boolean[] = [];
    for (let turns = 0; turns < 12; turns += 1) {
      const h = setup(make);
      const cookie = await login(h);
      h.act.run = (handle) => handle.rotate();
      h.release.resolve();
      const rotation = call(h, '/slow', cookie);
      // The last update arrives after the rotation, when the old id is gone.
      if (turns === 11) await rotation;
      for (let turn = 0; turn < turns; turn += 1) await new Promise((resolve) => setImmediate(resolve));
      // 500 when the request found no session at all: update() needs one.
      const response = await call(h, '/set?n=2', cookie);
      const accepted = response.status === 200 && ((await response.json()) as { kept: boolean }).kept;
      kept.push(accepted);
      expect(await me(h, cookieOf(await rotation))).toEqual({ userId: 'u1', n: accepted ? 2 : 0 });
      expect(await me(h, cookie)).toBeNull();
    }
    expect([kept.at(0), kept.at(-1)]).toEqual([true, false]);
  });

  it('two rotations of one session leave one session', async () => {
    const h = setup(make);
    const cookie = await login(h);
    h.act.run = (handle) => handle.rotate();
    h.release.resolve();
    const issued = (await Promise.all([call(h, '/slow', cookie), call(h, '/slow', cookie)])).map(cookieOf).filter((each) => each !== '');
    expect(issued).toHaveLength(1);
    expect(await me(h, issued[0] ?? '')).toEqual({ userId: 'u1', n: 0 });
    expect(await h.revokeUser()).toBe(1);
  });
});

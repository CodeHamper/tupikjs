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

/** Awaited before each step of a store: one call of the memory store, one statement of D1. */
interface Gate {
  pass: () => Promise<void>;
}

/** Every call of `inner` waits for `gate` first. Optional methods that `inner` lacks stay absent. */
function gated(inner: MemorySessionStore, gate: Gate): SessionStore {
  return new Proxy<SessionStore>(inner, {
    get(target, name) {
      const method: unknown = Reflect.get(target, name, target);
      if (typeof method !== 'function') return method;
      return async (...args: unknown[]): Promise<unknown> => {
        await gate.pass();
        const result: unknown = Reflect.apply(method, target, args);
        // One step only because it ends before anything else can run.
        expect(result).not.toBeInstanceOf(Promise);
        return result;
      };
    },
  });
}

/**
 * Runs `request` and, right before its store step number `at`, the whole of `rival`. Returns false when `request` has
 * no such step: `rival` ran after it then. Walking `at` from 0 until false visits every point where `rival` can land,
 * whatever the speed of the machine.
 */
async function runInside(gate: Gate, at: number, request: () => Promise<unknown>, rival: () => Promise<unknown>): Promise<boolean> {
  let step = 0;
  let landed = false;
  const count = async (): Promise<void> => {
    step += 1;
    if (step !== at + 1) return;
    landed = true;
    gate.pass = noop;
    await rival();
    gate.pass = count;
  };
  gate.pass = count;
  await request();
  gate.pass = noop;
  if (!landed) await rival();
  return landed;
}

const atomicStores: [string, (clock: Clock, gate: Gate) => SessionStore][] = [
  ['MemorySessionStore', (clock, gate) => gated(new MemorySessionStore({ now: () => clock.now }), gate)],
  [
    'D1SessionStore',
    (clock, gate) => {
      const database = new SqliteD1();
      database.beforeStatement = () => gate.pass();
      return new D1SessionStore({ database, now: () => clock.now });
    },
  ],
];

// The stores with an atomic `rotate`. In the others an update between the copy and the delete is still lost.
describe.each(atomicStores)('rotate() next to an update() on %s', (_name, make) => {
  async function start(): Promise<{ h: Harness; gate: Gate; cookie: string; rotate: () => Promise<Response> }> {
    const gate: Gate = { pass: noop };
    const h = setup((clock) => make(clock, gate));
    const cookie = await login(h);
    h.act.run = (handle) => handle.rotate();
    h.release.resolve();
    return { h, gate, cookie, rotate: () => call(h, '/slow', cookie) };
  }

  /** Whether the update was accepted. 500 when the request found no session at all: update() needs one. */
  async function update(h: Harness, cookie: string): Promise<boolean> {
    const response = await call(h, '/set?n=2', cookie);
    return response.status === 200 && ((await response.json()) as { kept: boolean }).kept;
  }

  /** An accepted update moved along, a refused one left no trace, and the old id is gone. */
  async function expectMoved(h: Harness, cookie: string, rotation: Response | undefined, accepted: boolean | undefined): Promise<void> {
    if (rotation === undefined || accepted === undefined) throw new Error('both requests must have run');
    expect(await me(h, cookieOf(rotation))).toEqual({ userId: 'u1', n: accepted ? 2 : 0 });
    expect(await me(h, cookie)).toBeNull();
    expect(await h.revokeUser()).toBe(1);
  }

  it('keeps every update that was accepted, wherever it lands in the rotation', async () => {
    const kept: (boolean | undefined)[] = [];
    for (let at = 0, inside = true; inside; at += 1) {
      const { h, gate, cookie, rotate } = await start();
      let rotation: Response | undefined;
      let accepted: boolean | undefined;
      inside = await runInside(gate, at, async () => (rotation = await rotate()), async () => (accepted = await update(h, cookie)));
      kept.push(accepted);
      await expectMoved(h, cookie, rotation, accepted);
    }
    // At least: before the session is loaded, before it is rotated, and after the rotation, when the old id is gone.
    expect(kept.length).toBeGreaterThanOrEqual(3);
    expect([kept.at(0), kept.at(-1)]).toEqual([true, false]);
  });

  it('refuses an update whose session was rotated meanwhile, wherever the rotation lands in it', async () => {
    const kept: (boolean | undefined)[] = [];
    for (let at = 0, inside = true; inside; at += 1) {
      const { h, gate, cookie, rotate } = await start();
      let rotation: Response | undefined;
      let accepted: boolean | undefined;
      inside = await runInside(gate, at, async () => (accepted = await update(h, cookie)), async () => (rotation = await rotate()));
      kept.push(accepted);
      await expectMoved(h, cookie, rotation, accepted);
    }
    // Before the session is loaded, between the load and the write, and after the write.
    expect(kept).toEqual([false, false, true]);
  });

  it('two rotations of one session leave one session, wherever the second lands in the first', async () => {
    let rounds = 0;
    for (let inside = true; inside; rounds += 1) {
      const { h, gate, rotate } = await start();
      const responses: Response[] = [];
      const run = async (): Promise<unknown> => responses.push(await rotate());
      inside = await runInside(gate, rounds, run, run);
      expect(responses).toHaveLength(2);
      const issued = responses.map(cookieOf).filter((each) => each !== '');
      expect(issued).toHaveLength(1);
      expect(await me(h, issued[0] ?? '')).toEqual({ userId: 'u1', n: 0 });
      expect(await h.revokeUser()).toBe(1);
    }
    expect(rounds).toBeGreaterThanOrEqual(3);
  });
});

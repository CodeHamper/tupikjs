import { createApp, createModule } from '@tupik/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryTokenStore, createSession, createSessionClient } from '../index.js';
import type { SessionOptions, SessionTokens } from '../index.js';
import { countingSignal, deferred, fakeStore, flush } from './support.js';

const BASE = 'https://api.acme.test';
const KEY = 'tupik.session';
const stored = (tokens: SessionTokens): Record<string, string> => ({ [KEY]: JSON.stringify(tokens) });

/** A server that accepts `valid` and records the token of each request. */
function server(valid: () => string) {
  const seen: (string | null)[] = [];
  const bodies: string[] = [];
  const send = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(input, init);
    seen.push(request.headers.get('authorization'));
    bodies.push(await request.text());
    return request.headers.get('authorization') === `Bearer ${valid()}` ? Response.json({ ok: true }) : new Response('no', { status: 401 });
  });
  return { send: send as unknown as typeof fetch, seen, bodies };
}

function setup(options: Partial<SessionOptions> = {}) {
  const store = fakeStore();
  const onError = vi.fn();
  const session = createSession({ baseUrl: BASE, store, onError, ...options });
  return { store, onError, session };
}

beforeEach(() => void vi.useFakeTimers({ now: 1_000_000 }));
afterEach(() => {
  expect(vi.getTimerCount()).toBe(0);
  vi.useRealTimers();
});

describe('stored session', () => {
  it('starts loading, reads the store once and tells the listeners', async () => {
    const store = fakeStore(stored({ accessToken: 'a1' }));
    const { session } = setup({ store });
    const listener = vi.fn();
    session.subscribe(listener);
    expect(session.getStatus()).toBe('loading');
    expect(await Promise.all([session.restore(), session.restore()])).toEqual(['signed-in', 'signed-in']);
    await session.restore();
    expect(store.get).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(await session.accessToken()).toBe('a1');
  });

  it('is signed out with an empty store', async () => {
    const { session } = setup();
    expect(await session.restore()).toBe('signed-out');
    expect(await session.headers()).toEqual({});
  });

  it.each(['not json', '"text"', '{}', '{"accessToken":""}', 'null'])('deletes a value it cannot read: %s', async (value) => {
    const store = fakeStore({ [KEY]: value });
    const { session } = setup({ store });
    expect(await session.restore()).toBe('signed-out');
    expect(store.values.size).toBe(0);
  });

  it('reports the failure to delete such a value', async () => {
    const store = fakeStore({ [KEY]: 'broken' });
    store.delete = async () => { throw new Error('read-only'); };
    const { session, onError } = setup({ store });
    expect(await session.restore()).toBe('signed-out');
    expect(onError).toHaveBeenCalledWith(new Error('read-only'));
  });

  it('keeps the value and tries again after a read that failed', async () => {
    const store = fakeStore(stored({ accessToken: 'a1', refreshToken: 'r1', expiresAt: 9e15 }));
    vi.mocked(store.get).mockRejectedValueOnce(new Error('locked'));
    const { session, onError } = setup({ store });
    expect(await session.restore()).toBe('signed-out');
    expect(onError).toHaveBeenCalledWith(new Error('locked'));
    expect(store.values.size).toBe(1);
    expect(await session.accessToken()).toBe('a1');
    expect(session.getStatus()).toBe('signed-in');
  });

  it('refuses a base URL without an origin', () => {
    expect(() => createSession({ baseUrl: '/api', store: createMemoryTokenStore() })).toThrow(/absolute http/);
  });
});

describe('sign-in and sign-out', () => {
  it('stores the tokens, then deletes them', async () => {
    const { store, session } = setup({ key: 'other' });
    await session.signIn({ accessToken: 'a1', refreshToken: 'r1' });
    expect(JSON.parse(store.values.get('other') ?? '')).toEqual({ accessToken: 'a1', refreshToken: 'r1' });
    expect(session.getStatus()).toBe('signed-in');
    expect(await session.headers()).toEqual({ authorization: 'Bearer a1' });
    await session.signOut();
    expect(session.getStatus()).toBe('signed-out');
    expect(store.values.size).toBe(0);
    expect(await session.accessToken()).toBeUndefined();
  });

  it('settles on what the store has when a sign-in cannot be stored', async () => {
    const { store, session } = setup();
    vi.mocked(store.set).mockRejectedValueOnce(new Error('full'));
    await expect(session.signIn({ accessToken: 'a1' })).rejects.toThrow('full');
    expect(session.getStatus()).toBe('signed-out');
  });

  it('forgets the token at once and rejects when the deletion fails', async () => {
    const { store, session } = setup();
    await session.signIn({ accessToken: 'a1' });
    vi.mocked(store.delete).mockRejectedValueOnce(new Error('busy'));
    const done = session.signOut();
    expect(session.getStatus()).toBe('signed-out');
    await expect(done).rejects.toThrow('busy');
  });

  it('a sign-out during a slow sign-in wins, in memory and on the device', async () => {
    const { store, session } = setup();
    const gate = deferred<void>();
    vi.mocked(store.set).mockImplementationOnce(async (key, value) => {
      await gate.promise;
      store.values.set(key, value);
    });
    const signingIn = session.signIn({ accessToken: 'a1' });
    const signingOut = session.signOut();
    gate.resolve();
    await Promise.all([signingIn, signingOut]);
    expect(session.getStatus()).toBe('signed-out');
    expect(store.values.size).toBe(0);
  });

  it('a slow first read does not undo a sign-out', async () => {
    const store = fakeStore();
    const gate = deferred<string | null>();
    vi.mocked(store.get).mockReturnValueOnce(gate.promise);
    const { session } = setup({ store });
    const restoring = session.restore();
    await flush();
    await session.signOut();
    gate.resolve(JSON.stringify({ accessToken: 'old' }));
    expect(await restoring).toBe('signed-out');
  });

  it('a slow first read that fails does not undo a sign-in', async () => {
    const store = fakeStore();
    const gate = deferred<string | null>();
    vi.mocked(store.get).mockReturnValueOnce(gate.promise);
    const { session } = setup({ store });
    const restoring = session.restore();
    await flush();
    await session.signIn({ accessToken: 'new' });
    gate.reject(new Error('late'));
    expect(await restoring).toBe('signed-in');
  });

  it('removes a listener, and reports one that throws without skipping the others', async () => {
    const report = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { session } = setup();
    const gone = vi.fn();
    const kept = vi.fn();
    session.subscribe(gone)();
    session.subscribe(() => { throw new Error('listener'); });
    session.subscribe(kept);
    await session.signIn({ accessToken: 'a1' });
    expect(gone).not.toHaveBeenCalled();
    expect(kept).toHaveBeenCalledTimes(1);
    expect(report).toHaveBeenCalledWith(new Error('listener'));
    report.mockRestore();
  });

  it('uses reportError of the platform when there is one and no onError', async () => {
    const report = vi.fn();
    vi.stubGlobal('reportError', report);
    const store = fakeStore();
    vi.mocked(store.get).mockRejectedValueOnce(new Error('locked'));
    await createSession({ baseUrl: BASE, store }).restore();
    expect(report).toHaveBeenCalledWith(new Error('locked'));
    vi.unstubAllGlobals();
  });
});

describe('fetch', () => {
  it('sends the token to the origin of the API only', async () => {
    const api = server(() => 'a1');
    const { session } = setup({ fetch: api.send });
    await session.signIn({ accessToken: 'a1' });
    await session.fetch(`${BASE}/me`);
    await session.fetch(new URL('https://API.acme.test:443/me'));
    await session.fetch(new Request(`${BASE}/me`));
    for (const other of ['https://evil.test/', 'http://api.acme.test/', 'https://api.acme.test:8443/', 'https://api.acme.test.evil.test/']) await session.fetch(other);
    expect(api.seen).toEqual(['Bearer a1', 'Bearer a1', 'Bearer a1', null, null, null, null]);
    expect(session.getStatus()).toBe('signed-in');
  });

  it('keeps an authorization header the caller set, and sends none when signed out', async () => {
    const api = server(() => 'mine');
    const { session } = setup({ fetch: api.send });
    await session.fetch(`${BASE}/public`);
    await session.signIn({ accessToken: 'a1' });
    await session.fetch(`${BASE}/me`, { headers: { authorization: 'Bearer mine' } });
    expect(api.seen).toEqual([null, 'Bearer mine']);
  });

  it('uses the global fetch by default', async () => {
    const api = server(() => 'a1');
    vi.stubGlobal('fetch', api.send);
    const { session } = setup();
    await session.signIn({ accessToken: 'a1' });
    expect((await session.fetch(`${BASE}/me`)).status).toBe(200);
    vi.unstubAllGlobals();
  });

  it('renews once for many 401s and repeats each request with its body', async () => {
    const api = server(() => 'a2');
    const refresh = vi.fn(async () => ({ accessToken: 'a2', refreshToken: 'r2' }));
    const { store, session } = setup({ fetch: api.send, refresh });
    await session.signIn({ accessToken: 'a1', refreshToken: 'r1' });
    const answers = await Promise.all(['one', 'two', 'three'].map((body) => session.fetch(`${BASE}/notes`, { method: 'POST', body })));
    expect(answers.map((answer) => answer.status)).toEqual([200, 200, 200]);
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(refresh).toHaveBeenCalledWith({ accessToken: 'a1', refreshToken: 'r1' }, expect.any(AbortSignal));
    expect(api.bodies.slice().sort()).toEqual(['one', 'one', 'three', 'three', 'two', 'two']);
    expect(JSON.parse(store.values.get(KEY) ?? '')).toEqual({ accessToken: 'a2', refreshToken: 'r2' });
  });

  it('repeats only once: a second 401 goes to the caller and the session stays', async () => {
    const api = server(() => 'never');
    const { session } = setup({ fetch: api.send, refresh: async () => ({ accessToken: 'a2' }) });
    await session.signIn({ accessToken: 'a1' });
    expect((await session.fetch(`${BASE}/me`)).status).toBe(401);
    expect(api.seen).toEqual(['Bearer a1', 'Bearer a2']);
    expect(session.getStatus()).toBe('signed-in');
  });

  it('signs out when the server refuses the refresh', async () => {
    const api = server(() => 'a2');
    const { store, session } = setup({ fetch: api.send, refresh: async () => null });
    await session.signIn({ accessToken: 'a1' });
    expect((await session.fetch(`${BASE}/me`)).status).toBe(401);
    expect(session.getStatus()).toBe('signed-out');
    expect(store.values.size).toBe(0);
  });

  it('keeps the session when the refresh gets no answer, and rejects with its error instead of a final 401', async () => {
    const cancel = vi.fn();
    const send = (async () => new Response(new ReadableStream({ cancel }), { status: 401 })) as typeof fetch;
    const { store, session, onError } = setup({ fetch: send, refresh: async () => { throw new TypeError('offline'); } });
    await session.signIn({ accessToken: 'a1' });
    await expect(session.fetch(`${BASE}/me`)).rejects.toThrow(new TypeError('offline'));
    expect(cancel).toHaveBeenCalledTimes(1); // The refused answer does not hold its connection.
    expect(session.getStatus()).toBe('signed-in');
    expect(store.values.size).toBe(1);
    expect(onError).toHaveBeenCalledWith(new TypeError('offline'));
  });

  it('a sign-out during a refresh without an answer leaves the 401 to the caller', async () => {
    const gate = deferred<SessionTokens | null>();
    const { session } = setup({ fetch: server(() => 'a2').send, refresh: () => gate.promise });
    await session.signIn({ accessToken: 'a1' });
    const request = session.fetch(`${BASE}/me`);
    await flush();
    await session.signOut();
    gate.reject(new TypeError('offline'));
    expect((await request).status).toBe(401);
  });

  it('without refresh, an unauthorized answer ends the session', async () => {
    const { store, session, onError } = setup({ fetch: server(() => 'x').send });
    await session.signIn({ accessToken: 'a1' });
    vi.mocked(store.delete).mockRejectedValueOnce(new Error('busy'));
    expect((await session.fetch(`${BASE}/me`)).status).toBe(401);
    expect(session.getStatus()).toBe('signed-out');
    expect(onError).toHaveBeenCalledWith(new Error('busy'));
  });

  it('isUnauthorized decides which answers count', async () => {
    const send = (async () => new Response(null, { status: 419 })) as typeof fetch;
    const refresh = vi.fn(async () => null);
    const { session } = setup({ fetch: send, refresh, isUnauthorized: (response) => response.status === 419 });
    await session.signIn({ accessToken: 'a1' });
    await session.fetch(`${BASE}/me`);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('a 401 that arrives after another request renewed the token does not renew it again', async () => {
    const slow = deferred<Response>();
    let calls = 0;
    const send = (async (input: Request) => {
      calls += 1;
      if (calls === 1) return slow.promise;
      return input.headers.get('authorization') === 'Bearer a2' ? new Response('ok') : new Response(null, { status: 401 });
    }) as unknown as typeof fetch;
    const refresh = vi.fn(async () => ({ accessToken: 'a2' }));
    const { session } = setup({ fetch: send, refresh });
    await session.signIn({ accessToken: 'a1' });
    const first = session.fetch(`${BASE}/slow`);
    await flush();
    await session.fetch(`${BASE}/fast`);
    slow.resolve(new Response(null, { status: 401 }));
    expect((await first).status).toBe(200);
    expect(refresh).toHaveBeenCalledTimes(1);
  });
});

describe('two users on one phone', () => {
  const a = { accessToken: 'a1', refreshToken: 'ra' };
  const b = { accessToken: 'b1', refreshToken: 'rb' };

  it('a late 401 of the first user is not repeated as the second', async () => {
    const slow = deferred<Response>();
    const seen: (string | null)[] = [];
    const send = (async (input: Request) => { seen.push(input.headers.get('authorization')); return slow.promise; }) as unknown as typeof fetch;
    const refresh = vi.fn(async () => null);
    const { session } = setup({ fetch: send, refresh });
    await session.signIn(a);
    const request = session.fetch(`${BASE}/notes`, { method: 'POST', body: 'from a' });
    await flush();
    await session.signOut();
    await session.signIn(b);
    slow.resolve(new Response(null, { status: 401 }));
    expect((await request).status).toBe(401);
    expect(seen).toEqual(['Bearer a1']);
    expect(refresh).not.toHaveBeenCalled();
    expect(await session.accessToken()).toBe('b1');
  });

  it('a request that waited for a refresh of the first user does not go out as the second', async () => {
    const gate = deferred<SessionTokens | null>();
    const api = server(() => 'b1');
    const { session } = setup({ fetch: api.send, refresh: () => gate.promise });
    await session.signIn({ ...a, expiresAt: 1 });
    const request = session.fetch(`${BASE}/me`);
    await flush();
    await session.signIn(b);
    gate.resolve({ accessToken: 'a2' });
    expect((await request).status).toBe(401);
    expect(api.seen).toEqual([null]);
  });

  it('a refresh that ends while the second user signs in does not replace them, in memory nor on the device', async () => {
    const writing = deferred<void>();
    const refreshed = deferred<SessionTokens | null>();
    const { store, session } = setup({ refresh: () => refreshed.promise });
    await session.signIn({ ...a, expiresAt: 1 });
    vi.mocked(store.set).mockImplementationOnce(async (key, value) => {
      await writing.promise;
      store.values.set(key, value);
    });
    const signingIn = session.signIn(b);
    const token = session.accessToken(); // Of the first user, who is still signed in.
    await flush();
    refreshed.resolve({ accessToken: 'a2' });
    await flush();
    writing.resolve();
    await Promise.all([signingIn, token]);
    await flush();
    expect(await session.accessToken()).toBe('b1');
    expect(JSON.parse(store.values.get(KEY) ?? '')).toEqual(b);
  });
});

describe('refresh', () => {
  const soon = { accessToken: 'a1', refreshToken: 'r1', expiresAt: 1_020_000 };

  it('renews ahead of the expiry', async () => {
    const api = server(() => 'a2');
    const refresh = vi.fn(async () => ({ accessToken: 'a2', expiresAt: 2_000_000 }));
    const { session } = setup({ fetch: api.send, refresh });
    await session.signIn(soon);
    await session.fetch(`${BASE}/me`);
    expect(api.seen).toEqual(['Bearer a2']);
    await session.accessToken();
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('respects refreshAheadMs and the clock', async () => {
    let time = 0;
    const refresh = vi.fn(async () => null);
    const { session } = setup({ refresh, refreshAheadMs: 10, now: () => time });
    await session.signIn({ accessToken: 'a1', expiresAt: 100 });
    time = 89;
    expect(await session.accessToken()).toBe('a1');
    time = 90;
    expect(await session.accessToken()).toBeUndefined();
  });

  it('keeps the refresh token of a server that does not rotate it, in memory and on the device', async () => {
    let time = 0;
    let count = 0;
    const seen: (string | undefined)[] = [];
    const { store, session } = setup({
      now: () => time,
      refresh: async ({ refreshToken }) => {
        seen.push(refreshToken);
        count += 1;
        return refreshToken === 'r1' ? { accessToken: `n${count}`, expiresAt: time + 100_000 } : null;
      },
    });
    await session.signIn({ accessToken: 'a1', refreshToken: 'r1', expiresAt: 0 });
    expect(await session.accessToken()).toBe('n1');
    time = 100_000;
    expect(await session.accessToken()).toBe('n2');
    expect(seen).toEqual(['r1', 'r1']);
    expect(JSON.parse(store.values.get(KEY) ?? '')).toEqual({ accessToken: 'n2', refreshToken: 'r1', expiresAt: 200_000 });
    expect(session.getStatus()).toBe('signed-in');
  });

  it('a sign-out during a refresh is final', async () => {
    const gate = deferred<SessionTokens | null>();
    const { store, session } = setup({ refresh: () => gate.promise });
    await session.signIn(soon);
    const token = session.accessToken();
    await flush();
    await session.signOut();
    gate.resolve({ accessToken: 'a2' });
    expect(await token).toBeUndefined();
    expect(session.getStatus()).toBe('signed-out');
    expect(store.values.size).toBe(0);
  });

  it('a refresh of the previous user does not touch, nor hold back, the next one', async () => {
    const gate = deferred<SessionTokens | null>();
    const refresh = vi.fn<NonNullable<SessionOptions['refresh']>>().mockReturnValueOnce(gate.promise).mockResolvedValueOnce({ accessToken: 'b2' });
    const { session } = setup({ refresh });
    await session.signIn(soon);
    const old = session.accessToken();
    await flush();
    await session.signIn({ accessToken: 'b1', expiresAt: 1_000_001 });
    expect(await session.accessToken()).toBe('b2');
    gate.resolve(null);
    expect(await old).toBe('b2');
    expect(session.getStatus()).toBe('signed-in');
  });

  it('gives up after refreshTimeoutMs, aborts the call and keeps the session', async () => {
    let received: AbortSignal | undefined;
    const { session, onError } = setup({ refreshTimeoutMs: 50, refresh: (_tokens, signal) => { received = signal; return new Promise(() => undefined); } });
    await session.signIn(soon);
    const token = session.accessToken();
    await vi.advanceTimersByTimeAsync(50);
    expect(await token).toBe('a1');
    expect(received?.aborted).toBe(true);
    expect(onError).toHaveBeenCalledWith(new Error('The session refresh timed out'));
  });

  it('does not hand out an expired token when the renewal gets no answer, and shares that renewal', async () => {
    let time = 0;
    const down = new Error('down');
    const refresh = vi.fn<NonNullable<SessionOptions['refresh']>>().mockRejectedValue(down);
    const api = server(() => 'a1');
    const { session } = setup({ now: () => time, refresh, fetch: api.send });
    await session.signIn({ accessToken: 'a1', refreshToken: 'r1', expiresAt: 10_000 });
    time = 9_999; // Renewed ahead of time, but still good.
    expect(await session.accessToken()).toBe('a1');
    time = 10_000;
    const results = await Promise.allSettled([session.accessToken(), session.headers()]);
    expect(results).toEqual([{ status: 'rejected', reason: down }, { status: 'rejected', reason: down }]);
    expect(refresh).toHaveBeenCalledTimes(2);
    expect(session.getStatus()).toBe('signed-in');
    // `fetch` still asks the server, which may accept it.
    expect((await session.fetch(`${BASE}/me`)).status).toBe(200);
    refresh.mockResolvedValueOnce({ accessToken: 'a2' });
    expect(await session.headers()).toEqual({ authorization: 'Bearer a2' });
  });

  it('a renewal of the previous user that fails is not an error of the next one', async () => {
    const gate = deferred<SessionTokens | null>();
    const { session } = setup({ refresh: () => gate.promise });
    await session.signIn({ accessToken: 'a1', expiresAt: 1 });
    const token = session.accessToken();
    await flush();
    await session.signIn({ accessToken: 'b1', expiresAt: 2_000_000 });
    gate.reject(new Error('down'));
    expect(await token).toBe('b1');
  });

  it('goes on with the new token when it cannot be stored', async () => {
    const { store, session, onError } = setup({ refresh: async () => ({ accessToken: 'a2' }) });
    await session.signIn(soon);
    vi.mocked(store.set).mockRejectedValueOnce(new Error('full'));
    expect(await session.accessToken()).toBe('a2');
    expect(onError).toHaveBeenCalledWith(new Error('full'));
  });

  it('a caller that aborts does not wait for the refresh, and leaves no listener', async () => {
    const gate = deferred<SessionTokens | null>();
    const { session } = setup({ fetch: server(() => 'a2').send, refresh: () => gate.promise });
    await session.signIn(soon);
    const { controller, listeners } = countingSignal();
    const request = session.fetch(`${BASE}/me`, { signal: controller.signal });
    await flush();
    controller.abort(new Error('left the screen'));
    await expect(request).rejects.toThrow('left the screen');
    gate.resolve({ accessToken: 'a2' });
    await flush();
    expect(listeners()).toBeLessThanOrEqual(1); // The one Node adds for the Request itself.
    expect(await session.accessToken()).toBe('a2');
  });

  it('an aborted signal stops the request before it is sent', async () => {
    const api = server(() => 'a1');
    const { session } = setup({ fetch: api.send });
    await session.signIn({ accessToken: 'a1' });
    await expect(session.fetch(`${BASE}/me`, { signal: AbortSignal.abort(new Error('gone')) })).rejects.toThrow('gone');
    expect(api.seen).toEqual([]);
  });
});

describe('a sign-in that cannot be stored', () => {
  const old = { accessToken: 'a1', refreshToken: 'r1', expiresAt: 1_000_001 };
  const rotated = { accessToken: 'a2', refreshToken: 'r2', expiresAt: 2_000_000 };
  const next = { accessToken: 'b1', refreshToken: 'rb' };

  /** A session with a refresh and a sign-in under way. The test ends each one. */
  async function both() {
    const refreshed = deferred<SessionTokens | null>();
    const writing = deferred<void>();
    const refresh = vi.fn<NonNullable<SessionOptions['refresh']>>().mockReturnValueOnce(refreshed.promise).mockResolvedValue(null);
    const { store, session } = setup({ refresh });
    await session.signIn(old);
    const token = session.accessToken();
    await flush();
    vi.mocked(store.set).mockImplementationOnce(async (key, value) => {
      await writing.promise;
      store.values.set(key, value);
    });
    const signingIn = session.signIn(next);
    signingIn.catch(() => undefined);
    await flush();
    const onDevice = () => JSON.parse(store.values.get(KEY) ?? 'null') as unknown;
    return { store, session, refresh, refreshed, writing, token, signingIn, onDevice };
  }

  it.each(['before', 'after'])('keeps the tokens of a refresh that ends %s the failure', async (order) => {
    const { session, refresh, refreshed, writing, token, signingIn, onDevice } = await both();
    if (order === 'before') refreshed.resolve(rotated);
    await flush();
    writing.reject(new Error('full'));
    await expect(signingIn).rejects.toThrow('full');
    refreshed.resolve(rotated);
    expect(await token).toBe('a2');
    await flush();
    expect(session.getStatus()).toBe('signed-in');
    expect(onDevice()).toEqual(rotated);
    // The server took r1 out of use: sending it again would end the session.
    expect(await session.accessToken()).toBe('a2');
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('ends the session when that refresh was refused', async () => {
    const { session, refreshed, writing, signingIn, onDevice } = await both();
    refreshed.resolve(null);
    await flush();
    writing.reject(new Error('full'));
    await expect(signingIn).rejects.toThrow('full');
    await flush();
    expect(session.getStatus()).toBe('signed-out');
    expect(onDevice()).toBeNull();
  });

  it('a refused refresh of the session before does not undo a sign-in that is stored', async () => {
    const { session, refreshed, writing, signingIn, onDevice } = await both();
    refreshed.resolve(null);
    await flush();
    writing.resolve();
    await signingIn;
    await flush();
    expect(await session.accessToken()).toBe('b1');
    expect(onDevice()).toEqual(next);
  });

  it('the last of two sign-ins stays, and the first when the last one fails', async () => {
    const { store, session } = setup();
    await Promise.all([session.signIn(old), session.signIn(next)]);
    expect(await session.accessToken()).toBe('b1');
    vi.mocked(store.set).mockImplementationOnce(async (key, value) => void store.values.set(key, value)).mockRejectedValueOnce(new Error('full'));
    const results = await Promise.allSettled([session.signIn(rotated), session.signIn(next)]);
    expect(results.map((result) => result.status)).toEqual(['fulfilled', 'rejected']);
    expect(await session.accessToken()).toBe('a2');
    expect(JSON.parse(store.values.get(KEY) ?? '')).toEqual(rotated);
  });

  it('a first read that finds a broken value does not delete the sign-in stored meanwhile', async () => {
    const store = fakeStore();
    const reading = deferred<string | null>();
    const writing = deferred<void>();
    vi.mocked(store.get).mockReturnValueOnce(reading.promise);
    vi.mocked(store.set).mockImplementationOnce(async (key, value) => {
      await writing.promise;
      store.values.set(key, value);
    });
    const { session } = setup({ store });
    const restoring = session.restore();
    await flush();
    const signingIn = session.signIn(next);
    await flush();
    reading.resolve('broken');
    await flush();
    writing.resolve();
    await Promise.all([restoring, signingIn]);
    expect(session.getStatus()).toBe('signed-in');
    expect(JSON.parse(store.values.get(KEY) ?? 'null')).toEqual(next);
  });
});

describe('typed client', () => {
  const app = createApp({
    authenticate: (ctx) => (ctx.req.headers.get('authorization') === 'Bearer a2' ? { id: 'ana' } : null),
  }).register(createModule('/me').get('/', { access: 'authenticated', handler: () => ({ id: 'ana' }) }));

  it('calls a Tupik app through the session, types included', async () => {
    const { session } = setup({
      fetch: (async (input: RequestInfo | URL, init?: RequestInit) => app.fetch(new Request(input, init))) as typeof fetch,
      refresh: async () => ({ accessToken: 'a2' }),
    });
    await session.signIn({ accessToken: 'a1' });
    const api = createSessionClient<typeof app>(session);
    const result = await api.get('/me');
    if (!result.ok) throw new Error(result.kind);
    const id: string = result.data.id;
    expect(id).toBe('ana');
    // @ts-expect-error: no such route.
    void api.get('/nope').catch(() => undefined);
    await flush();
    await vi.advanceTimersByTimeAsync(30_000);
  });
});

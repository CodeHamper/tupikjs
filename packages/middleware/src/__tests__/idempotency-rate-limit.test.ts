import { createApp, createModule } from '@tupik/core';
import { describe, expect, it } from 'vitest';
import { idempotency, MemoryStore, MemoryTtlStore, rateLimit } from '../index.js';
import { request } from './helpers.js';
import type { Middleware } from './helpers.js';

const WINDOW = 60_000;

/** `POST /pay` behind the middlewares, on one clock. `runs` counts the calls of the handler. */
function setup(order: 'rateLimit first' | 'idempotency first', store = new MemoryTtlStore()) {
  const clock = { now: 1_000_000 };
  const state = { runs: 0 };
  const limit = rateLimit({ windowMs: WINDOW, limit: 3, keyGenerator: () => 'client', store: new MemoryStore({ now: () => clock.now }) });
  const once = idempotency({ store, principal: false });
  const [first, second]: [Middleware, Middleware] = order === 'rateLimit first' ? [limit, once] : [once, limit];
  const module = createModule('', { access: 'public' })
    .use(first)
    .use(second)
    .post('/pay', {
      handler: (ctx) => {
        state.runs += 1;
        // A response built from the context carries the headers that the middlewares set before the handler.
        return ctx.status(201).header('x-order', 'o1').header('retry-after', '7').json({ run: state.runs });
      },
    });
  const app = createApp().register(module);
  const pay = async (key: string): Promise<Response> => app.fetch(request('/pay', { method: 'POST', body: '{}', headers: { 'idempotency-key': key } }));
  return { clock, state, pay };
}

function limits(response: Response): (string | null)[] {
  return ['ratelimit-limit', 'ratelimit-remaining', 'ratelimit-reset'].map((name) => response.headers.get(name));
}

describe('idempotency() behind rateLimit()', () => {
  it('a replay carries the counters of its own request, not the stored ones', async () => {
    const store = new MemoryTtlStore();
    const stored: unknown[] = [];
    const set = store.setIf.bind(store);
    store.setIf = (key, expected, value, ttlMs) => (stored.push(value), set(key, expected, value, ttlMs));
    const { clock, state, pay } = setup('rateLimit first', store);
    expect(limits(await pay('a'))).toEqual(['3', '2', '60']);
    expect(JSON.stringify(stored)).toContain('x-order');
    expect(JSON.stringify(stored)).not.toContain('ratelimit');
    clock.now += 20_000;
    expect(limits(await pay('b'))).toEqual(['3', '1', '40']);
    clock.now += 10_000;
    const replayed = await pay('a');
    expect(limits(replayed)).toEqual(['3', '0', '30']);
    expect(replayed.headers.get('idempotent-replayed')).toBe('true');
    // The rest of the stored response is unchanged.
    expect([replayed.status, replayed.headers.get('x-order'), replayed.headers.get('retry-after')]).toEqual([201, 'o1', '7']);
    expect(await replayed.json()).toEqual({ run: 1 });
    expect(state.runs).toBe(2);

    const refused = await pay('a');
    expect([refused.status, refused.headers.get('idempotent-replayed'), ...limits(refused)]).toEqual([429, null, '3', '0', '30']);
    clock.now += WINDOW;
    expect(limits(await pay('a'))).toEqual(['3', '2', '60']);
  });

  it('an entry stored with those headers by an earlier version is replayed without them', async () => {
    const store = new MemoryTtlStore();
    const { pay } = setup('rateLimit first', store);
    const set = store.setIf.bind(store);
    store.setIf = (key, expected, value, ttlMs) => {
      const entry = value as { headers: [string, string][] };
      return set(key, expected, { ...entry, headers: [...entry.headers, ['ratelimit-remaining', '99'], ['ratelimit-policy', 'old'], ['ratelimit', 'old']] }, ttlMs);
    };
    await pay('a');
    const replayed = await pay('a');
    expect(limits(replayed)).toEqual(['3', '1', expect.any(String)]);
    expect([replayed.headers.get('ratelimit'), replayed.headers.get('ratelimit-policy')]).toEqual([null, null]);
    expect(replayed.headers.get('idempotent-replayed')).toBe('true');
  });
});

describe('idempotency() in front of rateLimit()', () => {
  it('a replay is not counted, so it states no counters', async () => {
    const { pay } = setup('idempotency first');
    expect(limits(await pay('a'))).toEqual(['3', '2', expect.any(String)]);
    const replayed = await pay('a');
    expect(limits(replayed)).toEqual([null, null, null]);
    expect(replayed.headers.get('idempotent-replayed')).toBe('true');
    expect((await pay('b')).headers.get('ratelimit-remaining')).toBe('1');
  });
});

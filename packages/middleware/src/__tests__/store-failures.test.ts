import { createApp, createModule } from '@tupik/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { D1TtlStore, idempotency, KVTtlStore, MemoryTtlStore, webhookSignature } from '../index.js';
import type { StoreErrorInfo, StoreFailureOptions, TtlStore } from '../index.js';
import { FakeKV, SqliteD1 } from './fakes.js';

type Method = 'get' | 'add' | 'set' | 'delete' | 'setIf' | 'deleteIf';

interface Fault {
  /** Which calls fail, counted from 1. */
  readonly calls: readonly number[] | 'all';
  /** `after`: the store does the work and only its answer is lost. */
  readonly when: 'before' | 'after';
}

/** `inner` with chosen calls failing. Methods `inner` does not have stay absent. */
function faulty(inner: TtlStore, faults: Partial<Record<Method, Fault>>): { store: TtlStore; count: (method: Method) => number } {
  const counts = new Map<Method, number>();
  const wrap = <A extends unknown[], R>(method: Method, call: (...args: A) => R | Promise<R>) => async (...args: A): Promise<R> => {
    const count = (counts.get(method) ?? 0) + 1;
    counts.set(method, count);
    const fault = faults[method];
    const fails = fault !== undefined && (fault.calls === 'all' || fault.calls.includes(count));
    if (fails && fault.when === 'before') throw new Error(`${method} failed`);
    const result = await call(...args);
    if (fails) throw new Error(`answer of ${method} lost`);
    return result;
  };
  const { setIf, deleteIf } = inner;
  return {
    store: {
      get: wrap('get', (...args: Parameters<TtlStore['get']>) => inner.get(...args)),
      add: wrap('add', (...args: Parameters<TtlStore['add']>) => inner.add(...args)),
      set: wrap('set', (...args: Parameters<TtlStore['set']>) => inner.set(...args)),
      delete: wrap('delete', (...args: Parameters<TtlStore['delete']>) => inner.delete(...args)),
      ...(setIf === undefined ? {} : { setIf: wrap('setIf', setIf.bind(inner)) }),
      ...(deleteIf === undefined ? {} : { deleteIf: wrap('deleteIf', deleteIf.bind(inner)) }),
    },
    count: (method) => counts.get(method) ?? 0,
  };
}

function withoutConditionals(inner: MemoryTtlStore): TtlStore {
  return {
    get: (key) => inner.get(key),
    add: (key, value, ttlMs) => inner.add(key, value, ttlMs),
    set: (key, value, ttlMs) => inner.set(key, value, ttlMs),
    delete: (key) => inner.delete(key),
  };
}

const stores: [name: string, make: (now: () => number) => TtlStore, complete: Method, release: Method][] = [
  ['MemoryTtlStore', (now) => new MemoryTtlStore({ now }), 'setIf', 'deleteIf'],
  ['D1TtlStore', (now) => new D1TtlStore({ database: new SqliteD1(), now }), 'setIf', 'deleteIf'],
  ['KVTtlStore', (now) => new KVTtlStore({ namespace: new FakeKV(), now }), 'set', 'delete'],
  ['a store without setIf/deleteIf', (now) => withoutConditionals(new MemoryTtlStore({ now })), 'set', 'delete'],
];

const PENDING_TTL = 60_000;
const SECRET = 'whsec-test';

type Outcome = 'ok' | 'throw' | '5xx';

interface Setup {
  readonly send: () => Promise<Response>;
  readonly runs: () => number;
  readonly reports: { error: unknown; info: StoreErrorInfo }[];
  readonly clock: { now: number };
}

function app(kind: 'idempotency' | 'webhook', store: TtlStore, clock: { now: number }, outcome: Outcome, options: StoreFailureOptions): Setup {
  let runs = 0;
  const reports: Setup['reports'] = [];
  const failure: StoreFailureOptions = { storeRetryDelayMs: 0, onStoreError: (error, info) => void reports.push({ error, info }), ...options };
  const middleware =
    kind === 'idempotency'
      ? idempotency({ store, principal: false, pendingTtlMs: PENDING_TTL, ...failure })
      : webhookSignature({ mode: 'token', token: SECRET, header: 'x-token', deliveryId: 'x-id', store, pendingTtlMs: PENDING_TTL, ...failure });
  const tupik = createApp().register(
    createModule('', { access: 'public' })
      .use(middleware)
      .post('/', {
        handler: () => {
          runs += 1;
          if (outcome === 'throw') throw new Error('handler failed');
          return Response.json({ run: runs }, { status: outcome === 'ok' ? 201 : 503, headers: { 'x-from': 'handler' } });
        },
      }),
  );
  const send = async () =>
    tupik.fetch(new Request('https://t.example/', { method: 'POST', body: '{}', headers: { 'idempotency-key': 'k', 'x-token': SECRET, 'x-id': 'k' } }));
  return { send, runs: () => runs, reports, clock };
}

afterEach(() => {
  vi.restoreAllMocks();
});

const kinds = ['idempotency', 'webhook'] as const;

describe.each(stores)('a failing %s', (_name, make, complete, release) => {
  describe.each(kinds)('behind %s', (kind) => {
    /** What a repeat gets once the first attempt is recorded, and while it is pending. */
    const repeated = kind === 'idempotency' ? 201 : 200;
    const pending = kind === 'idempotency' ? 409 : 503;
    // A webhook is marked as done with an unconditional `set` in every store.
    const completing = kind === 'webhook' ? 'set' : complete;

    const setup = (faults: Partial<Record<Method, Fault>>, outcome: Outcome = 'ok', options: StoreFailureOptions = {}) => {
      const clock = { now: 1_000_000 };
      const { store, count } = faulty(make(() => clock.now), faults);
      return { ...app(kind, store, clock, outcome, options), count };
    };

    it('delivers the answer of the handler when the outcome cannot be stored, and reports the error', async () => {
      const t = setup({ [completing]: { calls: 'all', when: 'before' } });
      const first = await t.send();
      expect(first.status).toBe(201);
      expect(first.headers.get('x-from')).toBe('handler');
      expect(await first.json()).toEqual({ run: 1 });
      expect(t.count(completing)).toBe(3);
      expect(t.reports).toEqual([{ error: expect.objectContaining({ message: `${completing} failed` }), info: { operation: 'complete' } }]);
      // The key stays pending: a repeat never runs the handler beside a success nobody recorded.
      expect((await t.send()).status).toBe(pending);
      expect(t.runs()).toBe(1);
      t.clock.now += PENDING_TTL;
      await t.send();
      expect(t.runs()).toBe(2);
    });

    it.each(['before', 'after'] as const)('records the outcome on a second try when the first one fails (%s the write)', async (when) => {
      const t = setup({ [completing]: { calls: [1], when } });
      expect((await t.send()).status).toBe(201);
      expect((await t.send()).status).toBe(repeated);
      expect(t.runs()).toBe(1);
      expect(t.reports).toEqual([]);
    });

    it('runs the handler once when the claim was stored but its answer was lost', async () => {
      const t = setup({ add: { calls: [1], when: 'after' } });
      expect((await t.send()).status).toBe(201);
      expect((await t.send()).status).toBe(repeated);
      expect(t.runs()).toBe(1);
      expect(t.reports).toEqual([]);
    });

    it('does not take a key another attempt holds, even when the first claim fails', async () => {
      const clock = { now: 1_000_000 };
      const inner = make(() => clock.now);
      await inner.add('webhook:k', { state: 'pending', attempt: 'other' }, PENDING_TTL);
      let taken = kind === 'webhook';
      const { store } = faulty(
        {
          ...withoutConditionals(new MemoryTtlStore()),
          get: (key, context) => inner.get(key, context),
          // The rival gets in between the lost call and the retry.
          add: async (key, value, ttlMs, context) => {
            if (!taken) {
              taken = true;
              await inner.add(key, { ...(value as object), attempt: 'other' }, PENDING_TTL, context);
            }
            return inner.add(key, value, ttlMs, context);
          },
        },
        { add: { calls: [1], when: 'after' } },
      );
      const t = app(kind, store, clock, 'ok', {});
      expect((await t.send()).status).toBe(pending);
      expect(t.runs()).toBe(0);
    });

    it.each(['before', 'after'] as const)('answers 500 without running the handler when every claim fails (%s the write), and frees the key', async (when) => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined);
      const t = setup({ add: { calls: [1, 2, 3], when } });
      expect((await t.send()).status).toBe(500);
      expect(t.runs()).toBe(0);
      expect(t.count('add')).toBe(3);
      // Not 409/503: nothing ran, so the retry must not wait for the pending TTL.
      expect((await t.send()).status).toBe(201);
      expect(t.runs()).toBe(1);
    });

    it.each(['throw', '5xx'] as const)('keeps the failure of the handler (%s) when the key cannot be released', async (outcome) => {
      const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
      const t = setup({ [release]: { calls: 'all', when: 'before' } }, outcome);
      const response = await t.send();
      expect(response.status).toBe(outcome === 'throw' ? 500 : 503);
      if (outcome === 'throw') expect(log.mock.calls.flat()).toContainEqual(expect.objectContaining({ message: 'handler failed' }));
      else expect(response.headers.get('x-from')).toBe('handler');
      expect(t.reports).toEqual([{ error: expect.objectContaining({ message: `${release} failed` }), info: { operation: 'release' } }]);
    });
  });
});

describe('store failure options', () => {
  const setup = (options: StoreFailureOptions, kind: (typeof kinds)[number] = 'idempotency') => {
    const { store, count } = faulty(new MemoryTtlStore(), { setIf: { calls: 'all', when: 'before' }, set: { calls: 'all', when: 'before' } });
    return { ...app(kind, store, { now: 0 }, 'ok', options), count };
  };

  it('storeRetries: 0 tries once', async () => {
    const t = setup({ storeRetries: 0 });
    expect((await t.send()).status).toBe(201);
    expect(t.count('setIf')).toBe(1);
    expect(t.reports).toHaveLength(1);
  });

  it('waits storeRetryDelayMs, doubled after each try', async () => {
    const waits: unknown[] = [];
    vi.spyOn(globalThis, 'setTimeout').mockImplementation(((run: () => void, ms: number) => {
      waits.push(ms);
      queueMicrotask(run);
      return 0;
    }) as never);
    await setup({ storeRetries: 3, storeRetryDelayMs: 10 }).send();
    expect(waits).toEqual([10, 20, 40]);
  });

  it.each(kinds)('%s logs to console.error without onStoreError', async (kind) => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { store } = faulty(new MemoryTtlStore(), { setIf: { calls: 'all', when: 'before' }, set: { calls: 'all', when: 'before' } });
    const t = app(kind, store, { now: 0 }, 'ok', { onStoreError: undefined as never });
    expect((await t.send()).status).toBe(201);
    expect(log).toHaveBeenCalledOnce();
    expect(log.mock.calls[0]?.[0]).toMatch(/the store failed to complete an attempt after the handler ran/);
  });

  it.each([
    ['throws', () => { throw new Error('hook'); }],
    ['rejects', async () => { throw new Error('hook'); }],
  ])('an onStoreError that %s does not cost the client the answer', async (_case, onStoreError) => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect((await setup({ onStoreError }).send()).status).toBe(201);
    expect(log.mock.calls[0]?.[0]).toMatch(/onStoreError threw/);
  });

  it('rejects values that are not finite numbers of 0 or more', () => {
    const store = new MemoryTtlStore();
    for (const value of [-1, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => idempotency({ store, storeRetries: value })).toThrow(RangeError);
      expect(() => webhookSignature({ preset: 'github', secret: SECRET, store, storeRetryDelayMs: value })).toThrow(RangeError);
    }
  });
});

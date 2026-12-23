import { createApp, createModule } from '@tupik/core';
import { describe, expect, it } from 'vitest';
import { D1TtlStore, idempotency, KVTtlStore, MemoryTtlStore } from '../index.js';
import type { IdempotencyOptions, TtlStore } from '../index.js';
import { SqliteD1, FakeKV } from './fakes.js';

interface Clock {
  now: number;
}

/** A store written against the interface before `setIf`/`deleteIf` existed. */
function basicStore(clock: Clock): TtlStore {
  const inner = new MemoryTtlStore({ now: () => clock.now });
  return {
    get: (key) => inner.get(key),
    add: (key, value, ttlMs) => inner.add(key, value, ttlMs),
    set: (key, value, ttlMs) => inner.set(key, value, ttlMs),
    delete: (key) => inner.delete(key),
  };
}

const stores: [string, (clock: Clock) => TtlStore][] = [
  ['MemoryTtlStore', (clock) => new MemoryTtlStore({ now: () => clock.now })],
  ['D1TtlStore', (clock) => new D1TtlStore({ database: new SqliteD1(), now: () => clock.now })],
  ['KVTtlStore', (clock) => new KVTtlStore({ namespace: new FakeKV(clock), now: () => clock.now })],
  ['a store without setIf/deleteIf', basicStore],
];

interface Run {
  readonly id: number;
  finish(outcome: 'ok' | 'throw' | '5xx'): Promise<Response>;
}

/** One route whose handler runs stay open until the test finishes them. */
function setup(store: TtlStore, options: Partial<IdempotencyOptions> = {}) {
  const running: ((outcome: 'ok' | 'throw' | '5xx') => void)[] = [];
  let onStart: () => void = () => undefined;
  const app = createApp().register(
    createModule('', { access: 'public' })
      .use(idempotency({ store, principal: false, ...options }))
      .post('/pay', {
        handler: () =>
          new Promise<Response>((resolve, reject) => {
            const id = running.length + 1;
            running.push((outcome) => {
              if (outcome === 'throw') reject(new Error('handler failed'));
              else resolve(Response.json({ run: id }, { status: outcome === 'ok' ? 201 : 503 }));
            });
            onStart();
          }),
      }),
  );
  const send = (body = '{}') => app.fetch(new Request('https://t.example/pay', { method: 'POST', body, headers: { 'idempotency-key': 'k' } }));
  return {
    runs: () => running.length,
    /** Sends a request that must be answered without running the handler. */
    answered: async (body?: string): Promise<Response> => {
      const before = running.length;
      const response = await Promise.race([send(body), new Promise<undefined>((resolve) => (onStart = () => resolve(undefined)))]);
      if (response === undefined) throw new Error('the handler ran');
      expect(running.length).toBe(before);
      return response;
    },
    /** Sends a request that must reach the handler. */
    start: async (body?: string): Promise<Run> => {
      const started = new Promise<undefined>((resolve) => (onStart = () => resolve(undefined)));
      const response = send(body);
      const early = await Promise.race([started, response]);
      if (early !== undefined) throw new Error(`answered ${early.status} without running the handler`);
      const id = running.length;
      return {
        id,
        finish: (outcome) => {
          running[id - 1]?.(outcome);
          return response;
        },
      };
    },
  };
}

const TTL = 1_000;

describe.each(stores)('idempotency entry ownership on %s', (_name, make) => {
  it('happy path: 409 while the first runs, then a replay until ttlMs', async () => {
    const clock: Clock = { now: 1_000_000 };
    const app = setup(make(clock), { ttlMs: TTL });
    const first = await app.start();
    expect((await app.answered()).status).toBe(409);
    expect((await first.finish('ok')).status).toBe(201);
    clock.now += TTL - 1;
    const replay = await app.answered();
    expect(replay.headers.get('idempotent-replayed')).toBe('true');
    expect(await replay.json()).toEqual({ run: 1 });
    clock.now += 1;
    expect((await app.start()).id).toBe(2);
  });

  it.each(['throw', '5xx'] as const)('a late failure (%s) does not release the entry of a newer attempt', async (outcome) => {
    const clock: Clock = { now: 1_000_000 };
    const app = setup(make(clock), { ttlMs: TTL });
    const old = await app.start();
    clock.now += TTL + 1;
    const current = await app.start();
    expect((await old.finish(outcome)).status).toBeGreaterThanOrEqual(500);
    // The newer attempt still runs: a third request must wait for it.
    expect((await app.answered()).status).toBe(409);
    await current.finish('ok');
    expect(await (await app.answered()).json()).toEqual({ run: 2 });
    expect(app.runs()).toBe(2);
  });

  it('a late failure does not delete the response a newer attempt stored', async () => {
    const clock: Clock = { now: 1_000_000 };
    const app = setup(make(clock), { ttlMs: TTL });
    const old = await app.start();
    clock.now += TTL + 1;
    await (await app.start()).finish('ok');
    await old.finish('throw');
    expect(await (await app.answered()).json()).toEqual({ run: 2 });
  });

  it('a late success does not replace the entry of a newer attempt, even one for another request body', async () => {
    const clock: Clock = { now: 1_000_000 };
    const app = setup(make(clock), { ttlMs: TTL });
    const old = await app.start('{"item":1}');
    clock.now += TTL + 1;
    const current = await app.start('{"item":2}');
    expect((await old.finish('ok')).status).toBe(201);
    expect((await app.answered('{"item":2}')).status).toBe(409);
    expect((await app.answered('{"item":1}')).status).toBe(422);
    await current.finish('ok');
    expect(await (await app.answered('{"item":2}')).json()).toEqual({ run: 2 });
  });

  it('a late success with nobody else holding the key is still stored', async () => {
    const clock: Clock = { now: 1_000_000 };
    const app = setup(make(clock), { ttlMs: TTL });
    const old = await app.start();
    clock.now += TTL + 1;
    await old.finish('ok');
    expect(await (await app.answered()).json()).toEqual({ run: 1 });
  });

  it('a crashed attempt answers 409 for ttlMs by default', async () => {
    const clock: Clock = { now: 1_000_000 };
    const app = setup(make(clock), { ttlMs: TTL });
    await app.start(); // never finishes: the process died
    clock.now += TTL - 1;
    expect((await app.answered()).status).toBe(409);
    clock.now += 1;
    await (await app.start()).finish('ok');
    expect(await (await app.answered()).json()).toEqual({ run: 2 });
  });

  it('pendingTtlMs bounds that 409 and leaves the replay window alone', async () => {
    const clock: Clock = { now: 1_000_000 };
    const app = setup(make(clock), { ttlMs: 100 * TTL, pendingTtlMs: TTL });
    await app.start(); // crashed
    clock.now += TTL - 1;
    expect((await app.answered()).status).toBe(409);
    clock.now += 1;
    await (await app.start()).finish('ok');
    clock.now += 50 * TTL;
    expect(await (await app.answered()).json()).toEqual({ run: 2 });
  });
});

/** `start`: a request arrives. `wait`: a pending entry expires. `ok:n` / `throw:n`: run n finishes. A crash is a run that never does. */
type Step = 'start' | 'wait' | `ok:${number}` | `throw:${number}`;

/** Every sequence of `length` steps that starts with a request and finishes only runs that are open. */
function sequences(length: number): Step[][] {
  const done: Step[][] = [];
  const extend = (steps: Step[], model: Model): void => {
    if (steps.length === length) {
      done.push(steps);
      return;
    }
    const open = [...model.open].flatMap((id): Step[] => [`ok:${id}`, `throw:${id}`]);
    for (const step of ['start', 'wait', ...open] as Step[]) extend([...steps, step], apply(model, step).model);
  };
  extend(['start'], apply({ now: 0, runs: 0, open: new Set(), entry: undefined }, 'start').model);
  return done;
}

interface Model {
  readonly now: number;
  readonly runs: number;
  readonly open: ReadonlySet<number>;
  readonly entry: { readonly run: number; readonly done: boolean; readonly expiresAt: number } | undefined;
}

const PENDING_TTL = 1_000;
const REPLAY_TTL = 2_500;

/** What the documented protocol does with one step: the next state and, for `start`, the answer. */
function apply(model: Model, step: Step): { model: Model; answer?: string } {
  const live = model.entry !== undefined && model.entry.expiresAt > model.now ? model.entry : undefined;
  if (step === 'wait') return { model: { ...model, now: model.now + PENDING_TTL } };
  if (step === 'start') {
    if (live !== undefined) return { model, answer: live.done ? `replay ${live.run}` : '409' };
    const run = model.runs + 1;
    const entry = { run, done: false, expiresAt: model.now + PENDING_TTL };
    return { model: { ...model, runs: run, open: new Set([...model.open, run]), entry }, answer: `run ${run}` };
  }
  const [outcome, id] = step.split(':');
  const run = Number(id);
  const open = new Set([...model.open].filter((each) => each !== run));
  if (live !== undefined && (live.run !== run || live.done)) return { model: { ...model, open } };
  const entry = outcome === 'ok' ? { run, done: true, expiresAt: model.now + REPLAY_TTL } : undefined;
  return { model: { ...model, open, entry } };
}

describe.each(stores)('every sequence of 6 steps follows the documented protocol on %s', (_name, make) => {
  it('answers as documented', { timeout: 60_000 }, async () => {
    const all = sequences(6);
    expect(all.length).toBeGreaterThan(300);
    for (const steps of all) {
      const clock: Clock = { now: 0 };
      const app = setup(make(clock), { ttlMs: REPLAY_TTL, pendingTtlMs: PENDING_TTL });
      const runs = new Map<number, Run>();
      let model: Model = { now: 0, runs: 0, open: new Set(), entry: undefined };
      for (const step of steps) {
        const expected = apply(model, step);
        model = expected.model;
        clock.now = model.now;
        if (step === 'wait') continue;
        if (step !== 'start') {
          const [outcome, id] = step.split(':');
          await runs.get(Number(id))?.finish(outcome === 'ok' ? 'ok' : '5xx');
        } else if (expected.answer?.startsWith('run ') === true) {
          const run = await app.start();
          runs.set(run.id, run);
          expect(`run ${run.id}`, steps.join(' ')).toBe(expected.answer);
        } else {
          const response = await app.answered();
          const answer = response.status === 409 ? '409' : `replay ${((await response.json()) as { run: number }).run}`;
          expect(answer, steps.join(' ')).toBe(expected.answer);
        }
      }
    }
  });
});

describe('idempotency pendingTtlMs', () => {
  it('rejects a non-positive or non-finite value', () => {
    for (const pendingTtlMs of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => idempotency({ store: new MemoryTtlStore(), pendingTtlMs })).toThrow(RangeError);
    }
  });
});

describe('setIf and deleteIf', () => {
  const own = { state: 'pending', attempt: 'a' };
  const atomic = stores.filter(([name]) => name === 'MemoryTtlStore' || name === 'D1TtlStore');
  it.each(atomic)('%s writes only over a live, equal value', async (_name, make) => {
    const clock: Clock = { now: 1_000_000 };
    const store = make(clock);
    expect(await store.setIf?.('k', own, 'done', TTL)).toBe(false);
    expect(await store.deleteIf?.('k', own)).toBe(false);
    await store.add('k', own, TTL);
    expect(await store.setIf?.('k', { ...own, attempt: 'b' }, 'done', TTL)).toBe(false);
    expect(await store.deleteIf?.('k', { ...own, attempt: 'b' })).toBe(false);
    expect(await store.setIf?.('k', own, 'done', 2 * TTL)).toBe(true);
    clock.now += TTL + 1;
    expect(await store.get('k')).toBe('done');
    expect(await store.deleteIf?.('k', 'done')).toBe(true);
    await store.add('k', own, TTL);
    clock.now += TTL;
    expect(await store.setIf?.('k', own, 'done', TTL)).toBe(false);
    expect(await store.deleteIf?.('k', own)).toBe(false);
  });
});

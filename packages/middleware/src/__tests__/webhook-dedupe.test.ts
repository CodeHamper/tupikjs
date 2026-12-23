import { createApp, createModule } from '@tupik/core';
import type { TupikApp } from '@tupik/core';
import { describe, expect, it } from 'vitest';
import { D1TtlStore, KVTtlStore, MemoryTtlStore, webhookSignature } from '../index.js';
import type { TtlStore } from '../index.js';
import { SqliteD1, FakeKV } from './fakes.js';

const SECRET = 'whsec-test';
const DAY = 86_400_000;

async function sign(body: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(body));
  return [...new Uint8Array(mac)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

function deferred(): { promise: Promise<void>; resolve: () => void } {
  let resolve: () => void = () => undefined;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

interface Clock {
  now: number;
}

type Factory = (clock: Clock) => TtlStore;

const stores: [string, Factory][] = [
  ['MemoryTtlStore', (clock) => new MemoryTtlStore({ now: () => clock.now })],
  ['D1TtlStore', (clock) => new D1TtlStore({ database: new SqliteD1(), now: () => clock.now })],
  ['KVTtlStore', (clock) => new KVTtlStore({ namespace: new FakeKV(clock), now: () => clock.now })],
];

/** What the handler does on its n-th call (1-based). */
type Plan = (call: number) => Promise<Response | object> | Response | object;

function setup(store: TtlStore, plan: Plan, pendingTtlMs?: number) {
  let calls = 0;
  const app: TupikApp<Record<string, unknown>> = createApp();
  const module = createModule('', { access: 'public' })
    .use(
      webhookSignature({
        preset: 'github',
        secret: SECRET,
        store,
        ...(pendingTtlMs === undefined ? {} : { pendingTtlMs }),
      }),
    )
    .post('/hook', {
      handler: async () => {
        calls += 1;
        return plan(calls);
      },
    });
  app.register(module);
  const deliver = async (id: string, body = '{}') =>
    app.fetch(
      new Request('https://hooks.example/hook', {
        method: 'POST',
        body,
        headers: { 'x-hub-signature-256': 'sha256=' + (await sign(body)), 'x-github-delivery': id },
      }),
    );
  return { app, deliver, calls: () => calls };
}

describe.each(stores)('webhook delivery dedupe on %s', (_name, make) => {
  it('answers 503 with Retry-After while the first delivery runs, then 200 duplicate once it succeeded', async () => {
    const clock: Clock = { now: 1_000_000 };
    const started = deferred();
    const finish = deferred();
    const { deliver, calls } = setup(make(clock), async () => {
      started.resolve();
      await finish.promise;
      return { ok: true };
    });
    const first = deliver('d-1');
    await started.promise;

    const during = await deliver('d-1');
    expect(during.status).toBe(503);
    expect(during.headers.get('retry-after')).toBe('5');
    expect((await during.json()) as { code: string }).toMatchObject({ code: 'WEBHOOK_DELIVERY_IN_PROGRESS' });

    finish.resolve();
    expect((await first).status).toBe(200);
    const after = await deliver('d-1');
    expect(after.status).toBe(200);
    expect(await after.json()).toEqual({ duplicate: true });
    expect(calls()).toBe(1);
  });

  it('releases the key when the first attempt throws, so the provider retry runs the handler', async () => {
    const clock: Clock = { now: 1_000_000 };
    const { deliver, calls } = setup(make(clock), (call) => {
      if (call === 1) throw new Error('database down');
      return { ok: true };
    });
    expect((await deliver('d-2')).status).toBe(500);
    expect((await deliver('d-2')).status).toBe(200);
    expect(calls()).toBe(2);
  });

  it('releases the key on a 4xx or 5xx answer of the first attempt', async () => {
    const clock: Clock = { now: 1_000_000 };
    const { deliver, calls } = setup(make(clock), (call) =>
      call === 1 ? new Response('unprocessable', { status: 422 }) : { ok: true },
    );
    expect((await deliver('d-3')).status).toBe(422);
    expect((await deliver('d-3')).status).toBe(200);
    expect(calls()).toBe(2);
  });

  it('a crashed first attempt stops blocking once its pending entry expires (pendingTtlMs)', async () => {
    const clock: Clock = { now: 1_000_000 };
    const { deliver, calls } = setup(
      make(clock),
      (call) => {
        if (call === 1) return new Promise<object>(() => undefined); // never settles: the process died mid-handler
        return { ok: true };
      },
      1_000,
    );
    void deliver('d-4');
    while (calls() < 1) await new Promise((done) => setTimeout(done, 0));
    expect((await deliver('d-4')).status).toBe(503);
    clock.now += 1_001;
    expect((await deliver('d-4')).status).toBe(200);
    expect(calls()).toBe(2);
  });

  it.each([
    ['the retry still runs', false],
    ['the retry already succeeded', true],
  ])('a late failure of an expired attempt does not release the id while %s', async (_case, retryDone) => {
    const clock: Clock = { now: 1_000_000 };
    const first = deferred();
    const second = deferred();
    const { deliver, calls } = setup(
      make(clock),
      async (call) => {
        await (call === 1 ? first : second).promise;
        if (call === 1) throw new Error('timed out');
        return { ok: true };
      },
      1_000,
    );
    const waitForCall = async (count: number): Promise<void> => {
      while (calls() < count) await new Promise((done) => setTimeout(done, 0));
    };
    const old = deliver('d-late');
    await waitForCall(1);
    clock.now += 1_001;
    const retry = deliver('d-late');
    await waitForCall(2);
    if (retryDone) {
      second.resolve();
      await retry;
    }
    first.resolve();
    expect((await old).status).toBe(500);
    expect((await deliver('d-late')).status).toBe(retryDone ? 200 : 503);
    expect(calls()).toBe(2);
    second.resolve();
    await retry;
  });

  it('reads entries written by the previous version (any stored value) as done', async () => {
    const clock: Clock = { now: 1_000_000 };
    const store = make(clock);
    await store.add('webhook:d-old', 1, DAY);
    await store.add('webhook:d-object', { anything: true }, DAY);
    const { deliver, calls } = setup(store, () => ({ ok: true }));
    expect(await (await deliver('d-old')).json()).toEqual({ duplicate: true });
    expect(await (await deliver('d-object')).json()).toEqual({ duplicate: true });
    expect(calls()).toBe(0);
  });
});

describe('webhookSignature pendingTtlMs', () => {
  it('rejects a non-positive or non-finite value', () => {
    const store = new MemoryTtlStore();
    expect(() => webhookSignature({ preset: 'github', secret: SECRET, store, pendingTtlMs: 0 })).toThrow(RangeError);
    expect(() => webhookSignature({ preset: 'github', secret: SECRET, store, pendingTtlMs: Number.NaN })).toThrow(RangeError);
  });
});

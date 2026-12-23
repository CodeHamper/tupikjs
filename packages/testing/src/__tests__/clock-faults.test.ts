import { createApp, createModule } from '@tupik/core';
import { idempotency, MemoryStore, MemoryTtlStore, rateLimit } from '@tupik/middleware';
import type { RateLimitStore, TtlStore } from '@tupik/middleware';
import { describe, expect, it } from 'vitest';
import { createTestApp, createTestClock, injectFaults } from '../index.js';

describe('createTestClock', () => {
  it('moves only when told to', () => {
    const { now, advance, set } = createTestClock(1000);
    expect(now()).toBe(1000);
    expect(advance(500)).toBe(1500);
    set(10);
    expect(now()).toBe(10);
    expect(createTestClock().now()).toBe(createTestClock().now());
  });

  it('refuses values that would stop time without a message', () => {
    const clock = createTestClock();
    expect(() => clock.advance(-1)).toThrow(RangeError);
    expect(() => clock.advance(Number.NaN)).toThrow(RangeError);
    expect(() => clock.set(Number.POSITIVE_INFINITY)).toThrow(RangeError);
    expect(() => createTestClock(-1)).toThrow(RangeError);
  });
});

function limited(store: RateLimitStore) {
  let served = 0;
  const app = createApp().register(
    createModule('/login', { access: 'public' })
      .use(rateLimit({ windowMs: 60_000, limit: 2, store, keyGenerator: () => 'ip' }))
      .post('/', { handler: () => ({ served: (served += 1) }) }),
  );
  const t = createTestApp(app);
  return { post: async () => (await t.post('/login')).status, served: () => served };
}

describe('time and failures against the real middleware', () => {
  it('checks a rate limit window without waiting', async () => {
    const clock = createTestClock();
    const { post } = limited(new MemoryStore({ now: clock.now }));
    expect([await post(), await post(), await post()]).toEqual([200, 200, 429]);
    clock.advance(59_999);
    expect(await post()).toBe(429);
    clock.advance(1);
    expect(await post()).toBe(200);
  });

  it.each([1, 2, 3])('a rate limit store that fails on call %i never lets the request through', async (call) => {
    const faulty = injectFaults<RateLimitStore>(new MemoryStore(), { increment: call });
    const { post, served } = limited(faulty.target);
    const statuses = [await post(), await post(), await post()];
    expect(statuses[call - 1]).toBe(500);
    expect(served()).toBe(statuses.filter((status) => status === 200).length);
    expect(faulty.calls('increment')).toBe(3);
  });

  it('an idempotency store that fails never runs the handler twice for a key', async () => {
    const plans = [{ add: 1 }, { setIf: 1 }, { add: { calls: 1, when: 'after' } }, { setIf: { calls: 1, when: 'after' } }] as const;
    for (const plan of plans) {
      let runs = 0;
      const { target: store } = injectFaults<TtlStore>(new MemoryTtlStore(), plan);
      const app = createApp().register(
        createModule('/pay', { access: 'public' }).use(idempotency({ store, principal: false })).post('/', { handler: () => ({ run: (runs += 1) }) }),
      );
      const pay = () => createTestApp(app).post('/pay', {}, { headers: { 'idempotency-key': 'k' } });
      // The middleware tries the failed call again: the client gets the answer of the one run, now and on a repeat.
      for (let request = 0; request < 3; request += 1) {
        const response = await pay();
        expect(response.status, JSON.stringify(plan)).toBe(200);
        expect(await response.json()).toEqual({ run: 1 });
      }
      expect(runs, JSON.stringify(plan)).toBe(1);
    }
  });
});

describe('injectFaults', () => {
  class Counter {
    #value = 0;
    readonly label = 'counter';
    add(by: number): number {
      return (this.#value += by);
    }
    async read(): Promise<number> {
      return this.#value;
    }
    twice(): number {
      this.add(1);
      return this.add(1);
    }
  }

  it('fails the chosen calls and leaves the rest alone', async () => {
    const faulty = injectFaults(new Counter(), { add: [2, 3], read: 'all' });
    expect(faulty.target.label).toBe('counter');
    expect(faulty.target.add(1)).toBe(1);
    expect(() => faulty.target.add(1)).toThrow('injected fault: add call 2');
    expect(() => faulty.target.add(1)).toThrow('injected fault: add call 3');
    expect(faulty.target.add(1)).toBe(2);
    // Calls the object makes to itself are not counted.
    expect(faulty.target.twice()).toBe(4);
    expect(faulty.calls('add')).toBe(4);
    expect(faulty.calls('twice')).toBe(1);
    const read = faulty.target.read(); // an async method rejects, it does not throw
    await expect(read).rejects.toThrow('injected fault: read call 1');
  });

  it("when: 'after' lets the work happen and loses the answer", async () => {
    const counter = new Counter();
    const { target } = injectFaults(counter, { add: { calls: 1, when: 'after', error: new Error('timeout') }, read: { calls: 1, when: 'after' } });
    expect(() => target.add(5)).toThrow('timeout');
    await expect(target.read()).rejects.toThrow('injected fault: read call 1');
    expect(await target.read()).toBe(5);
  });

  it('refuses a plan that would never fail', () => {
    expect(() => injectFaults(new Counter(), { add: 0 })).toThrow(RangeError);
    expect(() => injectFaults<TtlStore>({ get: () => 1, add: () => true, set: () => undefined, delete: () => undefined }, { setIf: 1 })).toThrow('no method "setIf"');
  });
});

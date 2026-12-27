import { rateLimitStoreContract, sessionStoreContract, ttlStoreContract } from '@tupik/testing';
import { afterAll, beforeAll, describe, it, vi } from 'vitest';
import { RedisRateLimitStore, RedisSessionStore, RedisTtlStore } from '../index.js';
import { backends, freshPrefix } from './backends.js';
import type { Backend } from './backends.js';

/** Lets time pass on a server. */
const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
/** Lets time pass where the expiry follows `Date`, faked by then: at once, and however slow the machine is. */
const advance = (ms: number): void => void vi.setSystemTime(Date.now() + ms);
/** With real waits, half of it is how late a loaded machine may read an entry that has to be live. */
const REAL_TTL_MS = 6_000;
// The cases on a server spend their time waiting, so many wait at once: the default of 5 would add their waits up. Not all,
// because a burst of them is itself a delay.
vi.setConfig({ maxConcurrency: 20 });

describe.each(backends)('on %s', (_name, open, clock) => {
  let backend: Backend;
  beforeAll(async () => {
    backend = await open();
    if (clock === 'Date') vi.useFakeTimers({ toFake: ['Date'] });
  });
  afterAll(async () => {
    vi.useRealTimers();
    await backend.close();
  });

  // The stores take no clock: the expiry follows the one of Redis.
  const waits = clock === 'Date' ? { elapse: advance } : { elapse: sleep, ttlMs: REAL_TTL_MS };
  const suites = [
    ['ttlStoreContract', ttlStoreContract({ create: () => new RedisTtlStore({ client: backend.client, prefix: freshPrefix() }), ...waits })],
    ['sessionStoreContract', sessionStoreContract({ create: () => new RedisSessionStore({ client: backend.client, prefix: freshPrefix() }), ...waits })],
    ['rateLimitStoreContract', rateLimitStoreContract({ create: () => new RedisRateLimitStore({ client: backend.client, prefix: freshPrefix() }), ...waits })],
  ] as const;
  // Not concurrent on `Date`: a case would move the clock of the others.
  (clock === 'Date' ? describe : describe.concurrent).each(suites)('%s', (_contract, cases) => {
    it.each(cases.map((each) => [each.name, each] as const))('%s', { timeout: 60_000 }, (_case, each) => each.run());
  });
});

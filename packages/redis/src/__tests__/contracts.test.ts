import { rateLimitStoreContract, sessionStoreContract, ttlStoreContract } from '@tupik/testing';
import { afterAll, beforeAll, describe, it } from 'vitest';
import { RedisRateLimitStore, RedisSessionStore, RedisTtlStore } from '../index.js';
import { backends, freshPrefix } from './backends.js';
import type { Backend } from './backends.js';

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

describe.each(backends)('on %s', (_name, open) => {
  let backend: Backend;
  beforeAll(async () => {
    backend = await open();
  });
  afterAll(() => backend.close());

  // The expiry follows the clock of the server, so the cases wait. Concurrent: they spend their time waiting.
  const waits = { elapse: sleep, ttlMs: 1000 };
  const suites = [
    ['ttlStoreContract', ttlStoreContract({ create: () => new RedisTtlStore({ client: backend.client, prefix: freshPrefix() }), ...waits })],
    ['sessionStoreContract', sessionStoreContract({ create: () => new RedisSessionStore({ client: backend.client, prefix: freshPrefix() }), ...waits })],
    ['rateLimitStoreContract', rateLimitStoreContract({ create: () => new RedisRateLimitStore({ client: backend.client, prefix: freshPrefix() }), ...waits })],
  ] as const;
  describe.concurrent.each(suites)('%s', (_contract, cases) => {
    it.each(cases.map((each) => [each.name, each] as const))('%s', { timeout: 30_000 }, (_case, each) => each.run());
  });
});

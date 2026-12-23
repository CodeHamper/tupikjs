import { rateLimitStoreContract, sessionStoreContract, ttlStoreContract } from '@tupik/testing';
import type { AdapterContractCase } from '@tupik/testing';
import { afterAll, beforeAll, describe, it } from 'vitest';
import { PgRateLimitStore, PgSessionStore, PgTtlStore } from '../index.js';
import { backends, freshTable, migrate } from './backends.js';
import type { Backend } from './backends.js';

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

describe.each(backends)('on %s', (_name, open) => {
  let backend: Backend;
  beforeAll(async () => {
    backend = await open();
  }, 60_000);
  afterAll(() => backend.close());

  /** The three contracts, with the clock of the cases or with the clock of the database and real waits. */
  const suites = (clock: 'injected' | 'database'): [string, AdapterContractCase[]][] => {
    const waits = clock === 'database' ? { elapse: sleep, ttlMs: 1000 } : {};
    const create = <T>(Store: { new (options: { client: Backend['client']; table: string; now?: () => number }): T; schema(table: string): string }) => async (now: () => number): Promise<T> => {
      const table = freshTable();
      await migrate(backend.client, Store.schema(table));
      return new Store({ client: backend.client, table, ...(clock === 'injected' ? { now } : {}) });
    };
    return [
      ['ttlStoreContract', ttlStoreContract({ create: create(PgTtlStore), ...waits })],
      ['sessionStoreContract', sessionStoreContract({ create: create(PgSessionStore), ...waits })],
      ['rateLimitStoreContract', rateLimitStoreContract({ create: create(PgRateLimitStore), ...waits })],
    ];
  };

  // Concurrent: the cases on the clock of the database spend their time waiting.
  describe.each(['injected', 'database'] as const)('with the %s clock', (clock) => {
    describe.concurrent.each(suites(clock))('%s', (_contract, cases) => {
      it.each(cases.map((each) => [each.name, each] as const))('%s', { timeout: 30_000 }, (_case, each) => each.run());
    });
  });
});

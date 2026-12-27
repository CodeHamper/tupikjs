import { rateLimitStoreContract, sessionStoreContract, ttlStoreContract } from '@tupik/testing';
import type { AdapterContractCase } from '@tupik/testing';
import { afterAll, beforeAll, describe, it, vi } from 'vitest';
import { PgRateLimitStore, PgSessionStore, PgTtlStore } from '../index.js';
import { backends, freshTable, migrate } from './backends.js';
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

describe.each(backends)('on %s', (_name, open, databaseClock) => {
  let backend: Backend;
  beforeAll(async () => {
    backend = await open();
  }, 60_000);
  afterAll(() => backend.close());

  /** The three contracts, with the clock of the cases or with the clock of the database. */
  const suites = (clock: 'injected' | 'database'): [string, AdapterContractCase[]][] => {
    const waits = clock === 'injected' ? {} : databaseClock === 'Date' ? { elapse: advance } : { elapse: sleep, ttlMs: REAL_TTL_MS };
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

  describe.each(['injected', 'database'] as const)('with the %s clock', (clock) => {
    const moved = clock === 'database' && databaseClock === 'Date';
    beforeAll(() => void (moved && vi.useFakeTimers({ toFake: ['Date'] })));
    afterAll(() => void vi.useRealTimers());
    // Not concurrent on `Date`: a case would move the clock of the others.
    (moved ? describe : describe.concurrent).each(suites(clock))('%s', (_contract, cases) => {
      it.each(cases.map((each) => [each.name, each] as const))('%s', { timeout: 60_000 }, (_case, each) => each.run());
    });
  });
});

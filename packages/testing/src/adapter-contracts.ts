/**
 * Contract suites for adapter authors: each function returns the cases an implementation of an interface must
 * pass, to register with any test runner (`for (const c of storageContract({ create })) it(c.name, c.run)`).
 * The interfaces are described here structurally, so this package does not depend on the packages that define
 * them: the adapter under test brings the implementation.
 */
import { createTestClock } from './clock.js';

type Awaitable<T> = T | Promise<T>;

/** One rule of a contract: `run` rejects with an `Error` that says what the adapter did instead. */
export interface AdapterContractCase {
  readonly name: string;
  run(): Promise<void>;
}

/** Key/value storage with an optional TTL per write (the shape of `Storage` in `@tupik/infra`). */
export interface StorageAdapter {
  get(key: string): Promise<unknown>;
  set(key: string, value: unknown, options?: { ttlMs?: number }): Promise<void>;
  /** `true` when a live entry was removed. */
  delete(key: string): Promise<boolean>;
  clear(): Promise<void>;
  keys?(prefix?: string): Promise<string[]>;
}

/** Key/value store where every write has a TTL (the shape of `TtlStore` in `@tupik/middleware`). */
export interface TtlStoreAdapter {
  get(key: string): Awaitable<unknown>;
  /** Stores only when the key is absent or expired; answers whether it stored. */
  add(key: string, value: unknown, ttlMs: number): Awaitable<boolean>;
  set(key: string, value: unknown, ttlMs: number): Awaitable<void>;
  delete(key: string): Awaitable<void>;
  /** Optional: `set`, only over a live value equal to `expected` (compared as JSON); answers whether it wrote. */
  setIf?(key: string, expected: unknown, value: unknown, ttlMs: number): Awaitable<boolean>;
  /** Optional: `delete`, under the same condition; answers whether it deleted. */
  deleteIf?(key: string, expected: unknown): Awaitable<boolean>;
}

export interface AdapterContractOptions<TAdapter> {
  /**
   * A new, empty adapter for each case. `now` is the clock the cases move: hand it to an adapter that takes a
   * clock, so expiry is checked without waiting.
   */
  create(now: () => number): Awaitable<TAdapter>;
  /**
   * For an adapter on a clock of its own (a database, a remote service): lets `ms` pass, usually a real sleep.
   * Default: moves the clock given to `create`.
   */
  elapse?(ms: number): Awaitable<void>;
  /**
   * TTL of the expiry cases in ms, an even integer >= 2 (a case waits half of it). Default 1000; lower it when
   * `elapse` really waits. A case waits `1.5 * ttlMs` at most.
   */
  ttlMs?: number;
}

export interface TtlStoreContractOptions extends AdapterContractOptions<TtlStoreAdapter> {
  /**
   * Include the case that calls `add` concurrently for one key and expects exactly one `true`. Default true; set
   * `false` for a backend without a conditional write, and do not use such a store where a single winner matters.
   */
  atomicAdd?: boolean;
}

const CONCURRENT_ADDS = 8;

interface Harness<TAdapter> {
  readonly ttlMs: number;
  /** Wraps a case body: a fresh adapter and a function that lets time pass. */
  readonly test: (name: string, body: (adapter: TAdapter, elapse: (ms: number) => Promise<void>) => Promise<void>) => AdapterContractCase;
}

function harness<TAdapter>(label: string, options: AdapterContractOptions<TAdapter>): Harness<TAdapter> {
  const ttlMs = options.ttlMs ?? 1000;
  if (!Number.isInteger(ttlMs) || ttlMs < 2 || ttlMs % 2 !== 0) {
    throw new RangeError(`${label}: ttlMs must be an even integer >= 2, received ${String(ttlMs)}`);
  }
  return {
    ttlMs,
    test: (name, body) => ({
      name,
      async run() {
        const clock = createTestClock();
        const adapter = await options.create(clock.now);
        const elapse = async (ms: number): Promise<void> => {
          if (options.elapse === undefined) clock.advance(ms);
          else await options.elapse(ms);
        };
        try {
          await body(adapter, elapse);
        } catch (error) {
          if (error instanceof ContractViolation) throw new Error(`${label}: ${name}: ${error.message}`);
          throw error;
        }
      },
    }),
  };
}

/** A broken rule; anything else an adapter throws reaches the test runner as it is. */
class ContractViolation extends Error {}

function show(value: unknown): string {
  if (value === undefined) return 'undefined';
  try {
    return JSON.stringify(value) ?? String(value);
  } catch {
    return String(value);
  }
}

/** Structural equality of JSON values (key order does not matter); `undefined` only equals itself. */
function sameJson(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const left = a as Record<string, unknown>;
  const right = b as Record<string, unknown>;
  const keys = Object.keys(left);
  if (keys.length !== Object.keys(right).length) return false;
  return keys.every((key) => Object.hasOwn(right, key) && sameJson(left[key], right[key]));
}

function expectValue(what: string, actual: unknown, expected: unknown): void {
  if (!sameJson(actual, expected)) throw new ContractViolation(`expected ${what} to be ${show(expected)}, got ${show(actual)}`);
}

/** Values an adapter that serializes must bring back unchanged. */
const VALUE = { id: 7, tags: ['a', 'b'], nested: { ok: true, none: null } } as const;
const OTHER = { id: 8, tags: [], nested: { ok: false, none: null } } as const;

/**
 * The contract of a key/value storage with optional TTL (`get`, `set`, `delete`, `clear` and, when present,
 * `keys`): what `@tupik/infra`'s `Storage` promises and its in-memory implementation does. Returns the cases to
 * register with a test runner; each one creates its own adapter through `options.create`.
 */
export function storageContract(options: AdapterContractOptions<StorageAdapter>): AdapterContractCase[] {
  const { test, ttlMs } = harness('storageContract', options);
  const half = ttlMs / 2;
  return [
    test('a missing key reads as undefined', async (storage) => {
      expectValue('get of a key never written', await storage.get('missing'), undefined);
    }),
    test('set then get returns the value, and set again replaces it', async (storage) => {
      await storage.set('k', VALUE);
      expectValue('get after set', await storage.get('k'), VALUE);
      await storage.set('k', OTHER);
      expectValue('get after a second set', await storage.get('k'), OTHER);
    }),
    test('keys do not affect each other', async (storage) => {
      await storage.set('a', 1);
      await storage.set('b', 2);
      await storage.set('a:b', 3);
      expectValue("get('a')", await storage.get('a'), 1);
      expectValue("get('b')", await storage.get('b'), 2);
      await storage.delete('a');
      expectValue("get('b') after delete('a')", await storage.get('b'), 2);
      expectValue("get('a:b') after delete('a')", await storage.get('a:b'), 3);
    }),
    test('delete reports whether a live entry was removed', async (storage) => {
      expectValue('delete of a key never written', await storage.delete('k'), false);
      await storage.set('k', VALUE);
      expectValue('delete of a live key', await storage.delete('k'), true);
      expectValue('get after delete', await storage.get('k'), undefined);
      expectValue('a second delete', await storage.delete('k'), false);
    }),
    test('an entry without ttlMs does not expire', async (storage, elapse) => {
      await storage.set('k', VALUE);
      await elapse(ttlMs + half);
      expectValue('get after the time passed', await storage.get('k'), VALUE);
    }),
    test('an entry with ttlMs is live before the time has passed', async (storage, elapse) => {
      await storage.set('k', VALUE, { ttlMs });
      await elapse(half);
      expectValue('get at half the TTL', await storage.get('k'), VALUE);
    }),
    test('an entry with ttlMs reads as undefined once the time has passed', async (storage, elapse) => {
      await storage.set('k', VALUE, { ttlMs });
      await elapse(ttlMs + half);
      expectValue('get after the TTL', await storage.get('k'), undefined);
      expectValue('delete of an expired key', await storage.delete('k'), false);
    }),
    test('set replaces the expiry along with the value', async (storage, elapse) => {
      await storage.set('renewed', VALUE, { ttlMs });
      await storage.set('kept', VALUE, { ttlMs });
      await elapse(half);
      await storage.set('renewed', OTHER, { ttlMs });
      await storage.set('kept', OTHER);
      await elapse(half + half / 2);
      // 1.25 TTL after the first write, 0.75 TTL after the second.
      expectValue('get of a key written again with ttlMs', await storage.get('renewed'), OTHER);
      await elapse(ttlMs);
      expectValue('get of a key written again without ttlMs', await storage.get('kept'), OTHER);
      expectValue('get once the new TTL passed', await storage.get('renewed'), undefined);
    }),
    test('clear removes every entry', async (storage) => {
      await storage.set('a', 1);
      await storage.set('b', 2, { ttlMs });
      await storage.clear();
      expectValue("get('a') after clear", await storage.get('a'), undefined);
      expectValue("get('b') after clear", await storage.get('b'), undefined);
      await storage.set('a', 3);
      expectValue('get of a key written after clear', await storage.get('a'), 3);
    }),
    test('keys(), when the storage has it, lists live keys and filters by prefix', async (storage, elapse) => {
      if (storage.keys === undefined) return;
      expectValue('keys() of an empty storage', await storage.keys(), []);
      await storage.set('user:1', 1);
      await storage.set('user:2', 2, { ttlMs });
      await storage.set('order:1', 3);
      expectValue('keys()', [...(await storage.keys())].sort(), ['order:1', 'user:1', 'user:2']);
      expectValue("keys('user:')", [...(await storage.keys('user:'))].sort(), ['user:1', 'user:2']);
      expectValue("keys('none')", await storage.keys('none'), []);
      await elapse(ttlMs + half);
      expectValue('keys() after one entry expired', [...(await storage.keys())].sort(), ['order:1', 'user:1']);
      await storage.delete('user:1');
      expectValue('keys() after a delete', await storage.keys(), ['order:1']);
    }),
  ];
}

/**
 * The contract of a store whose writes always carry a TTL (`get`, `add`, `set`, `delete`), as `idempotency` and
 * `webhookSignature` of `@tupik/middleware` use it: `add` is the conditional write that picks one winner. Returns
 * the cases to register with a test runner; each one creates its own adapter through `options.create`.
 */
export function ttlStoreContract(options: TtlStoreContractOptions): AdapterContractCase[] {
  const { test, ttlMs } = harness('ttlStoreContract', options);
  const half = ttlMs / 2;
  const cases = [
    test('a missing key reads as undefined', async (store) => {
      expectValue('get of a key never written', await store.get('missing'), undefined);
    }),
    test('set then get returns the value', async (store) => {
      await store.set('k', VALUE, ttlMs);
      expectValue('get after set', await store.get('k'), VALUE);
    }),
    test('keys do not affect each other', async (store) => {
      await store.set('a', 1, ttlMs);
      await store.set('b', 2, ttlMs);
      expectValue("add('a:b') next to 'a' and 'b'", await store.add('a:b', 3, ttlMs), true);
      await store.delete('a');
      expectValue("get('b') after delete('a')", await store.get('b'), 2);
      expectValue("get('a:b') after delete('a')", await store.get('a:b'), 3);
    }),
    test('add on an absent key stores the value and answers true', async (store) => {
      expectValue('add of a new key', await store.add('k', VALUE, ttlMs), true);
      expectValue('get after add', await store.get('k'), VALUE);
    }),
    test('add on a live key answers false and keeps the stored value', async (store, elapse) => {
      await store.add('k', VALUE, ttlMs);
      expectValue('a second add', await store.add('k', OTHER, ttlMs), false);
      expectValue('get after the refused add', await store.get('k'), VALUE);
      await store.set('s', VALUE, ttlMs);
      expectValue('add over a key written by set', await store.add('s', OTHER, ttlMs), false);
      // A refused add must not extend the life of the stored value either.
      await elapse(half);
      await store.add('k', OTHER, ttlMs);
      await elapse(half + half / 2);
      expectValue('get after the first TTL, with a refused add in between', await store.get('k'), undefined);
    }),
    test('a value is live before its TTL has passed', async (store, elapse) => {
      await store.set('k', VALUE, ttlMs);
      await elapse(half);
      expectValue('get at half the TTL', await store.get('k'), VALUE);
    }),
    test('a value reads as undefined once its TTL has passed', async (store, elapse) => {
      await store.set('k', VALUE, ttlMs);
      await store.add('added', VALUE, ttlMs);
      await elapse(ttlMs + half);
      expectValue('get of a key written by set, after the TTL', await store.get('k'), undefined);
      expectValue('get of a key written by add, after the TTL', await store.get('added'), undefined);
    }),
    test('add on an expired key stores the new value and answers true', async (store, elapse) => {
      await store.add('k', VALUE, ttlMs);
      await elapse(ttlMs + half);
      expectValue('add after the TTL', await store.add('k', OTHER, ttlMs), true);
      expectValue('get after that add', await store.get('k'), OTHER);
    }),
    test('set replaces the value and starts a new TTL', async (store, elapse) => {
      await store.set('k', VALUE, ttlMs);
      await elapse(half);
      await store.set('k', OTHER, ttlMs);
      expectValue('get after a second set', await store.get('k'), OTHER);
      await elapse(half + half / 2);
      // 1.25 TTL after the first write, 0.75 TTL after the second.
      expectValue('get within the new TTL', await store.get('k'), OTHER);
      await elapse(ttlMs);
      expectValue('get once the new TTL passed', await store.get('k'), undefined);
    }),
    test('delete removes the value, and a missing key is not an error', async (store) => {
      await store.delete('missing');
      await store.set('k', VALUE, ttlMs);
      await store.delete('k');
      expectValue('get after delete', await store.get('k'), undefined);
      expectValue('add after delete', await store.add('k', OTHER, ttlMs), true);
    }),
    test('setIf, when the store has it, writes only over a live value equal to the expected one', async (store, elapse) => {
      if (store.setIf === undefined) return;
      expectValue('setIf on an absent key', await store.setIf('k', VALUE, OTHER, ttlMs), false);
      expectValue('get after a refused setIf on an absent key', await store.get('k'), undefined);
      await store.add('k', VALUE, ttlMs);
      expectValue('setIf with another expected value', await store.setIf('k', OTHER, 1, ttlMs), false);
      expectValue('get after a refused setIf', await store.get('k'), VALUE);
      await elapse(half);
      expectValue('setIf with the stored value', await store.setIf('k', VALUE, OTHER, ttlMs), true);
      await elapse(half + half / 2);
      // 1.25 TTL after add, 0.75 TTL after setIf.
      expectValue('get within the TTL of setIf', await store.get('k'), OTHER);
      await elapse(ttlMs);
      expectValue('setIf on an expired key', await store.setIf('k', OTHER, VALUE, ttlMs), false);
      expectValue('get after a setIf on an expired key', await store.get('k'), undefined);
    }),
    test('deleteIf, when the store has it, deletes only a live value equal to the expected one', async (store) => {
      if (store.deleteIf === undefined) return;
      expectValue('deleteIf on an absent key', await store.deleteIf('k', VALUE), false);
      await store.add('k', VALUE, ttlMs);
      expectValue('deleteIf with another expected value', await store.deleteIf('k', OTHER), false);
      expectValue('get after a refused deleteIf', await store.get('k'), VALUE);
      expectValue('deleteIf with the stored value', await store.deleteIf('k', VALUE), true);
      expectValue('get after deleteIf', await store.get('k'), undefined);
    }),
  ];
  if (options.atomicAdd !== false) {
    cases.push(
      test('add is atomic: of several concurrent calls for one key, exactly one answers true', async (store) => {
        const answers = await Promise.all(Array.from({ length: CONCURRENT_ADDS }, async (_, index) => store.add('k', index, ttlMs)));
        const winners = answers.flatMap((won, index) => (won ? [index] : []));
        expectValue('how many concurrent add calls answered true', winners.length, 1);
        expectValue('get after the concurrent adds (the value of the call that won)', await store.get('k'), winners[0]);
      }),
    );
  }
  return cases;
}

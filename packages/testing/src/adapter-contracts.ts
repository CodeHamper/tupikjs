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

/** What a session store keeps under a key (the shape of `SessionRecord` in `@tupik/middleware`). */
export interface SessionRecordShape {
  data: unknown;
  userId?: string;
  createdAt: number;
  /** Epoch ms; the record is gone from here on. */
  expiresAt: number;
  absoluteExpiresAt: number;
  /** Shared by the records that one sign-in had under different keys. */
  lineage?: string;
}

/** Session records with a user index (the shape of `SessionStore` in `@tupik/middleware`). */
export interface SessionStoreAdapter {
  get(key: string): Awaitable<SessionRecordShape | undefined>;
  set(key: string, record: SessionRecordShape): Awaitable<void>;
  delete(key: string): Awaitable<void>;
  /** Optional: deletes `key` and, when that session was rotated, the record it moved to (same `userId` and `lineage`). */
  destroy?(key: string, record: SessionRecordShape): Awaitable<void>;
  /** Deletes every session of the user; answers how many. */
  deleteByUser(userId: string): Awaitable<number>;
  /** Optional: replaces a live record and never creates one; answers whether it wrote. */
  touch?(key: string, record: SessionRecordShape): Awaitable<boolean>;
  /** Optional: moves the expiry of a live record and nothing else; answers whether there was one. */
  extend?(key: string, expiresAt: number): Awaitable<boolean>;
  /** Optional: moves a live record to another key in one step and answers it; `undefined` when there was none. */
  rotate?(key: string, newKey: string): Awaitable<SessionRecordShape | undefined>;
}

/** Fixed-window counters (the shape of `RateLimitStore` in `@tupik/middleware`). */
export interface RateLimitStoreAdapter {
  get(key: string): Awaitable<{ count: number; resetAt: number } | undefined>;
  /** Counts one hit and answers the window with it; opens a window when none is active. */
  increment(key: string, windowMs: number): Awaitable<{ count: number; resetAt: number }>;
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
   * TTL of the expiry cases in ms, an even integer >= 2 (a case waits half of it). Default 1000. When `elapse` really
   * waits, half of it is the slack for a slow machine: a longer delay before an entry is read finds it expired, so use
   * a few seconds and run the cases concurrently. One wait is `1.5 * ttlMs` at most, the waits of a case `2.75 * ttlMs`.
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

export interface SessionStoreContractOptions extends AdapterContractOptions<SessionStoreAdapter> {
  /**
   * Include the cases that run `touch`, `extend` and `rotate` next to other writes of the same key. Default true; set `false`
   * for a backend without a conditional write: there, a logout or an update can be undone by a request that overlaps.
   */
  atomic?: boolean;
}

export interface RateLimitStoreContractOptions extends AdapterContractOptions<RateLimitStoreAdapter> {
  /** Include the cases that count hits concurrently. Default true; `false` accepts a store that loses some of them. */
  atomic?: boolean;
}

/**
 * Times `ttlMs`: the TTL of the entries whose expiry a case does not look at, so that a slow run cannot expire them.
 * Where a case does look, an entry that must be live is read at least `ttlMs / 2` before its expiry.
 */
const LONG_TTLS = 50;
const CONCURRENT_CALLS = 8;
/** How many times a case repeats a race between two different writes. */
const RACE_ROUNDS = 8;

interface Harness<TAdapter> {
  readonly ttlMs: number;
  /** Wraps a case body: a fresh adapter, a function that lets time pass and the clock the adapter follows. */
  readonly test: (name: string, body: (adapter: TAdapter, elapse: (ms: number) => Promise<void>, now: () => number) => Promise<void>) => AdapterContractCase;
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
          await body(adapter, elapse, options.elapse === undefined ? clock.now : Date.now);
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
/** Text that a careless encoding, quoting or column type changes or refuses. */
const TEXT = { text: 'a\u0000b \'q\' "d" \\ % _ \n \ud800 é 🌩', 'key "k"': ['\u0000'] } as const;
/** Keys that must stay apart: case, wildcards, quotes, spaces, accents. */
const KEYS = ['Key', 'key', 'k%', 'k_', "k'", 'k"', 'k ', 'ké', 'k:1', 'k:10'] as const;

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
      await storage.set('renewed', OTHER, { ttlMs: 2 * ttlMs });
      await storage.set('kept', OTHER);
      await elapse(half + half / 2);
      // 1.25 TTL after the first write, 0.75 TTL after the second, which has twice the TTL.
      expectValue('get of a key written again with ttlMs', await storage.get('renewed'), OTHER);
      await elapse(ttlMs + half);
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

/** Exactly one of the concurrent `answers` is `true`, and the store holds the value (its index) of that call. */
async function expectOneWinner(method: string, answers: readonly unknown[], store: TtlStoreAdapter): Promise<void> {
  const winners = answers.flatMap((won, index) => (won === true ? [index] : []));
  expectValue(`how many concurrent ${method} calls answered true`, winners.length, 1);
  expectValue(`get after the concurrent ${method} calls (the value of the call that won)`, await store.get('k'), winners[0]);
}

/**
 * The contract of a store whose writes always carry a TTL (`get`, `add`, `set`, `delete`), as `idempotency` and
 * `webhookSignature` of `@tupik/middleware` use it: `add` is the conditional write that picks one winner. Returns
 * the cases to register with a test runner; each one creates its own adapter through `options.create`.
 */
export function ttlStoreContract(options: TtlStoreContractOptions): AdapterContractCase[] {
  const { test, ttlMs } = harness('ttlStoreContract', options);
  const half = ttlMs / 2;
  const LONG = LONG_TTLS * ttlMs;
  const cases = [
    test('a missing key reads as undefined', async (store) => {
      expectValue('get of a key never written', await store.get('missing'), undefined);
    }),
    test('set then get returns the value', async (store) => {
      await store.set('k', VALUE, LONG);
      expectValue('get after set', await store.get('k'), VALUE);
    }),
    test('keys do not affect each other', async (store) => {
      await store.set('a', 1, LONG);
      await store.set('b', 2, LONG);
      expectValue("add('a:b') next to 'a' and 'b'", await store.add('a:b', 3, LONG), true);
      await store.delete('a');
      expectValue("get('b') after delete('a')", await store.get('b'), 2);
      expectValue("get('a:b') after delete('a')", await store.get('a:b'), 3);
    }),
    test('add on an absent key stores the value and answers true', async (store) => {
      expectValue('add of a new key', await store.add('k', VALUE, LONG), true);
      expectValue('get after add', await store.get('k'), VALUE);
    }),
    test('add on a live key answers false and keeps the stored value', async (store, elapse) => {
      await store.add('k', VALUE, ttlMs);
      expectValue('a second add', await store.add('k', OTHER, ttlMs), false);
      expectValue('get after the refused add', await store.get('k'), VALUE);
      await store.set('s', VALUE, LONG);
      expectValue('add over a key written by set', await store.add('s', OTHER, LONG), false);
      // A refused add must not extend the life of the stored value either, by its own TTL or by the first one.
      await elapse(half);
      expectValue('add at half the TTL', await store.add('k', OTHER, LONG), false);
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
      expectValue('add after the TTL', await store.add('k', OTHER, LONG), true);
      expectValue('get after that add', await store.get('k'), OTHER);
    }),
    test('set replaces the value and starts a new TTL', async (store, elapse) => {
      await store.set('k', VALUE, ttlMs);
      await elapse(half);
      await store.set('k', OTHER, 2 * ttlMs);
      expectValue('get after a second set', await store.get('k'), OTHER);
      await elapse(half + half / 2);
      // 1.25 TTL after the first write, 0.75 TTL after the second, which has twice the TTL.
      expectValue('get within the new TTL', await store.get('k'), OTHER);
      await elapse(ttlMs + half);
      expectValue('get once the new TTL passed', await store.get('k'), undefined);
    }),
    test('delete removes the value, and a missing key is not an error', async (store) => {
      await store.delete('missing');
      await store.set('k', VALUE, LONG);
      await store.delete('k');
      expectValue('get after delete', await store.get('k'), undefined);
      expectValue('add after delete', await store.add('k', OTHER, LONG), true);
    }),
    test('setIf, when the store has it, writes only over a live value equal to the expected one', async (store, elapse) => {
      if (store.setIf === undefined) return;
      expectValue('setIf on an absent key', await store.setIf('k', VALUE, OTHER, ttlMs), false);
      expectValue('get after a refused setIf on an absent key', await store.get('k'), undefined);
      await store.add('k', VALUE, ttlMs);
      expectValue('setIf with another expected value', await store.setIf('k', OTHER, 1, ttlMs), false);
      expectValue('get after a refused setIf', await store.get('k'), VALUE);
      await elapse(half);
      expectValue('setIf with the stored value', await store.setIf('k', VALUE, OTHER, 2 * ttlMs), true);
      await elapse(half + half / 2);
      // 1.25 TTL after add, 0.75 TTL after setIf, which has twice the TTL.
      expectValue('get within the TTL of setIf', await store.get('k'), OTHER);
      await elapse(ttlMs + half);
      expectValue('setIf on an expired key', await store.setIf('k', OTHER, VALUE, ttlMs), false);
      expectValue('get after a setIf on an expired key', await store.get('k'), undefined);
    }),
    test('deleteIf, when the store has it, deletes only a live value equal to the expected one', async (store) => {
      if (store.deleteIf === undefined) return;
      expectValue('deleteIf on an absent key', await store.deleteIf('k', VALUE), false);
      await store.add('k', VALUE, LONG);
      expectValue('deleteIf with another expected value', await store.deleteIf('k', OTHER), false);
      expectValue('get after a refused deleteIf', await store.get('k'), VALUE);
      expectValue('deleteIf with the stored value', await store.deleteIf('k', VALUE), true);
      expectValue('get after deleteIf', await store.get('k'), undefined);
    }),
    test('text comes back unchanged, NUL and quotes included', async (store) => {
      await store.add('k', TEXT, LONG);
      expectValue('get of the text', await store.get('k'), TEXT);
      if (store.setIf !== undefined) expectValue('setIf over the text', await store.setIf('k', TEXT, VALUE, LONG), true);
    }),
    test('keys are compared exactly', async (store) => {
      for (const [index, key] of KEYS.entries()) expectValue(`add(${show(key)})`, await store.add(key, index, LONG), true);
      for (const [index, key] of KEYS.entries()) expectValue(`get(${show(key)})`, await store.get(key), index);
    }),
    test('setIf, when the store has it, is atomic: of several concurrent calls, exactly one answers true', async (store) => {
      if (store.setIf === undefined) return;
      await store.add('k', VALUE, LONG);
      const answers = await Promise.all(Array.from({ length: CONCURRENT_CALLS }, async (_, index) => store.setIf?.('k', VALUE, index, LONG)));
      await expectOneWinner('setIf', answers, store);
    }),
    test('setIf and deleteIf, when the store has them, never both succeed over one value', async (store) => {
      if (store.setIf === undefined || store.deleteIf === undefined) return;
      for (let round = 0; round < RACE_ROUNDS; round += 1) {
        await store.set('k', VALUE, LONG);
        const [wrote, deleted] = await Promise.all([store.setIf('k', VALUE, OTHER, LONG), store.deleteIf('k', VALUE)]);
        expectValue('whether exactly one of setIf and deleteIf answered true', wrote !== deleted, true);
        expectValue('get after the race', await store.get('k'), wrote ? OTHER : undefined);
      }
    }),
  ];
  if (options.atomicAdd !== false) {
    cases.push(
      test('add is atomic: of several concurrent calls for one key, exactly one answers true', async (store) => {
        const answers = await Promise.all(Array.from({ length: CONCURRENT_CALLS }, async (_, index) => store.add('k', index, LONG)));
        await expectOneWinner('add', answers, store);
      }),
      test('add is atomic on an expired key: exactly one concurrent call takes it over', async (store, elapse) => {
        await store.add('k', VALUE, ttlMs);
        await elapse(ttlMs + half);
        const answers = await Promise.all(Array.from({ length: CONCURRENT_CALLS }, async (_, index) => store.add('k', index, LONG)));
        await expectOneWinner('add', answers, store);
      }),
    );
  }
  return cases;
}

/**
 * The contract of a session store (`get`, `set`, `delete`, `deleteByUser` and, when present, `destroy`, `touch`,
 * `extend` and `rotate`), as `session` of `@tupik/middleware` uses it: a revoked session never comes back, and neither a renewal nor
 * a rotation undoes an update.
 * Returns the cases to register with a test runner; each one creates its own adapter through `options.create`. The
 * lifetime of the records in the expiry cases is `ttlMs`.
 */
export function sessionStoreContract(options: SessionStoreContractOptions): AdapterContractCase[] {
  const { test, ttlMs } = harness('sessionStoreContract', options);
  const half = ttlMs / 2;
  const record = (at: number, data: unknown, userId?: string, lifetime = ttlMs): SessionRecordShape => ({
    data,
    ...(userId === undefined ? {} : { userId }),
    createdAt: at,
    expiresAt: at + lifetime,
    absoluteExpiresAt: at + 100 * ttlMs,
  });
  /** Long enough for the cases that do not look at the expiry. */
  const LONG = LONG_TTLS * ttlMs;
  const cases = [
    test('a missing key reads as undefined, and deleting it is not an error', async (store) => {
      expectValue('get of a key never written', await store.get('missing'), undefined);
      await store.delete('missing');
      expectValue('deleteByUser of a user without sessions', await store.deleteByUser('nobody'), 0);
    }),
    test('set then get returns the whole record, and set again replaces it', async (store, _elapse, now) => {
      const first = record(now(), VALUE, 'u', LONG);
      await store.set('k', first);
      expectValue('get after set', await store.get('k'), first);
      const second = record(now(), TEXT, 'u', LONG);
      await store.set('k', second);
      expectValue('get after a second set (text with NUL and quotes)', await store.get('k'), second);
      const anonymous = record(now(), null, undefined, LONG);
      await store.set('anonymous', anonymous);
      expectValue('get of a record without userId', await store.get('anonymous'), anonymous);
    }),
    test('a record is live before expiresAt and reads as undefined after it', async (store, elapse, now) => {
      await store.set('k', record(now(), VALUE));
      await elapse(half);
      expectValue('data at half the lifetime', (await store.get('k'))?.data, VALUE);
      await elapse(ttlMs);
      expectValue('get after expiresAt', await store.get('k'), undefined);
    }),
    test('delete removes one session', async (store, _elapse, now) => {
      await store.set('a', record(now(), 1, 'u', LONG));
      await store.set('b', record(now(), 2, 'u', LONG));
      await store.delete('a');
      expectValue("get('a') after delete('a')", await store.get('a'), undefined);
      expectValue("data of 'b' after delete('a')", (await store.get('b'))?.data, 2);
      expectValue('deleteByUser after one delete', await store.deleteByUser('u'), 1);
    }),
    test('deleteByUser removes every session of that user and of nobody else', async (store, _elapse, now) => {
      const others = ['u:1', 'U', 'u%', 'u ', undefined];
      await store.set('a', record(now(), 1, 'u', LONG));
      await store.set('b', record(now(), 2, 'u', LONG));
      for (const [index, userId] of others.entries()) await store.set(`other-${index}`, record(now(), index, userId, LONG));
      expectValue('deleteByUser', await store.deleteByUser('u'), 2);
      expectValue("get('a') after it", await store.get('a'), undefined);
      expectValue("get('b') after it", await store.get('b'), undefined);
      for (const [index, userId] of others.entries()) {
        expectValue(`data of the session of ${show(userId)}`, (await store.get(`other-${index}`))?.data, index);
      }
      expectValue('a second deleteByUser', await store.deleteByUser('u'), 0);
    }),
    test('destroy, when the store has it, ends that session under any key, and no other', async (store, _elapse, now) => {
      if (store.destroy === undefined) return;
      const signIn = (data: unknown, userId?: string, lineage?: string): SessionRecordShape => ({
        ...record(now(), data, userId, LONG),
        ...(lineage === undefined ? {} : { lineage }),
      });
      await store.destroy('missing', signIn(0, 'u', 'l1'));
      // What a rotation leaves: the record under another key. The text has a NUL and quotes.
      const loaded = signIn(TEXT, 'u', 'l1');
      await store.set('moved', loaded);
      const others = [signIn(1, 'u', 'l2'), signIn(2, 'u'), signIn(3, 'v', 'l1'), signIn('"lineage":"l1"', 'u', 'l3')];
      for (const [index, other] of others.entries()) await store.set(`other-${index}`, other);
      await store.destroy('old', loaded);
      expectValue('get of the key the session moved to', await store.get('moved'), undefined);
      for (const [index, other] of others.entries()) expectValue(`get of another session (${index})`, await store.get(`other-${index}`), other);
      // Without a lineage or a user there is only the key to go by.
      await store.destroy('other-1', signIn(2, 'u'));
      expectValue('get after destroy of a record without lineage', await store.get('other-1'), undefined);
      const anonymous = signIn(4, undefined, 'l4');
      await store.set('anonymous', anonymous);
      await store.destroy('anonymous', anonymous);
      expectValue('get after destroy of a record without userId', await store.get('anonymous'), undefined);
      expectValue('deleteByUser after them', await store.deleteByUser('u'), 2);
    }),
    test('touch, when the store has it, replaces a live record and never creates one', async (store, elapse, now) => {
      if (store.touch === undefined) return;
      expectValue('touch of an absent key', await store.touch('k', record(now(), VALUE, 'u', LONG)), false);
      expectValue('get after a refused touch', await store.get('k'), undefined);
      expectValue('deleteByUser after a refused touch', await store.deleteByUser('u'), 0);
      await store.set('k', record(now(), VALUE, 'u'));
      const next = record(now(), OTHER, 'u', 2 * ttlMs);
      expectValue('touch of a live key', await store.touch('k', next), true);
      expectValue('get after touch', await store.get('k'), next);
      await elapse(ttlMs + half);
      expectValue('data past the first expiry', (await store.get('k'))?.data, OTHER);
      await elapse(ttlMs);
      expectValue('touch of an expired key', await store.touch('k', record(now(), VALUE, 'u', LONG)), false);
      expectValue('get after a touch of an expired key', await store.get('k'), undefined);
    }),
    test('extend, when the store has it, moves the expiry of a live record and nothing else', async (store, elapse, now) => {
      if (store.extend === undefined) return;
      expectValue('extend of an absent key', await store.extend('k', now() + LONG), false);
      expectValue('get after a refused extend', await store.get('k'), undefined);
      const first = record(now(), TEXT, 'u');
      await store.set('k', first);
      const expiresAt = first.expiresAt + ttlMs;
      expectValue('extend of a live key', await store.extend('k', expiresAt), true);
      expectValue('get after extend', await store.get('k'), { ...first, expiresAt });
      await elapse(ttlMs + half);
      expectValue('data past the first expiry', (await store.get('k'))?.data, TEXT);
      await elapse(ttlMs);
      expectValue('extend of an expired key', await store.extend('k', now() + LONG), false);
      expectValue('get after an extend of an expired key', await store.get('k'), undefined);
    }),
    test('extend, when the store has it, leaves the session in the index of its user', async (store, _elapse, now) => {
      if (store.extend === undefined) return;
      await store.set('k', record(now(), VALUE, 'u', LONG));
      await store.extend('k', now() + LONG);
      expectValue('deleteByUser after extend', await store.deleteByUser('u'), 1);
      expectValue('extend after deleteByUser', await store.extend('k', now() + LONG), false);
      expectValue('get after both', await store.get('k'), undefined);
    }),
    test('rotate, when the store has it, moves a live record to the new key and nothing else', async (store, elapse, now) => {
      if (store.rotate === undefined) return;
      expectValue('rotate of an absent key', await store.rotate('k', 'n'), undefined);
      expectValue('get of the new key after a refused rotate', await store.get('n'), undefined);
      const first = record(now(), TEXT, 'u');
      await store.set('k', first);
      expectValue('rotate of a live key', await store.rotate('k', 'n'), first);
      expectValue('get of the old key after rotate', await store.get('k'), undefined);
      expectValue('get of the new key after rotate', await store.get('n'), first);
      expectValue('a second rotate of the old key', await store.rotate('k', 'm'), undefined);
      await elapse(ttlMs + half);
      expectValue('get of the new key after expiresAt', await store.get('n'), undefined);
      expectValue('rotate of an expired key', await store.rotate('n', 'm'), undefined);
      expectValue('get after a rotate of an expired key', await store.get('m'), undefined);
    }),
    test('rotate, when the store has it, leaves the session in the index of its user', async (store, _elapse, now) => {
      if (store.rotate === undefined) return;
      await store.set('k', record(now(), VALUE, 'u', LONG));
      await store.rotate('k', 'n');
      expectValue('deleteByUser after rotate', await store.deleteByUser('u'), 1);
      expectValue('get of the new key after deleteByUser', await store.get('n'), undefined);
    }),
  ];
  if (options.atomic !== false) {
    cases.push(
      test('extend is atomic: next to a concurrent touch, the data of the touch stays', async (store, _elapse, now) => {
        const { touch, extend } = store;
        if (touch === undefined || extend === undefined) return;
        await store.set('k', record(now(), -1, 'u', LONG));
        for (let round = 0; round < RACE_ROUNDS; round += 1) {
          const slide = async (): Promise<boolean> => extend.call(store, 'k', now() + LONG);
          await Promise.all([slide(), touch.call(store, 'k', record(now(), round, 'u', LONG)), slide()]);
          expectValue('data after touch ran next to extend', (await store.get('k'))?.data, round);
        }
      }),
      test('touch and extend are atomic: next to a concurrent delete, the session stays deleted', async (store, _elapse, now) => {
        for (let round = 0; round < RACE_ROUNDS; round += 1) {
          await store.set('k', record(now(), round, 'u', LONG));
          await Promise.all([
            store.touch?.('k', record(now(), 'touched', 'u', LONG)),
            store.extend?.('k', now() + LONG),
            round % 2 === 0 ? store.delete('k') : store.deleteByUser('u'),
            store.touch?.('k', record(now(), 'touched', 'u', LONG)),
            store.extend?.('k', now() + LONG),
          ]);
          expectValue('get after delete ran next to touch and extend', await store.get('k'), undefined);
        }
      }),
      test('rotate is atomic: a concurrent touch moves along or is refused, and one of two rotations wins', async (store, _elapse, now) => {
        const { touch, rotate } = store;
        if (touch === undefined || rotate === undefined) return;
        for (let round = 0; round < RACE_ROUNDS; round += 1) {
          const [old, first, second] = [`k${round}`, `a${round}`, `b${round}`];
          await store.set(old, record(now(), 'before', 'u', LONG));
          const move = async (to: string): Promise<boolean> => (await rotate.call(store, old, to)) !== undefined;
          const write = async (): Promise<boolean> => touch.call(store, old, record(now(), 'after', 'u', LONG));
          // The order of the calls changes, so that either write can come first in a store that answers in order.
          const [wrote, toFirst, toSecond] =
            round % 2 === 0
              ? await Promise.all([write(), move(first), move(second)])
              : await Promise.all([move(first), move(second), write()]).then(([a, b, c]) => [c, a, b] as const);
          expectValue('whether exactly one of two concurrent rotations moved the record', toFirst !== toSecond, true);
          expectValue(`data at the new key when touch answered ${String(wrote)}`, (await store.get(toFirst ? first : second))?.data, wrote ? 'after' : 'before');
          expectValue('get of the old key', await store.get(old), undefined);
        }
      }),
      test('destroy is atomic: next to concurrent rotations, no session is left', async (store, _elapse, now) => {
        const { destroy, rotate } = store;
        if (destroy === undefined || rotate === undefined) return;
        for (let round = 0; round < RACE_ROUNDS; round += 1) {
          const loaded = { ...record(now(), round, 'u', LONG), lineage: `l${round}` };
          await store.set('k', loaded);
          const end = async (): Promise<void> => destroy.call(store, 'k', loaded);
          const move = async (): Promise<unknown> => rotate.call(store, 'k', 'n');
          await Promise.all(round % 2 === 0 ? [end(), move()] : [move(), end()]);
          expectValue('get of the old key', await store.get('k'), undefined);
          expectValue('get of the new key', await store.get('n'), undefined);
        }
      }),
      test('rotate is atomic: next to a concurrent deleteByUser, no session is left', async (store, _elapse, now) => {
        if (store.rotate === undefined) return;
        for (let round = 0; round < RACE_ROUNDS; round += 1) {
          await store.set('k', record(now(), round, 'u', LONG));
          await Promise.all([store.rotate('k', 'n'), store.deleteByUser('u')]);
          expectValue('get of the old key', await store.get('k'), undefined);
          expectValue('get of the new key', await store.get('n'), undefined);
        }
      }),
    );
  }
  return cases;
}

/**
 * The contract of a fixed-window counter (`get`, `increment`), as `rateLimit` of `@tupik/middleware` uses it. Returns
 * the cases to register with a test runner; each one creates its own adapter through `options.create`. The window of
 * the cases is `ttlMs`. A store that decides the limit itself and answers no count does not fit this contract.
 */
export function rateLimitStoreContract(options: RateLimitStoreContractOptions): AdapterContractCase[] {
  const { test, ttlMs: windowMs } = harness('rateLimitStoreContract', options);
  const half = windowMs / 2;
  const LONG = LONG_TTLS * windowMs;
  /** Concurrent hits must be told apart: together they count every number from 1 to their total. */
  const expectEveryCount = async (store: RateLimitStoreAdapter): Promise<void> => {
    const entries = await Promise.all(Array.from({ length: CONCURRENT_CALLS }, async () => store.increment('k', LONG)));
    const counts = entries.map((entry) => entry.count).sort((a, b) => a - b);
    expectValue('the counts of the concurrent hits', counts, Array.from({ length: CONCURRENT_CALLS }, (_, index) => index + 1));
    expectValue('how many ends of window they answered', new Set(entries.map((entry) => entry.resetAt)).size, 1);
    expectValue('the count after them', (await store.get('k'))?.count, CONCURRENT_CALLS);
  };
  const cases = [
    test('a key without hits reads as undefined', async (store) => {
      expectValue('get of a key never counted', await store.get('missing'), undefined);
    }),
    test('increment counts from 1, and get reads without counting', async (store) => {
      for (const count of [1, 2, 3]) expectValue(`the count of hit ${count}`, (await store.increment('k', LONG)).count, count);
      expectValue('the count get reads', (await store.get('k'))?.count, 3);
      expectValue('the count of the hit after get', (await store.increment('k', LONG)).count, 4);
    }),
    test('keys are counted apart', async (store) => {
      for (const key of KEYS) expectValue(`the first count of ${show(key)}`, (await store.increment(key, LONG)).count, 1);
      expectValue(`the second count of ${show(KEYS[0])}`, (await store.increment(KEYS[0], LONG)).count, 2);
      expectValue(`the count of ${show(KEYS[1])}`, (await store.get(KEYS[1]))?.count, 1);
    }),
    test('the window is fixed: later hits do not move its end', async (store, elapse, now) => {
      const { resetAt } = await store.increment('k', windowMs);
      if (options.elapse === undefined) expectValue('resetAt of the first hit', resetAt, now() + windowMs);
      await elapse(half);
      expectValue('resetAt of a hit at half the window', await store.increment('k', windowMs), { count: 2, resetAt });
      expectValue('what get reads then', await store.get('k'), { count: 2, resetAt });
    }),
    test('a new window opens once the first one ended', async (store, elapse) => {
      const first = await store.increment('k', windowMs);
      await store.increment('k', windowMs);
      await elapse(windowMs + half);
      expectValue('get after the window', await store.get('k'), undefined);
      const next = await store.increment('k', windowMs);
      expectValue('the first count of the new window', next.count, 1);
      expectValue('whether the new window ends at least one window later', next.resetAt >= first.resetAt + windowMs, true);
    }),
  ];
  if (options.atomic !== false) {
    cases.push(
      test('increment is atomic: concurrent hits all count', expectEveryCount),
      test('increment is atomic when a window ended: concurrent hits share the new one', async (store, elapse) => {
        await store.increment('k', windowMs);
        await elapse(windowMs + half);
        await expectEveryCount(store);
      }),
    );
  }
  return cases;
}

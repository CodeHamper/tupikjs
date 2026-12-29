import { withTags } from '@tupik/core';
import type { MiddlewareHandler, TupikContext } from '@tupik/core';
import type { StoreContext } from './bindings.js';
import { checkClientIpOptions, resolveClientIp } from './client-ip.js';
import type { RateLimitTrust } from './client-ip.js';
import { applyHeaders, jsonError } from './headers.js';
import type { Awaitable } from './headers.js';
import { checkNumber, optionalNumber } from './numeric-options.js';

export interface RateLimitEntry {
  /** Hits counted in the current window (including the current one after `increment`). */
  count: number;
  /** Epoch milliseconds when the current window ends. */
  resetAt: number;
  /**
   * Set by stores that enforce the limit themselves (the Cloudflare Rate
   * Limiting binding). When present it decides the 429 instead of
   * `count > limit`, `count` is not meaningful and `ratelimit-remaining` is
   * omitted.
   */
  limited?: boolean;
}

/** Per-request platform data handed to stores (the Workers `env`, for bindings). */
export type RateLimitStoreContext = StoreContext;

/**
 * Counter storage. `MemoryStore` suits a single process; on Workers use
 * `DurableObjectRateLimitStore` or `CloudflareRateLimitStore`, or implement
 * this over another shared backend (async allowed).
 *
 * A store shared by several processes or isolates must make `increment` one
 * atomic step on the backend; `rateLimitStoreContract` of `@tupik/testing`
 * checks it with concurrent hits.
 */
export interface RateLimitStore {
  /** Current window of `key` without counting, or `undefined` when there is none or it ended. */
  get(key: string, context?: RateLimitStoreContext): Awaitable<RateLimitEntry | undefined>;
  /**
   * Counts one hit and returns the window with that hit included; opens a new
   * `windowMs` window when none is active, and the hit that opens it counts as
   * 1. The middleware calls only this method per request.
   *
   * It must be atomic: concurrent hits on one key each get a distinct count
   * (together, every number from 1 to their total) and the same `resetAt`,
   * also when they arrive as a window ends. Do not build it from `get` and a
   * later write: two requests that read the same entry lose a hit, and at the
   * end of a window both open a new one, so the limit can be exceeded. Use the
   * atomic primitive of the backend (`INCR` with `PEXPIRE` in one script, an
   * `INSERT ... ON CONFLICT DO UPDATE ... RETURNING`, a single-threaded
   * Durable Object), or a compare-and-set on `resetAt` that retries when
   * another hit opened the window first.
   */
  increment(key: string, windowMs: number, context?: RateLimitStoreContext): Awaitable<RateLimitEntry>;
  /** Store clock (epoch ms) used to compute `ratelimit-reset`. Default `Date.now`. */
  now?(): number;
}

type RateLimitContext<TDeps extends Record<string, unknown>> = TupikContext<TDeps, Record<string, unknown>>;

/**
 * What to do when no key can be resolved (no trusted IP header, or the
 * `keyGenerator` returned `undefined`/`''`). Requests are never pooled into a
 * shared bucket:
 * - `'allow'` (default): continue without counting, so a keyless request
 *   (an anonymous client before `authenticate`) still reaches the 401 of the
 *   route instead of a 400 from the limiter;
 * - `'reject'`: answer `400 { code: 'CLIENT_KEY_MISSING' }`;
 * - a callback: its `Response` is sent; `undefined` continues uncounted.
 */
export type MissingKeyPolicy<TDeps extends Record<string, unknown> = Record<string, unknown>> =
  | 'allow'
  | 'reject'
  | ((ctx: RateLimitContext<TDeps>) => Awaitable<Response | undefined>);

export interface RateLimitOptions<TDeps extends Record<string, unknown> = Record<string, unknown>> {
  windowMs: number;
  /** Maximum hits per key per window. */
  limit: number;
  /** Where the client IP comes from. Required unless `keyGenerator` is given. */
  trust?: RateLimitTrust;
  /** Proxies you control in front of the app, with `trust: 'proxy'`. Default 1. */
  trustedHops?: number;
  /** Client key (API key, user id...). Replaces `trust`; `undefined`/`''` means "no key". */
  keyGenerator?: (ctx: RateLimitContext<TDeps>) => Awaitable<string | undefined>;
  /** Requests without a key. Default `'allow'` (continue uncounted); `'reject'` answers 400 `CLIENT_KEY_MISSING`. */
  onMissingKey?: MissingKeyPolicy<TDeps>;
  /** Default: a fresh `MemoryStore` (100 000 keys) per middleware instance. */
  store?: RateLimitStore;
  /** Emits `ratelimit-*` and `retry-after` headers unless `false`. */
  headers?: boolean;
}

/** Default `MemoryStore` capacity: about 100 000 live keys (a few tens of MB at most). */
const DEFAULT_MAX_ENTRIES = 100_000;

export interface MemoryStoreOptions {
  /** Clock, in epoch milliseconds (injectable for tests). Default `Date.now`. */
  now?: () => number;
  /** Minimum time between sweeps of expired keys. Default 60 000 ms. */
  sweepIntervalMs?: number;
  /**
   * Maximum number of live keys (default 100 000; `Infinity` opts out). Bounds
   * memory: at the limit a new key is answered as limited (see below).
   *
   * Trade-off: a new key that finds the store full is limited (429) at once,
   * and no live key is evicted: an attacker who cycles through distinct keys
   * cannot reset the counters of other clients. The cost is that new clients
   * are refused until a window ends and frees a slot. Use a shared store
   * (`DurableObjectRateLimitStore`, `CloudflareRateLimitStore`) for many keys.
   */
  maxEntries?: number;
}

/**
 * Fixed-window in-memory store. Expired keys are swept lazily on `increment`
 * (at most once per `sweepIntervalMs`): no timers, so it is safe on Workers
 * and never keeps a Node process alive. Once `maxEntries` (default 100 000)
 * live keys are stored, a new key is answered as limited instead of evicting a
 * live one; see `MemoryStoreOptions.maxEntries`.
 */
export class MemoryStore implements RateLimitStore {
  readonly #entries = new Map<string, RateLimitEntry>();
  readonly #now: () => number;
  readonly #sweepIntervalMs: number;
  readonly #maxEntries: number;
  #lastSweep: number;

  constructor(options: MemoryStoreOptions = {}) {
    this.#now = options.now ?? Date.now;
    this.#sweepIntervalMs = optionalNumber('MemoryStore', 'sweepIntervalMs', options.sweepIntervalMs, 60_000);
    const maxEntries = options.maxEntries ?? DEFAULT_MAX_ENTRIES;
    if (maxEntries !== Number.POSITIVE_INFINITY && !Number.isInteger(maxEntries)) throw new RangeError('MemoryStore: maxEntries must be an integer >= 1');
    if (!(maxEntries >= 1)) throw new RangeError('MemoryStore: maxEntries must be >= 1');
    this.#maxEntries = maxEntries;
    this.#lastSweep = this.#now();
  }

  now(): number {
    return this.#now();
  }

  get size(): number {
    return this.#entries.size;
  }

  get(key: string): RateLimitEntry | undefined {
    const entry = this.#entries.get(key);
    if (entry === undefined) return undefined;
    if (entry.resetAt <= this.#now()) {
      this.#entries.delete(key);
      return undefined;
    }
    return { count: entry.count, resetAt: entry.resetAt };
  }

  increment(key: string, windowMs: number): RateLimitEntry {
    const now = this.#now();
    if (now - this.#lastSweep >= this.#sweepIntervalMs) this.#sweep(now);

    let entry = this.#entries.get(key);
    if (entry === undefined || entry.resetAt <= now) {
      // Full of live keys: refuse the new one (limited) rather than evict another client's counter.
      if (entry === undefined && this.#entries.size >= this.#maxEntries) return { count: 0, resetAt: now + windowMs, limited: true };
      entry = { count: 0, resetAt: now + windowMs };
      this.#entries.set(key, entry);
    }
    entry.count += 1;
    return { count: entry.count, resetAt: entry.resetAt };
  }

  #sweep(now: number): void {
    this.#lastSweep = now;
    for (const [key, entry] of this.#entries) {
      if (entry.resetAt <= now) this.#entries.delete(key);
    }
  }
}

function keySource<TDeps extends Record<string, unknown>>(
  options: RateLimitOptions<TDeps>,
): (ctx: RateLimitContext<TDeps>) => Awaitable<string | undefined> {
  const { trust, trustedHops, keyGenerator } = options;
  if (keyGenerator !== undefined) {
    if (trust !== undefined) throw new TypeError('rateLimit: pass either trust or keyGenerator, not both');
    return keyGenerator;
  }
  if (trust !== 'cloudflare' && trust !== 'proxy') {
    throw new TypeError(
      "rateLimit: choose how to identify clients: trust: 'cloudflare' (only cf-connecting-ip, app behind Cloudflare), " +
        "trust: 'proxy' with trustedHops (x-forwarded-for from your own proxies) or keyGenerator (API key, user id...). " +
        'IP headers are client-controlled unless your edge overwrites them.',
    );
  }
  const ipOptions = checkClientIpOptions({ trust, trustedHops }, 'rateLimit');
  return (ctx) => resolveClientIp(ctx.req.headers, ipOptions);
}

/**
 * Fixed-window rate limiter. Over the limit it answers `429`
 * `{ code: 'RATE_LIMITED' }` without calling `next()`.
 *
 * The client key must be chosen explicitly (`trust` or `keyGenerator`); it
 * throws at creation otherwise. Requests without a key follow `onMissingKey`.
 */
/** Route tag set on every route that runs `rateLimit`; read by `tupik audit`. */
export const RATE_LIMITED_TAG = 'rate-limited';

export function rateLimit<TDeps extends Record<string, unknown> = Record<string, unknown>>(
  options: RateLimitOptions<TDeps>,
): MiddlewareHandler<TDeps> {
  const { windowMs, limit } = options;
  if (!Number.isFinite(windowMs) || windowMs <= 0) {
    throw new TypeError('rateLimit: windowMs must be a finite number of milliseconds greater than 0');
  }
  if (!Number.isFinite(limit) || limit < 0) {
    throw new TypeError('rateLimit: limit must be a finite number, 0 or more');
  }
  const keyFor = keySource(options);
  const onMissingKey = options.onMissingKey ?? 'allow';
  const store = options.store ?? new MemoryStore();
  const emitHeaders = options.headers !== false;

  const handler: MiddlewareHandler<TDeps> = async (ctx, next) => {
    const key = await keyFor(ctx);
    if (key === undefined || key === '') {
      if (onMissingKey === 'allow') return next();
      if (onMissingKey === 'reject') return jsonError(ctx, 400, 'CLIENT_KEY_MISSING', 'Could not identify the client', []);
      return (await onMissingKey(ctx)) ?? next();
    }
    const { count, resetAt, limited } = await store.increment(key, windowMs, ctx.runtime);
    const resetSec = Math.max(0, Math.ceil((resetAt - (store.now?.() ?? Date.now())) / 1000));
    const entries: Array<[string, string]> = [];
    if (emitHeaders) {
      entries.push(['ratelimit-limit', String(limit)]);
      if (limited === undefined) entries.push(['ratelimit-remaining', String(Math.max(0, limit - count))]);
      entries.push(['ratelimit-reset', String(resetSec)]);
    }

    if (limited ?? count > limit) {
      if (emitHeaders) entries.push(['retry-after', String(resetSec)]);
      return jsonError(ctx, 429, 'RATE_LIMITED', 'Too many requests', entries);
    }

    for (const [name, value] of entries) ctx.header(name, value);
    const response = await next();
    return response === undefined ? undefined : applyHeaders(response, entries, false);
  };
  // Lets `tupik audit` see that the routes behind this middleware are limited.
  return withTags(handler, RATE_LIMITED_TAG);
}

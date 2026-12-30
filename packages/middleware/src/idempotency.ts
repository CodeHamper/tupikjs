import { getRouteMeta, withTags } from '@tupik/core';
import type { MiddlewareHandler, TupikContext } from '@tupik/core';
import { readLimited, readRawBody } from './body.js';
import { concatBytes, fromBase64, sha256Hex, toBase64, utf8 } from './crypto.js';
import { problem } from './headers.js';
import type { Awaitable } from './headers.js';
import { optionalNumber } from './numeric-options.js';
import { completeAttempt, createAttempts, newAttempt } from './store-attempts.js';
import type { PendingAttempt, StoreFailureOptions } from './store-attempts.js';
import type { TtlStore } from './ttl-store.js';

type IdempotencyContext<TDeps extends Record<string, unknown>> = TupikContext<TDeps, Record<string, unknown>>;

export interface IdempotencyOptions<TDeps extends Record<string, unknown> = Record<string, unknown>> extends StoreFailureOptions {
  /** Where first responses are kept. Use `MemoryTtlStore` or `D1TtlStore` (atomic); `KVTtlStore` can race. */
  store: TtlStore;
  /**
   * Who is calling (user id, API key owner): keys never collide across principals.
   * May be async, e.g. `async (ctx) => (await ctx.getPrincipal())?.id`.
   *
   * Without it, every caller shares the keys: a second caller who sends the same key and body gets the first
   * caller's response. Routes behind it carry the `idempotency-without-principal` tag (`tupik audit` reads it),
   * and a request on an authenticated route warns once. Pass `principal: false` to state that sharing is
   * deliberate: the tag and the warning go away and nothing else changes. A future major will require one of the
   * two.
   */
  principal?: ((ctx: IdempotencyContext<TDeps>) => Awaitable<string | undefined>) | false;
  /** Request header that carries the key, matched case-insensitively. Default `Idempotency-Key`. */
  header?: string;
  /** How long a response is replayed. Default 24 h. */
  ttlMs?: number;
  /**
   * How long an unfinished attempt holds its key. Default: `ttlMs`.
   *
   * If the process dies inside the handler, retries answer `409` until this passes, because nobody knows whether the
   * operation took effect. After it, a retry runs the handler again. Keep it above the longest run of the handler:
   * past it, a retry runs next to an attempt that is still working.
   */
  pendingTtlMs?: number;
  /** Methods covered. Default `POST` and `PATCH`. */
  methods?: readonly string[];
  /** Answer `400 IDEMPOTENCY_KEY_REQUIRED` when the header is missing. Default `false`. */
  required?: boolean;
  /**
   * Largest request body fingerprinted and response body stored. Default 1 MiB. A larger response is not stored:
   * its copy is read only until it passes this size (not at all when `content-length` already says so), and the
   * client still gets the whole body.
   */
  maxBytes?: number;
}

interface Pending extends PendingAttempt {
  readonly fingerprint: string;
}

interface Done {
  readonly state: 'done';
  readonly fingerprint: string;
  readonly status: number;
  readonly headers: ReadonlyArray<readonly [string, string]>;
  readonly body: string;
}

/** A pending entry as read back: one written by an earlier version has no `attempt`. */
type Entry = Omit<Pending, 'attempt'> | Done;

/** Route tag set when `idempotency()` has no `principal` (keys shared by every caller). */
export const IDEMPOTENCY_WITHOUT_PRINCIPAL_TAG = 'idempotency-without-principal';
const DEFAULT_HEADER = 'Idempotency-Key';
/** A header field name (RFC 9110 token). */
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const KEY = /^[\x21-\x7e]{1,255}$/;
/** Never replayed: a cookie belongs to the response that set it. */
const NOT_REPLAYED: ReadonlySet<string> = new Set(['set-cookie', 'content-length', 'date']);

/**
 * Whether a header (lowercase) belongs to the stored response. The `ratelimit-*` ones describe the request that got
 * them: `rateLimit` counts the replay too and adds its current values.
 */
function isReplayed(name: string): boolean {
  return !NOT_REPLAYED.has(name) && name !== 'ratelimit' && !name.startsWith('ratelimit-');
}
const DEFAULT_METHODS = ['POST', 'PATCH'] as const;

/**
 * The response bytes when they fit in `maxBytes`, read from a clone; `undefined` once more arrive. Reading stops
 * there, so a large body is never held in memory, and the original keeps the whole body for the client.
 */
async function readResponseBody(response: Response, maxBytes: number): Promise<Uint8Array<ArrayBuffer> | undefined> {
  // A null body is stored as empty whatever its `content-length` says, as before the cap.
  if (response.body === null) return new Uint8Array(0);
  const declared = response.headers.get('content-length');
  if (declared !== null && /^\d+$/.test(declared) && Number(declared) > maxBytes) return undefined;
  const body = response.clone().body;
  return body === null ? new Uint8Array(0) : readLimited(body, maxBytes);
}

function isEntry(value: unknown): value is Entry {
  if (typeof value !== 'object' || value === null) return false;
  const entry = value as Record<string, unknown>;
  if (typeof entry['fingerprint'] !== 'string') return false;
  if (entry['state'] === 'pending') return true;
  return entry['state'] === 'done' && typeof entry['status'] === 'number' && Array.isArray(entry['headers']) && typeof entry['body'] === 'string';
}

function replay(entry: Done): Response {
  // Filtered here as well: an entry stored by an earlier version still has the rate limit headers.
  const headers = new Headers(entry.headers.filter(([name]) => isReplayed(name)).map(([name, value]) => [name, value]));
  headers.set('idempotent-replayed', 'true');
  const body = fromBase64(entry.body);
  const empty = entry.status === 204 || entry.status === 205 || entry.status === 304;
  return new Response(empty || body === undefined || body.length === 0 ? null : body, { status: entry.status, headers });
}

/**
 * `Idempotency-Key` support for unsafe methods (default `POST`, `PATCH`;
 * `methods` adds others, `header` reads the key from another header).
 * The first response per key + principal + route (status, headers except
 * `set-cookie` and `ratelimit-*`, body) is stored and replayed with `idempotent-replayed:
 * true`. Reusing a key with another body or query string answers `422
 * IDEMPOTENCY_KEY_REUSED`; a retry while the first is still running answers
 * `409 IDEMPOTENCY_IN_PROGRESS`. Errors (thrown or 5xx) are not stored, so
 * the client can retry. Streams (`text/event-stream`) are never stored.
 *
 * An attempt only finishes the entry it created: one that outlived `pendingTtlMs`
 * neither overwrites nor releases the entry of the attempt that took the key
 * over. An attempt that died keeps answering 409 until `pendingTtlMs`.
 *
 * A store call that throws is tried again (`storeRetries`). If the store still
 * fails once the handler ran, the client gets the handler's response and
 * `onStoreError` the error; the key then answers 409 until `pendingTtlMs`.
 *
 * Keys are scoped by `principal`. Without one, callers share keys (see
 * `IdempotencyOptions.principal`).
 */
export function idempotency<TDeps extends Record<string, unknown> = Record<string, unknown>>(
  options: IdempotencyOptions<TDeps>,
): MiddlewareHandler<TDeps> {
  const { store } = options;
  const principal = options.principal === false ? undefined : options.principal;
  const sharedOnPurpose = options.principal === false;
  // One warning per route: the meta object is built once per route at registration.
  const warned = new WeakSet<object>();
  if (typeof store?.add !== 'function') throw new TypeError('idempotency: store is required');
  const ttlMs = optionalNumber('idempotency', 'ttlMs', options.ttlMs, 86_400_000);
  const pendingTtlMs = optionalNumber('idempotency', 'pendingTtlMs', options.pendingTtlMs, ttlMs, 1);
  const maxBytes = optionalNumber('idempotency', 'maxBytes', options.maxBytes, 1_048_576);
  const attempts = createAttempts('idempotency', store, options);
  const required = options.required === true;
  const header = options.header ?? DEFAULT_HEADER;
  if (typeof header !== 'string' || !HEADER_NAME.test(header)) throw new TypeError('idempotency: header must be a header name');
  const methods = new Set((options.methods ?? DEFAULT_METHODS).map((method) => method.toUpperCase()));

  const middleware: MiddlewareHandler<TDeps> = async (ctx, next) => {
    const method = ctx.req.method.toUpperCase();
    if (!methods.has(method)) return next();
    const key = ctx.req.headers.get(header);
    if (key === null) {
      return required ? problem(400, 'IDEMPOTENCY_KEY_REQUIRED', header + ' header is required') : next();
    }
    if (!KEY.test(key)) return problem(400, 'IDEMPOTENCY_KEY_INVALID', header + ' must be 1-255 visible ASCII characters');
    const route = getRouteMeta(ctx);
    if (principal === undefined && !sharedOnPurpose && route?.auth === 'required' && !warned.has(route)) {
      warned.add(route);
      console.warn(
        `idempotency: ${method} ${new URL(ctx.req.url).pathname} is authenticated but idempotency() has no principal, ` +
          'so every caller shares its keys. Pass principal: (ctx) => ctx.getPrincipal() (for example, the user id), ' +
          'or principal: false if sharing is deliberate.',
      );
    }
    const body = await readRawBody(ctx, maxBytes);
    if (body === undefined) return problem(413, 'PAYLOAD_TOO_LARGE', 'Request body is too large');

    const url = new URL(ctx.req.url);
    const storeKey = 'idem:' + (await sha256Hex([(await principal?.(ctx)) ?? '', method + ' ' + url.pathname, key].join('\n')));
    // The query string is part of the request: the same key with other parameters is a reuse (422), never a replay.
    const fingerprint = await sha256Hex(concatBytes(utf8(url.search + '\n'), body));
    const context = ctx.runtime;

    const pending: Pending = { ...newAttempt(), fingerprint };
    const claim = await attempts.claim(storeKey, pending, pendingTtlMs, context);
    if (!claim.held) {
      const existing = claim.current;
      if (!isEntry(existing)) return problem(409, 'IDEMPOTENCY_IN_PROGRESS', 'A request with this key is in progress');
      if (existing.fingerprint !== fingerprint) {
        return problem(422, 'IDEMPOTENCY_KEY_REUSED', 'Idempotency-Key was used with a different request');
      }
      if (existing.state === 'pending') return problem(409, 'IDEMPOTENCY_IN_PROGRESS', 'A request with this key is in progress');
      return replay(existing);
    }

    let response: Response | void;
    try {
      response = await next();
    } catch (error) {
      await attempts.release(storeKey, pending, context);
      throw error;
    }
    const streaming = (response?.headers.get('content-type') ?? '').includes('text/event-stream');
    if (response === undefined || response.status >= 500 || response.status === 0 || streaming) {
      await attempts.release(storeKey, pending, context);
      return response;
    }
    let bytes: Uint8Array<ArrayBuffer> | undefined;
    try {
      bytes = await readResponseBody(response, maxBytes);
    } catch (error) {
      // The body failed while being read: nothing to store, and a retry must not wait out `pendingTtlMs`.
      await attempts.release(storeKey, pending, context);
      throw error;
    }
    if (bytes === undefined) {
      await attempts.release(storeKey, pending, context);
      return response;
    }
    const headers: Array<[string, string]> = [];
    response.headers.forEach((value, name) => {
      if (isReplayed(name)) headers.push([name, value]);
    });
    const done: Done = { state: 'done', fingerprint, status: response.status, headers, body: toBase64(bytes) };
    await attempts.complete(() => completeAttempt(store, storeKey, pending, done, ttlMs, context));
    return response;
  };
  return principal === undefined && !sharedOnPurpose ? withTags(middleware, IDEMPOTENCY_WITHOUT_PRINCIPAL_TAG) : middleware;
}

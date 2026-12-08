import type { MiddlewareHandler, TupikContext } from '@tupik/core';
import { randomToken, sha256Hex, secretEqual } from './crypto.js';
import { problem } from './headers.js';
import type { Awaitable, StoreHolder } from './headers.js';

/** What `lookup` returns for a stored key. Never store the key itself, only `hash`. */
export interface ApiKeyRecord<TPrincipal> {
  /** `hashApiKey(key)`: hex SHA-256 of the full key. */
  hash: string;
  principal: TPrincipal;
  scopes: readonly string[];
  /** Epoch ms after which the key is refused. */
  expiresAt?: number;
}

export interface ApiKeyOptions<TPrincipal, TDeps extends Record<string, unknown> = Record<string, unknown>> {
  /** Required key prefix (`tpk_live_`): lets secret scanners spot leaked keys and rejects foreign ones early. */
  prefix: string;
  /** Finds a key by its SHA-256 (hex). Return `undefined` when unknown or revoked. */
  lookup: (hash: string, ctx: TupikContext<TDeps, Record<string, unknown>>) => Awaitable<ApiKeyRecord<TPrincipal> | undefined>;
  /** Scopes every request through this middleware needs. Default none. */
  scopes?: readonly string[];
  /** Clock in epoch ms. Default `Date.now`. */
  now?: () => number;
}

/** Authenticated caller stored by `apiKey()`. */
export interface ApiKeyIdentity<TPrincipal> {
  principal: TPrincipal;
  scopes: readonly string[];
}

export type ApiKeyMiddleware<TPrincipal, TDeps extends Record<string, unknown> = Record<string, unknown>> = MiddlewareHandler<TDeps> & {
  /** Caller of this request. Throws when the middleware did not authenticate it. */
  get(ctx: StoreHolder): ApiKeyIdentity<TPrincipal>;
};

const API_KEY = 'apiKey';
const PREFIX = /^[A-Za-z0-9_-]{1,32}$/;
const SECRET_PART = /^[A-Za-z0-9_-]{16,256}$/;

/** Hex SHA-256 of a key: the only form a server should store. */
export function hashApiKey(key: string): Promise<string> {
  return sha256Hex(key);
}

/** New key `prefix` + 32 random bytes (base64url) and its hash. Show `key` once; store `hash`. */
export async function generateApiKey(prefix: string): Promise<{ key: string; hash: string }> {
  if (!PREFIX.test(prefix)) throw new TypeError('generateApiKey: prefix must be 1-32 characters of [A-Za-z0-9_-]');
  const key = prefix + randomToken();
  return { key, hash: await hashApiKey(key) };
}

function presented(headers: { get(name: string): string | null }): string | undefined {
  const direct = headers.get('x-api-key');
  if (direct !== null) return direct.trim();
  const match = /^Bearer +(\S+) *$/i.exec(headers.get('authorization') ?? '');
  return match?.[1];
}

/**
 * API key authentication: the key comes from `x-api-key` or
 * `Authorization: Bearer`, must start with `prefix`, and only its SHA-256
 * reaches `lookup`. The returned hash is compared again in constant time,
 * then expiry and `scopes` are checked. Failures: `401 API_KEY_INVALID`,
 * `403 INSUFFICIENT_SCOPE`. Read the caller with `keys.get(ctx)`.
 */
export function apiKey<TPrincipal, TDeps extends Record<string, unknown> = Record<string, unknown>>(
  options: ApiKeyOptions<TPrincipal, TDeps>,
): ApiKeyMiddleware<TPrincipal, TDeps> {
  const { prefix, lookup } = options;
  if (typeof prefix !== 'string' || !PREFIX.test(prefix)) throw new TypeError('apiKey: prefix must be 1-32 characters of [A-Za-z0-9_-]');
  if (typeof lookup !== 'function') throw new TypeError('apiKey: lookup is required');
  const required = options.scopes ?? [];
  const now = options.now ?? Date.now;
  const invalid = (): Response => problem(401, 'API_KEY_INVALID', 'Missing or invalid API key', [['www-authenticate', 'Bearer']]);

  const handler: MiddlewareHandler<TDeps> = async (ctx, next) => {
    const key = presented(ctx.req.headers);
    if (key === undefined || !key.startsWith(prefix) || !SECRET_PART.test(key.slice(prefix.length))) return invalid();
    const hash = await hashApiKey(key);
    const record = await lookup(hash, ctx);
    if (record === undefined || !(await secretEqual(record.hash, hash))) return invalid();
    // A non-number or NaN expiry (bad row, failed parse) fails closed instead of never expiring.
    const { expiresAt } = record;
    if (expiresAt !== undefined && !(typeof expiresAt === 'number' && expiresAt > now())) return invalid();
    if (!required.every((scope) => record.scopes.includes(scope))) {
      return problem(403, 'INSUFFICIENT_SCOPE', 'API key lacks a required scope');
    }
    const identity: ApiKeyIdentity<TPrincipal> = { principal: record.principal, scopes: record.scopes };
    ctx.rawStore.set(API_KEY, identity);
    return next();
  };
  return Object.assign(handler, {
    get(ctx: StoreHolder): ApiKeyIdentity<TPrincipal> {
      const identity = ctx.rawStore.get(API_KEY);
      if (typeof identity !== 'object' || identity === null) throw new Error('apiKey: no authenticated key on this request');
      // Only this middleware writes the key, with `lookup`'s principal.
      return identity as ApiKeyIdentity<TPrincipal>;
    },
  });
}

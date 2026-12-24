import { parseCookies, serializeCookie } from '@tupik/core';
import type { CookieOptions, MiddlewareHandler } from '@tupik/core';
import type { StoreContext } from './bindings.js';
import { randomToken, sha256Hex } from './crypto.js';
import { writeSetCookies } from './headers.js';
import type { StoreHolder } from './headers.js';
import type { SessionRecord, SessionStore } from './session-stores.js';

export interface SessionCookieOptions {
  /** Default `__Host-tupik_session` (requires `secure`, `path: '/'` and no `domain`). */
  name?: string;
  /** Default `true`. `false` needs a `name` without `__Host-` (plain-HTTP dev only). */
  secure?: boolean;
  /** Default `'Lax'`. */
  sameSite?: 'Strict' | 'Lax' | 'None';
  /** Share the cookie with subdomains; needs a `name` without `__Host-`. */
  domain?: string;
  /** Default `'/'`. */
  path?: string;
}

export interface SessionOptions {
  /** Where records live: `MemorySessionStore`, `D1SessionStore`, `KVSessionStore`, `PgSessionStore` (`@tupik/postgres`), `RedisSessionStore` (`@tupik/redis`) or your own. */
  store: SessionStore;
  /** Idle (sliding) lifetime. Default 30 minutes. */
  idleTimeoutMs?: number;
  /** Absolute lifetime from `create()`; never extended. Default 7 days. */
  absoluteTimeoutMs?: number;
  /** Minimum gain of the sliding expiry before it is written again. Default `min(60 s, idle / 10)`. */
  touchIntervalMs?: number;
  cookie?: SessionCookieOptions;
  /** Clock in epoch ms (tests). Default `Date.now`. */
  now?: () => number;
}

/** The session of one request, from `sessions.get(ctx)`. Writes hit the store immediately. */
export interface SessionHandle<TData> {
  /** Opaque id of the current session (`undefined` when there is none). Treat it as a secret. */
  readonly id: string | undefined;
  readonly data: TData | undefined;
  readonly userId: string | undefined;
  /**
   * Starts a new session (after login): always a fresh id, and the previous
   * session of this request is deleted (no session fixation).
   */
  create(data: TData, options?: { userId?: string }): Promise<void>;
  /**
   * Replaces the data of the current session (keeps its id). Throws without a session. If the session was
   * destroyed meanwhile (logout in another request), the write is dropped.
   */
  update(data: TData): Promise<void>;
  /**
   * Moves the current session to a new id (after a privilege change). Throws without a session. If the session
   * was destroyed or rotated by another request meanwhile, no new session is issued.
   */
  rotate(): Promise<void>;
  /**
   * Deletes the current session and clears the cookie. A session with a `userId` that another request rotated
   * meanwhile ends too, in a store with `destroy` (every store of `@tupik/*`).
   */
  destroy(): Promise<void>;
  /** Deletes every session of the current user (logout everywhere); returns how many. */
  revokeAll(): Promise<number>;
}

export type SessionMiddleware<TData, TDeps extends Record<string, unknown> = Record<string, unknown>> =
  MiddlewareHandler<TDeps> & {
    /** The request's session handle. Throws when the middleware did not run. */
    get(ctx: StoreHolder): SessionHandle<TData>;
    /** Current session id, for `csrf({ session })`. */
    id(ctx: StoreHolder): string | undefined;
    /** Deletes every session of `userId` (admin action); returns how many. */
    revokeUser(userId: string, ctx?: { readonly runtime: StoreContext }): Promise<number>;
  };

const SESSION = 'session';
const ID = /^[A-Za-z0-9_-]{43}$/;
const MINUTE = 60_000;

function positive(value: number | undefined, fallback: number, label: string): number {
  const resolved = value ?? fallback;
  if (!Number.isSafeInteger(resolved) || resolved <= 0) throw new TypeError(`session: ${label} must be an integer > 0`);
  return resolved;
}

/** Stores see only `sha256(id)`: a leaked table cannot be replayed as cookies. */
function storeKey(id: string): Promise<string> {
  return sha256Hex(id);
}

/**
 * Replaces the record of `key` only if it is still live. Uses the store's `touch` when it has one (atomic in the
 * memory and D1 stores); otherwise a best-effort read then write. Never creates a record: a session destroyed by
 * another request stays destroyed.
 */
async function renew(store: SessionStore, key: string, record: SessionRecord, context: StoreContext): Promise<boolean> {
  if (typeof store.touch === 'function') return store.touch(key, record, context);
  if ((await store.get(key, context)) === undefined) return false;
  await store.set(key, record, context);
  return true;
}

/**
 * Moves the expiry of the live record of `key` and leaves the rest as it is in the store, which another request may
 * have updated since this one loaded it. A store without `extend` gets its current record back with the new expiry.
 */
async function slide(store: SessionStore, key: string, expiresAt: number, context: StoreContext): Promise<boolean> {
  if (typeof store.extend === 'function') return store.extend(key, expiresAt, context);
  const current = await store.get(key, context);
  if (current === undefined) return false;
  const renewed: SessionRecord = { ...current, expiresAt };
  if (typeof store.touch === 'function') return store.touch(key, renewed, context);
  await store.set(key, renewed, context);
  return true;
}

/**
 * Server-side sessions behind an opaque cookie (32 random bytes from
 * `crypto.getRandomValues`, `__Host-` prefixed, `HttpOnly`, `Secure`,
 * `SameSite=Lax` by default). Records live in a pluggable store under the
 * SHA-256 of the id, with sliding (`idleTimeoutMs`) and absolute
 * (`absoluteTimeoutMs`) expiry. Read the typed session with
 * `sessions.get(ctx)`; pass `sessions` to `csrf({ session })` to bind CSRF
 * tokens to it.
 */
export function session<TData, TDeps extends Record<string, unknown> = Record<string, unknown>>(
  options: SessionOptions,
): SessionMiddleware<TData, TDeps> {
  const { store } = options;
  if (typeof store?.get !== 'function') throw new TypeError('session: store is required');
  const idle = positive(options.idleTimeoutMs, 30 * MINUTE, 'idleTimeoutMs');
  const absolute = positive(options.absoluteTimeoutMs, 7 * 24 * 60 * MINUTE, 'absoluteTimeoutMs');
  if (absolute < idle) throw new TypeError('session: absoluteTimeoutMs must be >= idleTimeoutMs');
  const touchInterval = options.touchIntervalMs ?? Math.min(MINUTE, Math.floor(idle / 10));
  const now = options.now ?? Date.now;
  const cookie = options.cookie ?? {};
  const name = cookie.name ?? '__Host-tupik_session';
  const cookieOptions: CookieOptions = {
    path: cookie.path ?? '/',
    secure: cookie.secure !== false,
    httpOnly: true,
    sameSite: cookie.sameSite ?? 'Lax',
    ...(cookie.domain === undefined ? {} : { domain: cookie.domain }),
  };
  // Fail at creation on invalid names or prefix rules (`__Host-` with a domain...).
  serializeCookie(name, '', cookieOptions);
  const issue = (id: string, record: SessionRecord, at: number): string =>
    serializeCookie(name, id, { ...cookieOptions, maxAge: Math.max(0, Math.ceil((record.absoluteExpiresAt - at) / 1000)) });
  const clear = serializeCookie(name, '', { ...cookieOptions, maxAge: 0 });

  const handler: MiddlewareHandler<TDeps> = async (ctx, next) => {
    const context = ctx.runtime;
    const startedAt = now();
    const cookies: string[] = [];
    let id: string | undefined;
    let record: SessionRecord | undefined;
    let written = false;
    /** The session this request had until another one destroyed or rotated it. */
    let stale: { id: string; record: SessionRecord } | undefined;

    const raw = parseCookies(ctx.req.headers.get('cookie'))[name];
    if (raw !== undefined) {
      const found = ID.test(raw) ? await store.get(await storeKey(raw), context) : undefined;
      if (found !== undefined && found.expiresAt > startedAt && found.absoluteExpiresAt > startedAt) {
        id = raw;
        record = found;
      } else {
        if (found !== undefined) await store.delete(await storeKey(raw), context);
        cookies.push(clear);
      }
    }

    const save = async (nextId: string, nextRecord: SessionRecord): Promise<void> => {
      await store.set(await storeKey(nextId), nextRecord, context);
      id = nextId;
      record = nextRecord;
      written = true;
    };
    // The session was destroyed by another request while this one was running: stop using it. The cookie is left
    // alone: the browser may hold a newer one already (logout, then sign-in), and an unknown one is cleared on load.
    const lost = (): void => {
      if (id !== undefined && record !== undefined) stale = { id, record };
      id = undefined;
      record = undefined;
      written = true;
    };
    const drop = async (): Promise<void> => {
      const held = id !== undefined && record !== undefined ? { id, record } : stale;
      if (held !== undefined) {
        const key = await storeKey(held.id);
        // The key may be an old one by now: `destroy` also reaches the record that a rotation moved.
        if (typeof store.destroy === 'function') await store.destroy(key, held.record, context);
        else await store.delete(key, context);
      }
      stale = undefined;
      id = undefined;
      record = undefined;
      written = true;
    };
    const current = (action: string): { id: string; record: SessionRecord } => {
      if (id === undefined || record === undefined) throw new Error(`session: ${action}() needs an active session`);
      return { id, record };
    };

    const handle: SessionHandle<TData> = {
      get id() {
        return id;
      },
      get data() {
        // Records are only written by this middleware, always with `TData`.
        return record?.data as TData | undefined;
      },
      get userId() {
        return record?.userId;
      },
      async create(data, createOptions = {}) {
        await drop();
        const at = now();
        const absoluteExpiresAt = at + absolute;
        const fresh: SessionRecord = {
          data,
          ...(createOptions.userId === undefined ? {} : { userId: createOptions.userId }),
          createdAt: at,
          expiresAt: Math.min(at + idle, absoluteExpiresAt),
          absoluteExpiresAt,
          lineage: randomToken(),
        };
        const freshId = randomToken();
        await save(freshId, fresh);
        cookies.push(issue(freshId, fresh, at));
      },
      async update(data) {
        const active = current('update');
        const next: SessionRecord = { ...active.record, data };
        if (await renew(store, await storeKey(active.id), next, context)) {
          record = next;
          written = true;
        } else {
          lost();
        }
      },
      async rotate() {
        const active = current('rotate');
        const oldKey = await storeKey(active.id);
        const freshId = randomToken();
        const freshKey = await storeKey(freshId);
        const adopt = (moved: SessionRecord): void => {
          id = freshId;
          record = moved;
          written = true;
          cookies.push(issue(freshId, moved, now()));
        };
        if (typeof store.rotate === 'function') {
          const moved = await store.rotate(oldKey, freshKey, context);
          if (moved === undefined) lost();
          else adopt(moved);
          return;
        }
        const stored = await store.get(oldKey, context);
        if (stored === undefined) {
          lost();
          return;
        }
        // Another request may have updated the session since this one loaded it. After a write of this request its own
        // record is the newer one: an eventually consistent store may still answer with what was there before.
        const moved = written ? active.record : stored;
        await store.set(freshKey, moved, context);
        // A destroy that landed between the read and the write must not leave the copy alive.
        if ((await store.get(oldKey, context)) === undefined) {
          await store.delete(freshKey, context);
          lost();
          return;
        }
        await store.delete(oldKey, context);
        adopt(moved);
      },
      async destroy() {
        if (id === undefined && stale === undefined) return;
        await drop();
        cookies.push(clear);
      },
      async revokeAll() {
        const userId = record?.userId;
        if (userId === undefined) return 0;
        const count = await store.deleteByUser(userId, context);
        id = undefined;
        record = undefined;
        written = true;
        cookies.push(clear);
        return count;
      },
    };
    ctx.rawStore.set(SESSION, handle);

    const response = await next();
    // Sliding expiry: written again only when it moved by at least `touchInterval`.
    if (!written && id !== undefined && record !== undefined) {
      const expiresAt = Math.min(now() + idle, record.absoluteExpiresAt);
      if (expiresAt - record.expiresAt >= touchInterval) {
        if (await slide(store, await storeKey(id), expiresAt, context)) record = { ...record, expiresAt };
        else lost();
      }
    }
    return writeSetCookies(response, ctx.resHeaders, cookies);
  };

  const handleOf = (ctx: StoreHolder): SessionHandle<TData> => {
    const value = ctx.rawStore.get(SESSION);
    if (typeof value !== 'object' || value === null) throw new Error('session: register the session middleware before reading it');
    // Only this middleware stores the handle, typed with `TData`.
    return value as SessionHandle<TData>;
  };

  return Object.assign(handler, {
    get: handleOf,
    id: (ctx: StoreHolder) => (ctx.rawStore.has(SESSION) ? handleOf(ctx).id : undefined),
    revokeUser: async (userId: string, ctx?: { readonly runtime: StoreContext }) => store.deleteByUser(userId, ctx?.runtime),
  });
}

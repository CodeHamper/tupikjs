import { createTypedClient } from '@tupik/client';
import type { AppRoutes, ClientOptions, TypedClient } from '@tupik/client';
import { abortable } from './abort.js';
import { reportError, safely } from './report.js';
import type { TokenStore } from './token-store.js';

export interface SessionTokens {
  accessToken: string;
  /** Sent back to the server by `refresh`. */
  refreshToken?: string;
  /** Epoch ms at which the access token expires. With it, the token is renewed before the server refuses it. */
  expiresAt?: number;
}

/** `loading` until the stored session was read. The tokens are never part of the state, so they do not reach a render. */
export type SessionStatus = 'loading' | 'signed-out' | 'signed-in';

export interface SessionOptions {
  /** Root of the API. The access token goes only to requests of this origin. */
  baseUrl: string;
  store: TokenStore;
  /** Key of the session in the store. Default `tupik.session`. */
  key?: string;
  /** Default: the global `fetch`. */
  fetch?: typeof fetch;
  /**
   * Trades the refresh token for new tokens. Answer `null` when the server refuses it (the session ends), and throw when
   * there was no answer (the session stays, to try again later). One call runs at a time, whatever the number of
   * requests waiting for it. Call the API with a plain client here, not with `session.fetch`.
   */
  refresh?: (tokens: SessionTokens, signal: AbortSignal) => Promise<SessionTokens | null>;
  /** How long before `expiresAt` the token is renewed. Default 30000 ms. */
  refreshAheadMs?: number;
  /** Time a refresh may take. Default 15000 ms. */
  refreshTimeoutMs?: number;
  /** The answers that mean "this token is not accepted". Default: status 401. */
  isUnauthorized?: (response: Response) => boolean;
  /** Failures with no caller to receive them: storage that cannot be read, a refresh without an answer. Default: `reportError`. */
  onError?: (error: unknown) => void;
  /** Clock in epoch ms. Default `Date.now`. */
  now?: () => number;
}

export interface Session {
  readonly baseUrl: string;
  /** Current status; with `subscribe`, the two arguments of `useSyncExternalStore`. */
  readonly getStatus: () => SessionStatus;
  /** Calls `listener` after each change. Returns the function that removes it. */
  readonly subscribe: (listener: () => void) => () => void;
  /** Reads the stored session, once. Requests wait for it, so calling it early only saves time. */
  restore(): Promise<SessionStatus>;
  /** Stores the tokens the server gave after a sign-in. Rejects, with the status unchanged, when they cannot be stored. */
  signIn(tokens: SessionTokens): Promise<void>;
  /** Forgets the tokens at once, then deletes them from the device. Rejects when the deletion fails. */
  signOut(): Promise<void>;
  /** A token that has not expired, renewed if needed, or `undefined` when signed out. */
  accessToken(): Promise<string | undefined>;
  /** `authorization` header for a connection `fetch` does not make, such as a WebSocket. Empty when signed out. */
  headers(): Promise<Record<string, string>>;
  /** `fetch` with the access token. An unauthorized answer renews the token and repeats the request, once. */
  readonly fetch: typeof fetch;
}

/** `scheme://host[:port]` in lower case, without a default port; `undefined` for anything else. */
function originOf(url: string): string | undefined {
  const match = /^(https?):\/\/([^/?#]+)/i.exec(url);
  if (match === null) return undefined;
  const scheme = (match[1] as string).toLowerCase();
  const host = (match[2] as string).toLowerCase().replace(scheme === 'https' ? /:443$/ : /:80$/, '');
  return `${scheme}://${host}`;
}

function parseTokens(value: string): SessionTokens | undefined {
  let data: unknown;
  try { data = JSON.parse(value); } catch { return undefined; }
  if (typeof data !== 'object' || data === null) return undefined;
  const { accessToken, refreshToken, expiresAt } = data as Record<string, unknown>;
  if (typeof accessToken !== 'string' || accessToken === '') return undefined;
  return {
    accessToken,
    ...(typeof refreshToken === 'string' ? { refreshToken } : {}),
    ...(typeof expiresAt === 'number' ? { expiresAt } : {}),
  };
}

export function createSession(options: SessionOptions): Session {
  const { store } = options;
  const origin = originOf(options.baseUrl);
  if (origin === undefined) throw new TypeError(`baseUrl must be an absolute http(s) URL (got ${JSON.stringify(options.baseUrl)})`);
  const key = options.key ?? 'tupik.session';
  const now = options.now ?? Date.now;
  const refreshAheadMs = options.refreshAheadMs ?? 30_000;
  const isUnauthorized = options.isUnauthorized ?? ((response: Response) => response.status === 401);
  const listeners = new Set<() => void>();

  let status: SessionStatus = 'loading';
  let tokens: SessionTokens | undefined;
  /** Changes with each sign-in and sign-out: a read, a refresh or a request that started before one is of another session. */
  let generation = 0;
  /** The store still has to be read. Stays true after a failed read, so a later request tries again. */
  let unread = true;
  let reading: Promise<void> | undefined;
  let refreshing: Promise<void> | undefined;
  /** Last write to the store. Writes run one at a time, so the last call wins on the device too. */
  let lastWrite: Promise<void> = Promise.resolve();

  const report = (error: unknown): void => safely(() => (options.onError ?? reportError)(error));

  const publish = (next: SessionTokens | undefined): void => {
    tokens = next;
    const before = status;
    status = next === undefined ? 'signed-out' : 'signed-in';
    if (status !== before) for (const listener of [...listeners]) safely(listener);
  };

  const write = (operation: () => Promise<void>): Promise<void> => {
    const result = lastWrite.then(operation);
    lastWrite = result.catch(() => undefined);
    return result;
  };

  const read = async (): Promise<void> => {
    // A sign-in or sign-out under way decides what the store holds.
    await lastWrite;
    if (!unread) return;
    const started = generation;
    let stored: string | null;
    try {
      stored = await store.get(key);
    } catch (error) {
      if (started === generation) publish(undefined);
      return report(error);
    }
    if (started !== generation) return;
    unread = false;
    const found = stored === null ? undefined : parseTokens(stored);
    publish(found);
    // What cannot be parsed is of no use to anyone: do not leave it on the device.
    if (stored !== null && found === undefined) await write(() => store.delete(key)).catch(report);
  };
  const restore = async (): Promise<SessionStatus> => {
    if (unread) await (reading ??= read().finally(() => { reading = undefined; }));
    return status;
  };

  /** A new sign-in or sign-out: what started before it no longer applies. */
  const nextGeneration = (): number => {
    refreshing = undefined;
    return (generation += 1);
  };

  const signOut = async (): Promise<void> => {
    nextGeneration();
    unread = false;
    publish(undefined);
    await write(() => store.delete(key));
  };

  const runRefresh = async (current: SessionTokens): Promise<void> => {
    const started = generation;
    const timeout = new AbortController();
    const timer = setTimeout(() => timeout.abort(new Error('The session refresh timed out')), options.refreshTimeoutMs ?? 15_000);
    try {
      const next = await abortable((options.refresh as NonNullable<SessionOptions['refresh']>)({ ...current }, timeout.signal), timeout.signal);
      if (started !== generation) return;
      if (next === null) return await signOut();
      publish(next);
      // Looked at again when its turn comes: a sign-in may be ahead in the queue.
      await write(async () => {
        if (started === generation) await store.set(key, JSON.stringify(next));
      });
    } catch (error) {
      report(error);
    } finally {
      clearTimeout(timer);
    }
  };
  /** Never rejects: whoever waits looks at the tokens afterwards. */
  const refreshOnce = (current: SessionTokens): Promise<void> => {
    if (refreshing !== undefined) return refreshing;
    const mine = runRefresh(current).finally(() => {
      if (refreshing === mine) refreshing = undefined;
    });
    refreshing = mine;
    return mine;
  };

  /** The current tokens, after a renewal when they are about to expire. */
  const validTokens = async (): Promise<SessionTokens | undefined> => {
    await restore();
    if (tokens?.expiresAt !== undefined && options.refresh !== undefined && now() >= tokens.expiresAt - refreshAheadMs) {
      await refreshOnce(tokens);
    }
    return tokens;
  };

  /** After an unauthorized answer to a request that carried `used`: the token to repeat it with, if any. */
  const replaceToken = async (used: string, started: number): Promise<string | undefined> => {
    // The request of one user is never repeated as another.
    if (started !== generation) return undefined;
    // Another request may have renewed the token while this one was running.
    if (tokens?.accessToken !== used) return tokens?.accessToken;
    if (options.refresh === undefined) await signOut().catch(report);
    else await refreshOnce(tokens);
    return started !== generation || tokens?.accessToken === used ? undefined : tokens?.accessToken;
  };

  const sessionFetch: typeof fetch = async (input, init) => {
    const send = options.fetch ?? globalThis.fetch;
    // A token must not leave for another host, whatever URL a caller builds.
    if (originOf(input instanceof Request ? input.url : String(input)) !== origin) return send(input, init);
    const request = new Request(input, init);
    if (request.headers.has('authorization')) return send(request);
    // Not `request.signal`: a runtime may tie it to the request by a weak reference.
    const signal = init?.signal ?? (input instanceof Request ? input.signal : undefined);
    const started = generation;
    const used = (await abortable(validTokens(), signal))?.accessToken;
    if (used === undefined || started !== generation) return send(request);
    // Copied before the first send, which consumes the body.
    const again = request.clone();
    request.headers.set('authorization', `Bearer ${used}`);
    const response = await send(request);
    if (!isUnauthorized(response)) return response;
    const next = await abortable(replaceToken(used, started), signal);
    if (next === undefined) return response;
    await response.body?.cancel().catch(() => undefined);
    again.headers.set('authorization', `Bearer ${next}`);
    return send(again);
  };

  return {
    baseUrl: options.baseUrl,
    getStatus: () => status,
    subscribe(listener) {
      // One entry per call, so the same function subscribed twice needs two removals.
      const entry = (): void => listener();
      listeners.add(entry);
      return () => void listeners.delete(entry);
    },
    restore,
    async signIn(next) {
      const started = nextGeneration();
      try {
        await write(async () => {
          await store.set(key, JSON.stringify(next));
          // Inside the write, so the next one in the queue already sees the new session.
          if (started !== generation) return;
          nextGeneration();
          unread = false;
          publish({ ...next });
        });
      } catch (error) {
        // Leaves `loading`, if it was still there, with what the store has.
        await restore();
        throw error;
      }
    },
    signOut,
    accessToken: async () => (await validTokens())?.accessToken,
    async headers() {
      const token = (await validTokens())?.accessToken;
      return token === undefined ? {} : { authorization: `Bearer ${token}` };
    },
    fetch: sessionFetch,
  };
}

/** The typed client of `@tupik/client` over a session: `createSessionClient<typeof app>(session)`. */
export function createSessionClient<TApp>(session: Session, options: Omit<ClientOptions, 'baseUrl' | 'fetch'> = {}): TypedClient<AppRoutes<TApp>> {
  return createTypedClient<TApp>({ timeout: 30_000, ...options, baseUrl: session.baseUrl, fetch: session.fetch });
}

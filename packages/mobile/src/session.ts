import { createTypedClient } from '@tupik/client';
import type { AppRoutes, ClientOptions, TypedClient } from '@tupik/client';
import { abortable } from './abort.js';
import { reportError, safely } from './report.js';
import type { TokenStore } from './token-store.js';

export interface SessionTokens {
  accessToken: string;
  /** Sent back to the server by `refresh`. A renewal that brings none keeps the one the session has. */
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
   * requests waiting for it. Call the API with a plain client here, not with `session.fetch`. Tokens without a
   * `refreshToken` keep the current one, for a server that does not rotate it.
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
  /**
   * A token that has not expired, renewed if needed, or `undefined` when signed out. When it expired and the renewal gets
   * no answer, it rejects with the error of `refresh`: the session goes on, to try again later. Without `refresh`, the
   * token as it is.
   */
  accessToken(): Promise<string | undefined>;
  /**
   * `authorization` header for a connection `fetch` does not make, such as a WebSocket. Empty when signed out. Rejects as
   * `accessToken` does.
   */
  headers(): Promise<Record<string, string>>;
  /**
   * `fetch` with the access token. An unauthorized answer renews the token and repeats the request, once. When the
   * renewal gets no answer, it rejects with the error of `refresh`: the session goes on, and the request can be tried
   * again. An unauthorized answer that reaches the caller is therefore final.
   */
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

/** A refresh without an answer: the tokens may still be good, so this is not a refusal. */
interface RefreshFailure { readonly error: unknown }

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
  /** Changes when a session begins or ends: a read, a refresh or a request that started before that is of another session. */
  let generation = 0;
  /** Calls to `signOut`: one that comes during a sign-in wins over it. */
  let signOuts = 0;
  /** The store still has to be read. Stays true after a failed read, so a later request tries again. */
  let unread = true;
  let reading: Promise<void> | undefined;
  let refreshing: Promise<RefreshFailure | undefined> | undefined;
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
    if (stored !== null && found === undefined) {
      await write(async () => {
        // A sign-in may have been ahead in the queue.
        if (started === generation) await store.delete(key);
      }).catch(report);
    }
  };
  const restore = async (): Promise<SessionStatus> => {
    if (unread) await (reading ??= read().finally(() => { reading = undefined; }));
    return status;
  };

  /** A session began or ended: what started before no longer applies. */
  const nextGeneration = (): number => {
    refreshing = undefined;
    return (generation += 1);
  };

  const forget = (): number => {
    const ended = nextGeneration();
    unread = false;
    publish(undefined);
    return ended;
  };

  const signOut = async (): Promise<void> => {
    signOuts += 1;
    forget();
    await write(() => store.delete(key));
  };

  /** The server refused the session. Unlike `signOut`, it leaves alone a sign-in that is under way. */
  const expire = async (): Promise<void> => {
    const ended = forget();
    await write(async () => {
      if (ended === generation) await store.delete(key);
    });
  };

  const runRefresh = async (current: SessionTokens): Promise<RefreshFailure | undefined> => {
    const started = generation;
    const timeout = new AbortController();
    const timer = setTimeout(() => timeout.abort(new Error('The session refresh timed out')), options.refreshTimeoutMs ?? 15_000);
    let answer: SessionTokens | null;
    try {
      answer = await abortable((options.refresh as NonNullable<SessionOptions['refresh']>)({ ...current }, timeout.signal), timeout.signal);
    } catch (error) {
      report(error);
      return { error };
    } finally {
      clearTimeout(timer);
    }
    if (started !== generation) return undefined;
    try {
      if (answer === null) {
        await expire();
        return undefined;
      }
      const refreshToken = answer.refreshToken ?? current.refreshToken;
      const next: SessionTokens = { ...answer, ...(refreshToken === undefined ? {} : { refreshToken }) };
      publish(next);
      // Looked at again when its turn comes: a sign-in may be ahead in the queue.
      await write(async () => {
        if (started === generation) await store.set(key, JSON.stringify(next));
      });
    } catch (error) {
      // Only the device was not updated: the session in memory is already right.
      report(error);
    }
    return undefined;
  };
  /** Never rejects: whoever waits looks at the tokens afterwards, and at the failure when there was no answer. */
  const refreshOnce = (current: SessionTokens): Promise<RefreshFailure | undefined> => {
    if (refreshing !== undefined) return refreshing;
    const mine = runRefresh(current).finally(() => {
      if (refreshing === mine) refreshing = undefined;
    });
    refreshing = mine;
    return mine;
  };

  /** Whether the current token expires within `aheadMs`. */
  const expiresIn = (aheadMs: number): boolean => tokens?.expiresAt !== undefined && now() >= tokens.expiresAt - aheadMs;

  /** Reads the session and renews a token that is about to expire. Gives the failure when the renewal got no answer. */
  const renewAhead = async (): Promise<RefreshFailure | undefined> => {
    await restore();
    if (tokens === undefined || options.refresh === undefined || !expiresIn(refreshAheadMs)) return undefined;
    return refreshOnce(tokens);
  };

  /** For a connection the session does not see the answer of: an expired token there could not be replaced afterwards. */
  const accessToken = async (): Promise<string | undefined> => {
    const failure = await renewAhead();
    // Looked at now: the token may have expired during the renewal, or a sign-in may have brought another.
    if (failure !== undefined && expiresIn(0)) throw failure.error;
    return tokens?.accessToken;
  };

  /**
   * After an unauthorized answer to a request that carried `used`: the token to repeat it with, or `undefined` when the
   * answer is final. Rejects when the renewal got no answer.
   */
  const replaceToken = async (used: string, started: number): Promise<string | undefined> => {
    // The request of one user is never repeated as another.
    if (started !== generation) return undefined;
    // Another request may have renewed the token while this one was running.
    if (tokens?.accessToken !== used) return tokens?.accessToken;
    let failure: RefreshFailure | undefined;
    if (options.refresh === undefined) await expire().catch(report);
    else failure = await refreshOnce(tokens);
    if (started !== generation) return undefined;
    if (tokens?.accessToken !== used) return tokens?.accessToken;
    if (failure !== undefined) throw failure.error;
    return undefined;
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
    // Whatever the renewal gave: the server has the last word on the token, and `replaceToken` deals with its refusal.
    await abortable(renewAhead(), signal);
    const used = tokens?.accessToken;
    if (used === undefined || started !== generation) return send(request);
    // Copied before the first send, which consumes the body.
    const again = request.clone();
    request.headers.set('authorization', `Bearer ${used}`);
    const response = await send(request);
    if (!isUnauthorized(response)) return response;
    const discard = async (): Promise<void> => response.body?.cancel().catch(() => undefined);
    const next = await abortable(replaceToken(used, started), signal).catch(async (error: unknown) => {
      await discard();
      throw error;
    });
    if (next === undefined) return response;
    await discard();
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
      const started = signOuts;
      try {
        await write(async () => {
          await store.set(key, JSON.stringify(next));
          if (started !== signOuts) return;
          // Only now that it is stored: until here the session before goes on, and so does a refresh of it. And inside the
          // write, so the next one in the queue already sees the new session.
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
    accessToken,
    async headers() {
      const token = await accessToken();
      return token === undefined ? {} : { authorization: `Bearer ${token}` };
    },
    fetch: sessionFetch,
  };
}

/** The typed client of `@tupik/client` over a session: `createSessionClient<typeof app>(session)`. */
export function createSessionClient<TApp>(session: Session, options: Omit<ClientOptions, 'baseUrl' | 'fetch'> = {}): TypedClient<AppRoutes<TApp>> {
  return createTypedClient<TApp>({ timeout: 30_000, ...options, baseUrl: session.baseUrl, fetch: session.fetch });
}

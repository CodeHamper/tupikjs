import { RouteFailure } from './catalog.js';
import { parseCookies, serializeCookie } from './cookies.js';
import type { CookieOptions } from './cookies.js';
import type { ResponseShaper } from './data-classes.js';
import { DEFER_BODY, OWN_HEADERS, OWN_STATUS, ROUTE_META, SHAPE_RESPONSE } from './internal.js';
import type { DeferrableBody, ResponseDraft, ShapeableResponse } from './internal.js';
import { acceptsLightResponse, createLightResponse, lightStatus } from './light-response.js';
import type { RedirectStatus, RequestLike, RuntimeBindings, TupikContext } from './types.js';

type InputShape = {
  body?: unknown;
  query?: unknown;
  params?: unknown;
  headers?: unknown;
};

export interface ContextInit<TDeps extends Record<string, unknown> = Record<string, unknown>> {
  req: Request | RequestLike;
  deps: TDeps;
  params?: Record<string, string>;
  query?: Record<string, string | string[]>;
  headers?: Record<string, string>;
  body?: unknown;
  runtime?: RuntimeBindings;
  /** The app's `authenticate`, run by `ctx.getPrincipal()`. */
  authenticate?: ((ctx: never) => unknown) | undefined;
}

const NO_RUNTIME: RuntimeBindings = Object.freeze({ env: undefined, executionCtx: undefined });

function parseQuery(url: string): Record<string, string | string[]> {
  const query: Record<string, string | string[]> = Object.create(null) as Record<string, string | string[]>;
  // Only the text between `?` and `#`: half the cost of `new URL(url).searchParams`, and the same decoding.
  // A `?` after the `#` belongs to the fragment, so it is no query.
  const hash = url.indexOf('#');
  const end = hash === -1 ? url.length : hash;
  const start = url.indexOf('?');
  if (start === -1 || start > end) return query;
  const searchParams = new URLSearchParams(url.slice(start + 1, end));

  for (const [key, value] of searchParams) {
    const current = query[key];
    if (current === undefined) {
      query[key] = value;
    } else if (Array.isArray(current)) {
      current.push(value);
    } else {
      query[key] = [current, value];
    }
  }

  return query;
}

function parseHeaders(req: Request | RequestLike): Record<string, string> {
  const headers: Record<string, string> = Object.create(null) as Record<string, string>;

  req.headers.forEach((value, key) => {
    headers[key] = value;
  });

  return headers;
}

/**
 * Read view of a header record whose missing keys are looked up lowercased, so
 * a headers schema can declare `X-Api-Key` although requests carry lowercase
 * names. Used by the engine before validating `schema.headers`.
 */
export function caseInsensitiveHeaders<T>(headers: T): T {
  if (typeof headers !== 'object' || headers === null) return headers;
  return new Proxy(headers, {
    get: (target, key, receiver) =>
      typeof key === 'string' && !Reflect.has(target, key)
        ? Reflect.get(target, key.toLowerCase(), receiver)
        : Reflect.get(target, key, receiver),
    has: (target, key) => Reflect.has(target, key) || (typeof key === 'string' && Reflect.has(target, key.toLowerCase())),
  });
}

/**
 * Request context. Lazy inputs live behind prototype accessors (no per-request
 * `defineProperty`): `query`/`headers` are parsed on first read and cached;
 * `body` runs the loader the engine installs via `DEFER_BODY` on first read.
 * Assigning any of them replaces the cached value. Response helpers stay own
 * arrow-function properties so `const { json } = ctx` keeps working.
 *
 * Note: as accessors, `body`/`query`/`headers`/`resHeaders`/`rawStore` are not own enumerable keys
 * (`{ ...ctx }` omits them; the last two are created on first read); reading or destructuring them works as before.
 */
class Context<TDeps extends Record<string, unknown>, TInput extends InputShape>
  implements TupikContext<TDeps, TInput>, DeferrableBody, ResponseDraft, ShapeableResponse
{
  req: Request;
  deps: TDeps;
  params: TInput['params'];
  runtime: RuntimeBindings;
  /** Set by the access guard; `null` until (and unless) `authenticate` ran. */
  principal: unknown = null;
  [SHAPE_RESPONSE]: ResponseShaper | undefined = undefined;
  [ROUTE_META]: unknown = undefined;
  #cookies: Record<string, string> | undefined = undefined;
  /** `undefined` until `status()` is called (200 for bodies, 204 for `undefined`). */
  #statusCode: number | undefined = undefined;
  /** Created on first use: most responses never set a custom header. */
  #resHeaders: Headers | undefined = undefined;
  #rawStore: Map<string, unknown> | undefined = undefined;
  #query: unknown;
  #queryReady: boolean;
  #headers: unknown;
  #headersReady: boolean;
  #body: unknown;
  #loadBody: (() => unknown) | undefined = undefined;
  readonly #authenticate: ((ctx: this) => unknown) | undefined;
  #principal: Promise<never> | undefined = undefined;

  constructor(init: ContextInit<TDeps>) {
    // A `RequestLike` comes from a runtime driver (`@tupik/node`) whose class
    // mirrors the `Request` members handlers use (method, url, headers, body,
    // signal, text/json/arrayBuffer/clone...); `ctx.req` keeps the `Request`
    // type so existing handler code stays source-compatible.
    this.req = init.req as Request;
    this.deps = init.deps;
    // The schema layer validates and narrows these values before the handler
    // runs; the factory only carries them through the request, hence the
    // `TInput[...]` casts.
    this.params = (init.params ?? {}) as TInput['params'];
    this.runtime = init.runtime ?? NO_RUNTIME;
    this.#query = init.query;
    this.#queryReady = init.query !== undefined;
    this.#headers = init.headers;
    this.#headersReady = init.headers !== undefined;
    this.#body = init.body;
    // `authenticate` receives the engine context, like a handler.
    this.#authenticate = init.authenticate as ((ctx: this) => unknown) | undefined;
  }

  /** The principal is typed by `TupikRegister`; the engine only carries it. */
  getPrincipal(): Promise<never> {
    return (this.#principal ??= (async () => ((await this.#authenticate?.(this)) ?? null) as never)());
  }

  get resHeaders(): Headers {
    let headers = this.#resHeaders;
    if (headers === undefined) {
      headers = new Headers();
      this.#resHeaders = headers;
    }
    return headers;
  }

  set resHeaders(value: Headers) {
    this.#resHeaders = value;
  }

  get rawStore(): Map<string, unknown> {
    let store = this.#rawStore;
    if (store === undefined) {
      store = new Map<string, unknown>();
      this.#rawStore = store;
    }
    return store;
  }

  set rawStore(value: Map<string, unknown>) {
    this.#rawStore = value;
  }

  get query(): TInput['query'] {
    if (!this.#queryReady) {
      this.#query = parseQuery(this.req.url);
      this.#queryReady = true;
    }
    return this.#query as TInput['query'];
  }

  set query(value: TInput['query']) {
    this.#query = value;
    this.#queryReady = true;
  }

  get headers(): TInput['headers'] {
    if (!this.#headersReady) {
      this.#headers = parseHeaders(this.req);
      this.#headersReady = true;
    }
    return this.#headers as TInput['headers'];
  }

  set headers(value: TInput['headers']) {
    this.#headers = value;
    this.#headersReady = true;
  }

  get body(): TInput['body'] {
    const load = this.#loadBody;
    if (load !== undefined) {
      // A throwing loader (invalid JSON) stays installed: every read rethrows.
      this.#body = load();
      this.#loadBody = undefined;
    }
    return this.#body as TInput['body'];
  }

  set body(value: TInput['body']) {
    this.#loadBody = undefined;
    this.#body = value;
  }

  [DEFER_BODY](load: () => unknown): void {
    this.#loadBody = load;
  }

  get [OWN_STATUS](): number | undefined {
    return this.#statusCode;
  }

  get [OWN_HEADERS](): Headers | undefined {
    return this.#resHeaders;
  }

  status = (code: number): this => {
    this.#statusCode = code;
    return this;
  };

  header = (name: string, value: string): this => {
    this.resHeaders.set(name, value);
    return this;
  };

  setHeaders = (values: Record<string, string>): this => {
    for (const [name, value] of Object.entries(values)) {
      this.resHeaders.set(name, value);
    }
    return this;
  };

  json = (data: unknown, contentType?: string): Response => {
    const shape = this[SHAPE_RESPONSE];
    const value = shape === undefined ? data : shape(data, this.#statusCode ?? 200);
    return this.#respond(JSON.stringify(value), 'application/json; charset=utf-8', contentType);
  };

  text = (data: string): Response => this.#respond(data, 'text/plain; charset=utf-8');

  html = (data: string): Response => this.#respond(data, 'text/html; charset=utf-8');

  stream = (readable: ReadableStream): Response => {
    const own = this.#resHeaders;
    return new Response(readable, { status: this.#statusCode ?? 200, headers: own === undefined ? {} : new Headers(own) });
  };

  redirect = (url: string, status: RedirectStatus = 302): Response => {
    const headers = new Headers(this.#resHeaders);
    headers.set('location', safeRedirectUrl(url));
    return new Response(null, { status, headers });
  };

  cookie = (name: string): string | undefined => {
    this.#cookies ??= parseCookies(this.req.headers.get('cookie'));
    return Object.hasOwn(this.#cookies, name) ? this.#cookies[name] : undefined;
  };

  setCookie = (name: string, value: string, options?: CookieOptions): this => {
    this.resHeaders.append('set-cookie', serializeCookie(name, value, options));
    return this;
  };

  fail = (code: string, detail?: string): never => {
    throw new RouteFailure(code, detail);
  };

  /** `explicit` wins over the `content-type` of the draft; without either, `contentType`. */
  #respond(data: string, contentType: string, explicit?: string): Response {
    const status = this.#statusCode ?? 200;
    const own = this.#resHeaders;
    // A driver writes a light response as is, so a type the caller gave goes through `Headers`, which checks it.
    if (own === undefined && explicit === undefined) {
      // No custom header: skip copying a `Headers`, and let a driver that
      // understands light responses write the body without a native Response.
      if (lightStatus(status) && acceptsLightResponse(this.req)) {
        return createLightResponse({ status, body: data, contentType });
      }
      return new Response(data, { status, headers: { 'content-type': contentType } });
    }
    const headers = new Headers(own);
    if (explicit !== undefined || !headers.has('content-type')) headers.set('content-type', explicit ?? contentType);
    return new Response(data, { status, headers });
  }
}

/** Characters that let a URL escape its origin or the header (`/\\host`, CR/LF, controls). */
const UNSAFE_REDIRECT = /[\\\u0000-\u001f\u007f]/;

/**
 * `url` when it is a same-origin path (`/x`, not `//host`) or an absolute
 * http(s) URL; throws otherwise (`javascript:`, `data:`, protocol-relative).
 * Any external host passes on purpose: callers validate user-supplied targets
 * (open redirect, see `TupikContext.redirect`).
 */
function safeRedirectUrl(url: string): string {
  const relative = url.startsWith('/') && !url.startsWith('//');
  const absolute = /^https?:\/\//i.test(url);
  if ((relative || absolute) && !UNSAFE_REDIRECT.test(url)) return url;
  throw new TypeError(
    `ctx.redirect: refusing ${JSON.stringify(url)}; use a path that starts with a single "/" or an absolute http(s) URL`,
  );
}

export function createContext<
  TDeps extends Record<string, unknown> = Record<string, unknown>,
  TInput extends InputShape = Record<string, unknown>,
>(init: ContextInit<TDeps>): TupikContext<TDeps, TInput> {
  return new Context<TDeps, TInput>(init);
}

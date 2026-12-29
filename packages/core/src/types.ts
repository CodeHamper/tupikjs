import type { Access } from './access.js';
import type { CookieOptions } from './cookies.js';
import type { DeclaredRouteMeta, RouteMeta } from './meta.js';

export type HTTPMethod = 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH' | 'HEAD' | 'OPTIONS';

export interface StandardSchemaV1<Input = unknown, Output = unknown> {
  readonly '~standard': {
    readonly version: 1;
    readonly vendor: string;
    readonly validate: (value: unknown) => Promise<StandardSchemaV1.Result<Output>> | StandardSchemaV1.Result<Output>;
  };
}

export namespace StandardSchemaV1 {
  export type Result<Output> = Success<Output> | Failure;
  export interface Success<Output> { readonly value: Output; readonly issues?: undefined; }
  export interface Issue { readonly message: string; readonly path?: ReadonlyArray<PropertyKey | { readonly key: PropertyKey }> | undefined; }
  export interface Failure { readonly issues: ReadonlyArray<Issue>; }
}

export interface RouteSchema {
  body?: StandardSchemaV1;
  query?: StandardSchemaV1;
  params?: StandardSchemaV1;
  headers?: StandardSchemaV1;
  response?: Record<number, StandardSchemaV1>;
}

/**
 * Minimal structural shape of a platform execution context, e.g. the
 * Cloudflare Workers `ExecutionContext` (`waitUntil`, `passThroughOnException`).
 */
export interface ExecutionContextLike {
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException?(): void;
}

/**
 * Platform bindings forwarded by runtime adapters (`@tupik/edge`): `env` holds
 * Worker bindings (KV, D1, secrets) and `executionCtx` the platform context.
 * Both stay `undefined` on runtimes that do not provide them (Node, Bun).
 */
export interface RuntimeBindings<TEnv = unknown> {
  readonly env: TEnv | undefined;
  readonly executionCtx: ExecutionContextLike | undefined;
}

/**
 * Read-only header surface the engine needs from a request. A `Headers`
 * instance satisfies it, as does a runtime driver's lazy view over raw headers.
 */
export interface RequestHeadersLike {
  get(name: string): string | null;
  has(name: string): boolean;
  forEach(callback: (value: string, key: string) => void): void;
}

/**
 * Minimal request surface accepted by `TupikApp.fetch` in addition to the
 * native `Request`. Runtime drivers (e.g. `@tupik/node`) pass lightweight
 * implementations to skip building a native `Request` per call. Handlers still
 * see `ctx.req` typed as `Request`: drivers that pass a `RequestLike` must
 * mirror the rest of the `Request` surface handlers rely on.
 */
export interface RequestLike {
  readonly method: string;
  readonly url: string;
  readonly headers: Headers | RequestHeadersLike;
  readonly body: ReadableStream<Uint8Array> | null;
  text(): Promise<string>;
  json(): Promise<unknown>;
  clone(): RequestLike;
}

/**
 * Declaration-merging hook for app-wide types. Declare the principal once and
 * every module types `ctx.principal` with it:
 *
 * ```ts
 * declare module '@tupik/core' {
 *   interface TupikRegister { principal: User }
 * }
 * ```
 */
export interface TupikRegister {}

/** Principal type declared through `TupikRegister` (`unknown` when none). */
export type RegisteredPrincipal = TupikRegister extends { readonly principal: infer TPrincipal } ? TPrincipal : unknown;

export type RedirectStatus = 301 | 302 | 303 | 307 | 308;

export interface TupikContext<
  TDeps extends Record<string, unknown> = Record<string, unknown>,
  TInput extends { body?: unknown; query?: unknown; params?: unknown; headers?: unknown } = Record<string, unknown>,
  TPrincipal = unknown,
  TErrorCode extends string = string,
> {
  req: Request;
  resHeaders: Headers;
  status: (code: number) => TupikContext<TDeps, TInput, TPrincipal, TErrorCode>;
  header: (name: string, value: string) => TupikContext<TDeps, TInput, TPrincipal, TErrorCode>;
  setHeaders: (headers: Record<string, string>) => TupikContext<TDeps, TInput, TPrincipal, TErrorCode>;
  /**
   * JSON response, shaped by the route's response schema. `contentType` replaces `application/json; charset=utf-8`.
   * With `ctx.status(204 | 205 | 304)`, this and `text`/`html`/`stream` send no body and no content type.
   */
  json: (data: unknown, contentType?: string) => Response;
  text: (data: string) => Response;
  html: (data: string) => Response;
  stream: (readable: ReadableStream) => Response;
  /**
   * Redirect to a relative path (`/login`) or an absolute http(s) URL; anything else (`//host`, `javascript:`,
   * a backslash, CR/LF or another control character) throws a `TypeError` and sets no `Location`.
   * Any external http(s) host is accepted: passing user input (`?next=`) as is gives an open
   * redirect. Check it against an allowlist, or only accept paths that start with a single `/`.
   */
  redirect: (url: string, status?: RedirectStatus) => Response;
  /** Request cookie value (percent-decoded), `undefined` when absent. */
  cookie: (name: string) => string | undefined;
  /** Appends a `Set-Cookie` header; secure by default (see `serializeCookie`). */
  setCookie: (name: string, value: string, options?: CookieOptions) => TupikContext<TDeps, TInput, TPrincipal, TErrorCode>;
  /**
   * Ends the request with the route's declared error `code` as
   * `application/problem+json` (throws; `return ctx.fail(...)` reads well).
   * Method syntax on purpose: a handler written for any context still fits a
   * route whose `errors` narrow the codes.
   */
  fail(code: TErrorCode, detail?: string): never;
  /**
   * Authenticated principal from `createApp({ authenticate })`. Typed by the
   * route's `access`: `null` on public routes, possibly `null` with
   * `auth: 'optional'`, always set otherwise.
   */
  readonly principal: TPrincipal;
  /**
   * Runs `createApp({ authenticate })` on demand (once per request, cached) and
   * resolves the principal or `null`, so middleware (rate limit, idempotency,
   * tenant) can key on it before `access`. It does not set `ctx.principal`.
   */
  getPrincipal(): Promise<RegisteredPrincipal | null>;
  deps: TDeps;
  body: TInput['body'];
  query: TInput['query'];
  params: TInput['params'];
  headers: TInput['headers'];
  rawStore: Map<string, unknown>;
  /** Platform bindings (env, waitUntil). Extension to the normative contract. */
  runtime: RuntimeBindings;
}

export type InferOutput<T extends StandardSchemaV1> = T extends StandardSchemaV1<unknown, infer O> ? O : never;

/** Values a handler may return; non-`Response` values are serialized via `ctx`. */
export type HandlerResult = Response | object | string | void;

/** Input shape a handler sees once the route schema validated the request. */
export type RouteInput<TSchema extends RouteSchema> = {
  body: TSchema['body'] extends StandardSchemaV1 ? InferOutput<TSchema['body']> : unknown;
  query: TSchema['query'] extends StandardSchemaV1 ? InferOutput<TSchema['query']> : Record<string, string | string[]>;
  params: TSchema['params'] extends StandardSchemaV1 ? InferOutput<TSchema['params']> : Record<string, string>;
  headers: TSchema['headers'] extends StandardSchemaV1 ? InferOutput<TSchema['headers']> : Record<string, string>;
};

/**
 * Route handler. `TResult` is inferred from the handler's return type so the
 * typed RPC client (`@tupik/client`) can derive the response shape; it defaults
 * to `HandlerResult`, which keeps the original contract. `TPrincipal` and
 * `TErrorCode` type `ctx.principal` and `ctx.fail` from the route's `access`
 * and `errors`.
 */
export type Handler<
  TDeps extends Record<string, unknown>,
  TSchema extends RouteSchema,
  TResult extends HandlerResult = HandlerResult,
  TPrincipal = unknown,
  TErrorCode extends string = string,
> = (ctx: TupikContext<TDeps, RouteInput<TSchema>, TPrincipal, TErrorCode>) => Promise<TResult> | TResult;

/** Static facts a middleware declares about itself, merged into `RouteMeta.tags`. */
export interface MiddlewareMeta {
  readonly tags?: readonly string[];
}

export type MiddlewareHandler<TDeps extends Record<string, unknown>> = ((
  ctx: TupikContext<TDeps, Record<string, unknown>>,
  next: () => Promise<Response | void>
) => Promise<Response | void>) & { readonly meta?: MiddlewareMeta };

export interface RouteContract<TDeps extends Record<string, unknown> = Record<string, unknown>> {
  method: HTTPMethod;
  path: string;
  schema?: RouteSchema;
  /** Largest JSON body in bytes; `undefined` takes the limit of the app. */
  bodyLimit?: number | undefined;
  middlewares: MiddlewareHandler<TDeps>[];
  handler: Handler<TDeps, RouteSchema>;
  /** Access rule as declared (route or module default); `undefined` is rejected by `register`. */
  access: Access | undefined;
  /** Declared facts; `access`/`auth` stay `undefined` until an access rule is present. */
  readonly meta: DeclaredRouteMeta;
}

export interface CompiledRoute<TDeps extends Record<string, unknown> = Record<string, unknown>> {
  method: HTTPMethod;
  path: string;
  pipeline: (ctx: TupikContext<TDeps, Record<string, unknown>>) => Promise<Response>;
  schema?: RouteSchema;
  readonly meta: RouteMeta;
}

/**
 * Type-level description of one registered route. Accumulated by
 * `ModuleBuilder`/`TupikApp` (phantom `~routes` member) and consumed by the
 * typed client. It never exists at runtime.
 */
export interface RouteTypeInfo<
  TMethod extends HTTPMethod = HTTPMethod,
  TPath extends string = string,
  TSchema extends RouteSchema = RouteSchema,
  TOutput = unknown,
  TErrors = never,
> {
  readonly method: TMethod;
  readonly path: TPath;
  readonly schema: TSchema;
  readonly output: TOutput;
  /** Union of the `ErrorDefinition`s the route declares in `errors`. */
  readonly errors: TErrors;
}

/** Mirrors the runtime prefix normalization of `createModule`. */
export type NormalizePrefix<TPrefix extends string> = string extends TPrefix
  ? string
  : TPrefix extends '' | '/'
    ? ''
    : TPrefix extends `${infer Head}/`
      ? Head
      : TPrefix;

/** Mirrors the runtime path resolution of `ModuleBuilder`. */
export type JoinPath<TPrefix extends string, TPath extends string> = TPath extends '/'
  ? TPrefix extends ''
    ? '/'
    : TPrefix
  : `${TPrefix}${TPath}`;

type SuccessSchema<TSchema extends RouteSchema> = TSchema['response'] extends infer TResponse
  ? TResponse extends { 200: infer S extends StandardSchemaV1 }
    ? S
    : TResponse extends { 201: infer S extends StandardSchemaV1 }
      ? S
      : never
  : never;

/**
 * Type-cost note: most handlers return a plain object literal, which is its own
 * output. One check answers that case (an object literal fits an index
 * signature, an interface such as `Response` does not; `never` and `any` have
 * every key, so `'then'` sends them down the general path too). Everything
 * else takes the general path: `Awaited` once, then `Response` and `void`.
 */
type HandlerOutput<TResult> = [TResult] extends [PlainOutput]
  ? 'then' extends keyof TResult
    ? AwaitedOutput<Awaited<TResult>>
    : TResult
  : AwaitedOutput<Awaited<TResult>>;

type PlainOutput = { readonly then?: undefined; readonly [key: string]: unknown };

type AwaitedOutput<TOutput> = [Extract<TOutput, Response>] extends [never]
  ? [TOutput] extends [void]
    ? undefined
    : TOutput
  : unknown;

/**
 * Output type of a Standard Schema, preferring the spec's type-only
 * `~standard.types.output` (exposed by Zod, Valibot, ArkType) and falling back
 * to the `validate` result type for schemas that do not declare it.
 */
export type InferSchemaOutput<T extends StandardSchemaV1> = T extends {
  readonly '~standard': { readonly types?: infer TTypes };
}
  ? NonNullable<TTypes> extends { readonly output: infer TOutput }
    ? TOutput
    : InferOutput<T>
  : InferOutput<T>;

/**
 * Response type of a route: the 200/201 `schema.response` output when declared,
 * otherwise the handler's (awaited) return type. A handler that returns a raw
 * `Response` yields `unknown`, because its body is opaque to the type system.
 */
export type InferRouteOutput<TSchema extends RouteSchema, TResult> = [SuccessSchema<TSchema>] extends [never]
  ? HandlerOutput<TResult>
  : InferSchemaOutput<SuccessSchema<TSchema>>;

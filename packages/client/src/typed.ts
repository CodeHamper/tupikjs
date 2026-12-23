import type { HTTPMethod, InferOutput, StandardSchemaV1 } from '@tupik/core';
import { TupikClient } from './client.js';
import type { ClientOptions, ClientResult, FetchControls, QueryValue, RequestOptions } from './client.js';

/**
 * Route type union carried by a `TupikApp` (its phantom `~routes` member).
 * Read by indexed access rather than `infer`: inferring from the optional
 * member re-instantiates every route of the union (a second O(N) walk).
 */
export type AppRoutes<TApp> = TApp extends { readonly '~routes'?: unknown } ? DefinedRoutes<TApp['~routes']> : never;

/** `unknown` stays `unknown` (a type without `~routes`), as the `infer` form gave. */
type DefinedRoutes<TRoutes> = unknown extends TRoutes ? TRoutes : NonNullable<TRoutes>;

/** Standard Schema input type (`~standard.types.input`), falling back to the output type. */
export type InferInput<TSchema extends StandardSchemaV1> = TSchema extends {
  readonly '~standard': { readonly types?: infer TTypes };
}
  ? NonNullable<TTypes> extends { readonly input: infer TInput }
    ? TInput
    : InferOutput<TSchema>
  : InferOutput<TSchema>;

/**
 * Routes keyed by `` `${method} ${path}` `` (e.g. `'GET /users/:id'`), built once per
 * app type. Keys are unique: registering the same method + path twice already
 * throws at runtime. The typed client itself uses {@link MethodRoutes} (one
 * path-keyed map per method), which is cheaper to resolve than filtering these keys.
 */
export type RouteMap<TApp> = RouteMapOf<AppRoutes<TApp>>;

type RouteMapOf<TRoutes> = {
  [TRoute in TRoutes as TRoute extends {
    readonly method: infer TMethod extends string;
    readonly path: infer TPath extends string;
  }
    ? `${TMethod} ${TPath}`
    : never]: TRoute;
};

/**
 * Routes of the union `TRoutes` registered for `TMethod`, keyed by path, e.g.
 * `MethodRoutes<AppRoutes<typeof app>, 'GET'>['/users/:id']`. Built once per app
 * type and method (lazily, only for methods the code calls): the typed call's
 * path union is `keyof` this map and its route is a single indexed access, so
 * the client's type cost stays linear in the number of routes.
 */
export type MethodRoutes<TRoutes, TMethod extends HTTPMethod> = {
  [TRoute in TRoutes as TRoute extends { readonly method: TMethod; readonly path: infer TPath extends string }
    ? TPath
    : never]: TRoute;
};

/**
 * Same map as {@link MethodRoutes}, built from a union already filtered by
 * method (`Extract<TRoutes, { readonly method: M }>`). Used by the typed client
 * for type cost: each typed call re-instantiates its map's type arguments, so a
 * map over one method's routes (no `MethodRoutes` alias carrying the whole
 * union) keeps that per-call walk to the routes of the method being called.
 */
type PathRoutes<TRoutes> = {
  [TRoute in TRoutes as TRoute extends { readonly path: infer TPath extends string } ? TPath : never]: TRoute;
};

/** `'/users/:id/*rest'` → `{ id: string; rest: string }`. */
export type PathParams<TPath extends string> = TPath extends `${string}:${infer TName}/${infer TRest}`
  ? { [K in TName]: string } & PathParams<`/${TRest}`>
  : TPath extends `${string}:${infer TName}`
    ? { [K in TName]: string }
    : TPath extends `${string}*${infer TWildcard}`
      ? { [K in TWildcard extends '' ? '*' : TWildcard]: string }
      : unknown;

type Simplify<T> = { [K in keyof T]: T[K] };

type SchemaOf<TRoute, TField extends 'body' | 'query' | 'params'> = TRoute extends {
  readonly schema: infer TSchema;
}
  ? TSchema extends { readonly [K in TField]: infer TFieldSchema extends StandardSchemaV1 }
    ? TFieldSchema
    : never
  : never;

type ParamsPart<TRoute, TPath extends string> = [SchemaOf<TRoute, 'params'>] extends [never]
  ? unknown extends PathParams<TPath>
    ? { params?: Record<string, string> }
    : { params: Simplify<PathParams<TPath>> }
  : { params: InferInput<SchemaOf<TRoute, 'params'>> };

/** GET and HEAD cannot carry a body (the client throws), so their call never takes one. */
type BodyPart<TRoute> = [TRoute] extends [{ readonly method: 'GET' | 'HEAD' }]
  ? { body?: undefined }
  : [SchemaOf<TRoute, 'body'>] extends [never]
    ? { body?: unknown }
    : { body: InferInput<SchemaOf<TRoute, 'body'>> };

type QueryPart<TRoute> = [SchemaOf<TRoute, 'query'>] extends [never]
  ? { query?: Record<string, QueryValue> }
  : { query: InferInput<SchemaOf<TRoute, 'query'>> };

/** Request options derived from the route contract, plus the per-call fetch controls. */
export type TypedRequestOptions<TRoute, TPath extends string> = Simplify<
  ParamsPart<TRoute, TPath> & BodyPart<TRoute> & QueryPart<TRoute> & FetchControls & { headers?: Record<string, string> }
>;

type OptionsArgs<TRoute, TPath extends string> = {} extends TypedRequestOptions<TRoute, TPath>
  ? [options?: TypedRequestOptions<TRoute, TPath>]
  : [options: TypedRequestOptions<TRoute, TPath>];

type OutputOf<TRoute> = TRoute extends { readonly output: infer TOutput } ? TOutput : never;

/** Codes the core answers when an access rule denies a request (`401`, `403`, `404`). */
export type AccessProblemCode = 'UNAUTHORIZED' | 'FORBIDDEN' | 'NOT_FOUND';

/**
 * Codes the engine and its drivers answer on their own. `VALIDATION_ERROR` (400,
 * input refused by a schema) is a problem in every app; the others are problems
 * when the app sets `errorFormat: 'problem'`. The code of an `HttpError` you
 * throw or of a middleware (`TENANT_REQUIRED`...) is not in the route contract,
 * so it is not here: compare it as a `string`.
 */
export type EngineProblemCode =
  | 'VALIDATION_ERROR'
  | 'BAD_REQUEST'
  | 'HTTP_ERROR'
  | 'INTERNAL_ERROR'
  | 'INVALID_BODY'
  | 'INVALID_PARAM'
  | 'METHOD_NOT_ALLOWED'
  | 'PAYLOAD_TOO_LARGE'
  | 'UNSUPPORTED_MEDIA_TYPE'
  | 'UPGRADE_REQUIRED';

/** Codes of the `errors` a route declares (`RouteTypeInfo`'s fifth parameter). */
export type RouteErrorCode<TRoute> = TRoute extends { readonly errors: infer TErrors }
  ? TErrors extends { readonly code: infer TCode extends string }
    ? TCode
    : never
  : never;

/**
 * The route at `TPath` in a {@link MethodRoutes} map (one indexed access). The
 * `` `${TPath}` `` wrapper is deliberate: a conditional checked directly on the
 * type parameter (`TPath extends keyof TRoutes`) or on `TRoutes[TPath]` breaks
 * non-call-site inference such as `ReturnType<typeof client.post>` (it falls
 * back to `any`), while the template-literal form keeps the precise route.
 */
type RouteAt<TRoutes, TPath extends string> = `${TPath}` extends keyof TRoutes ? TRoutes[`${TPath}`] : never;

type TypedMethod<TRoutes> = <TPath extends keyof TRoutes & string>(
  path: TPath,
  ...args: OptionsArgs<RouteAt<TRoutes, TPath>, TPath>
) => Promise<ClientResult<OutputOf<RouteAt<TRoutes, TPath>>, RouteErrorCode<RouteAt<TRoutes, TPath>> | AccessProblemCode | EngineProblemCode>>;

/**
 * Client whose paths, inputs and response data are inferred from the app's
 * registered routes. Build the app by chaining `register` so the route union
 * accumulates: `const app = createApp().register(users)`.
 */
export interface TypedClient<TRoutes> {
  // Same maps as `MethodRoutes<TRoutes, M>`, written out (see `PathRoutes`): an
  // alias over the whole union would walk every route again on each typed call.
  get: TypedMethod<PathRoutes<Extract<TRoutes, { readonly method: 'GET' }>>>;
  post: TypedMethod<PathRoutes<Extract<TRoutes, { readonly method: 'POST' }>>>;
  put: TypedMethod<PathRoutes<Extract<TRoutes, { readonly method: 'PUT' }>>>;
  patch: TypedMethod<PathRoutes<Extract<TRoutes, { readonly method: 'PATCH' }>>>;
  delete: TypedMethod<PathRoutes<Extract<TRoutes, { readonly method: 'DELETE' }>>>;
  head: TypedMethod<PathRoutes<Extract<TRoutes, { readonly method: 'HEAD' }>>>;
  options: TypedMethod<PathRoutes<Extract<TRoutes, { readonly method: 'OPTIONS' }>>>;
  /** Untyped escape hatch, same as `TupikClient.request`. */
  request<TData = unknown>(method: HTTPMethod, path: string, options?: RequestOptions): Promise<ClientResult<TData>>;
}

/**
 * Creates a client typed end-to-end from `typeof app`. Paths, request options
 * and response data are resolved through one path-keyed map per method (the
 * {@link MethodRoutes} map), so each call costs a key lookup rather than a scan of every route.
 */
export function createTypedClient<TApp>(options: ClientOptions): TypedClient<AppRoutes<TApp>> {
  // The typed surface is a compile-time view over the same runtime client: every
  // typed method forwards to `TupikClient` with structurally identical options
  // (params/query/body/headers and fetch controls), so the cast only narrows the declared types.
  return new TupikClient(options) as unknown as TypedClient<AppRoutes<TApp>>;
}

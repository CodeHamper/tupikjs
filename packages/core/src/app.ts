import { defaultPrincipalId } from './access.js';
import type { Authenticate } from './access.js';
import { cancelBody, parseJsonBytes, readJsonBody } from './body.js';
import { failureProblem, problemResponse, RouteFailure } from './catalog.js';
import { compileRoute, FALLBACK_META, withAppTags } from './compile.js';
import type { CompileSettings, RouteEntry, RoutePipeline } from './compile.js';
import { createContext } from './context.js';
import type { ResponseMode, SchemaConverter } from './data-classes.js';
import { HttpError } from './errors.js';
import { allowHeader, encodeRoutePath, finalize, internalErrorResponse, jsonError, pathnameOf } from './http.js';
import { deferBody, isThenable, promised, setResponseShaper, setRouteMeta, withContextHeaders } from './internal.js';
import { Lifecycle } from './lifecycle.js';
import type { ErrorHook, RequestHook, SendHook, ShutdownHook, StartupHook } from './lifecycle.js';
import type { ModuleBuilder } from './module.js';
import { compose, createRunner, toResponse } from './pipeline.js';
import { RadixRouter } from './router/radix.js';
import type {
  CompiledRoute,
  ExecutionContextLike,
  Handler,
  HTTPMethod,
  MiddlewareHandler,
  RegisteredPrincipal,
  RequestLike,
  RouteContract,
  RouteSchema,
  TupikContext,
} from './types.js';
import { validateRouteInput, validationResponse } from './validation.js';
import type { ValidationIssue } from './validation.js';

/**
 * Marker an app sets (value `true`) to tell runtime drivers that its `fetch`
 * accepts a `RequestLike`. Apps without it always receive a native `Request`.
 * Registered via `Symbol.for` so drivers can test it without importing core.
 */
export const ACCEPTS_REQUEST_LIKE: unique symbol = Symbol.for('tupik.acceptsRequestLike');

export interface AppOptions<TDeps extends Record<string, unknown> = Record<string, unknown>, TPrincipal = RegisteredPrincipal> {
  services?: TDeps;
  exposeErrors?: boolean;
  /**
   * Maximum JSON request body size in bytes parsed by the engine. Larger
   * bodies are rejected with 413. Default 1 MiB. Only JSON bodies are
   * limited: a handler reading another body (`ctx.req.text()`, `arrayBuffer()`,
   * a stream) reads it unbounded, so it must cap the size itself.
   */
  bodyLimit?: number;
  /**
   * Resolves the principal (user, API client...) of a request, or `null`.
   * Runs at most once per request: for routes whose access needs it, after the
   * middleware (so a session or JWT middleware can prepare `ctx.rawStore`), or
   * earlier when a middleware calls `ctx.getPrincipal()`.
   */
  authenticate?: Authenticate<TDeps, TPrincipal>;
  /** Principal id compared by `access.owner`. Default: `principal.id` (or the principal itself when primitive). */
  principalId?: (principal: TPrincipal) => unknown;
  /** Response shaping for routes with a response schema (see `ResponseMode`). Default `'strip'`. */
  response?: ResponseMode;
  /** Standard Schema → JSON Schema, used to learn a response's fields when the schema exposes none. */
  schemaConverter?: SchemaConverter;
  /** Development mode: configuration mistakes found per request (a secret field in a response) fail loudly. Default `false`. */
  dev?: boolean;
}

const DEFAULT_BODY_LIMIT = 1024 * 1024;

/**
 * The structural slice of a `ModuleBuilder` that `register` consumes: its
 * route contracts, its lifecycle scope and the phantom route union. Every
 * `ModuleBuilder<TDeps, R, P>` satisfies it, so the variadic `register`
 * accepts builders with different route unions/prefixes without `any`.
 * `~principal` (contravariant) makes `register` reject a module that expects
 * another principal type than the app's `authenticate` returns.
 */
export interface AnyModuleBuilder<TDeps extends Record<string, unknown> = Record<string, unknown>, TPrincipal = unknown> {
  readonly '~routes'?: unknown;
  readonly '~principal'?: (principal: TPrincipal) => void;
  readonly routes: readonly RouteContract<TDeps>[];
  readonly lifecycle: Lifecycle<TDeps>;
}

/** Union of the routes carried by a tuple of modules (one indexed access, no per-module nesting). */
export type ModulesRoutes<TModules extends readonly { readonly '~routes'?: unknown }[]> = Exclude<
  TModules[number]['~routes'],
  undefined
>;

/** Method of a request as the router knows it: fetch methods are arbitrary strings, so only the rest is uppercased. */
function methodOf(request: Request | RequestLike): HTTPMethod {
  // Node and Fetch already uppercase the common ones, so skip the copy for them.
  const raw = request.method;
  return (raw === 'GET' || raw === 'POST' || raw === 'PUT' || raw === 'DELETE' ? raw : raw.toUpperCase()) as HTTPMethod;
}

/**
 * Application engine. Request hooks are layered:
 *
 * - app-level hooks/middleware (`app.onRequest`, `app.use`, ...) run for every route;
 * - module hooks (`module.onRequest`, ...) run only for that module's routes.
 *
 * Request order: app `onRequest` → module `onRequest` → body parse → validation →
 * app `preHandler` → module `preHandler` → app middleware → module middleware →
 * access (`authenticate` → 401, `check` → 403, `owner` → 404) → handler →
 * module `onSend` → app `onSend`. Access runs last so CORS/logging/rate-limit
 * middleware see its 401/403 and a session middleware can feed `authenticate`;
 * the price is that a schema-invalid request gets its 400 before the 401.
 * `onRequest`/`preHandler` hooks may return a `Response` to short-circuit.
 * Errors go to module `onError`, then app `onError` (`ctx.fail` and `HttpError`
 * skip them). Startup/shutdown hooks of every registered module stay global.
 *
 * Unmatched requests run the app-level hooks and middleware too (so CORS can
 * answer a preflight), then end in 405 + `Allow` when the path exists under
 * another method, 204 + `Allow` for `OPTIONS`, or the `notFound` handler (404).
 *
 * `TRoutes` is a type-only union of the registered routes (phantom `~routes`),
 * consumed by `@tupik/client`'s typed client. Chain `register` calls
 * (`createApp().register(a).register(b)`) to accumulate it.
 */
export class TupikApp<
  TDeps extends Record<string, unknown> = Record<string, unknown>,
  TRoutes = never,
  TPrincipal = RegisteredPrincipal,
> {
  /** Phantom carrier for the route type union. Never assigned at runtime. */
  declare readonly '~routes'?: TRoutes;
  /** Phantom carrier for the principal type returned by `authenticate`. */
  declare readonly '~principal'?: TPrincipal;
  /** `fetch` accepts `RequestLike`: drivers may skip building a native `Request`. */
  readonly [ACCEPTS_REQUEST_LIKE] = true as const;
  readonly #services: TDeps;
  readonly #exposeErrors: boolean;
  readonly #bodyLimit: number;
  readonly #settings: CompileSettings;
  readonly #router = new RadixRouter<RouteEntry<TDeps>>();
  /**
   * Reused by every `fetch`: matching is synchronous, and the route value and
   * decoded params are copied out before the first `await`, so concurrent
   * requests never observe each other's state.
   */
  readonly #state = this.#router.createState();
  readonly #routes: CompiledRoute<TDeps>[] = [];
  readonly #lifecycle = new Lifecycle<TDeps>();
  readonly #scopes: Lifecycle<TDeps>[] = [];
  readonly #middlewares: MiddlewareHandler<TDeps>[] = [];
  #middlewareVersion = 0;
  #notFound: RoutePipeline<TDeps> | undefined = undefined;
  /** Pseudo-route for unmatched requests (global hooks only, no module scope). */
  readonly #fallback: RouteEntry<TDeps>;
  #started = false;

  constructor(options: AppOptions<TDeps, TPrincipal> = {}) {
    // An app created without services has an empty dependency record; callers
    // that need typed services always pass them explicitly.
    this.#services = options.services ?? ({} as unknown as TDeps);
    this.#exposeErrors = options.exposeErrors ?? false;
    const bodyLimit = options.bodyLimit ?? DEFAULT_BODY_LIMIT;
    if (!Number.isFinite(bodyLimit) || bodyLimit < 0) {
      throw new RangeError('bodyLimit must be a non-negative number');
    }
    this.#bodyLimit = bodyLimit;
    const principalId = options.principalId;
    this.#settings = {
      // Erased to the engine's untyped principal; `TPrincipal` only types user code.
      authenticate: options.authenticate as Authenticate | undefined,
      principalId: principalId === undefined ? defaultPrincipalId : (principal) => principalId(principal as TPrincipal),
      response: options.response ?? 'strip',
      converter: options.schemaConverter,
      dev: options.dev ?? false,
    };
    const run = createRunner<TDeps>([], (ctx) => this.#unmatched(ctx));
    const route: CompiledRoute<TDeps> = { method: 'GET', path: '/*', pipeline: promised(run), meta: FALLBACK_META };
    this.#fallback = { route, scope: new Lifecycle<TDeps>(), shaper: undefined, run, pipeline: run, version: -1 };
  }

  get services(): TDeps {
    return this.#services;
  }

  /** Registered routes; each `meta.tags` includes the tags of the app-level middleware. */
  get routes(): readonly CompiledRoute<TDeps>[] {
    return this.#routes.map((route) => withAppTags(route, this.#middlewares));
  }

  /**
   * Registers one module (chainable: `register(a).register(b)`) or several in
   * one call (`register(a, b, c)`). The variadic form adds the union of all
   * modules' routes to the app type in a single step instead of N nested
   * `TupikApp` instantiations; at runtime both forms run the same loop
   * (router inserts in argument order, duplicate routes throw, each module's
   * lifecycle scope is merged once).
   *
   * Type-cost note (Phase T): the app's route union is read from the receiver
   * through the `this` parameter (`TAppRoutes`, inferred) instead of the class
   * parameter `TRoutes`. Through the class parameter, every generic call
   * re-instantiated the whole accumulated union (class mapper composed with
   * the call's type-argument mapper); routes whose output is an anonymous
   * object type (a handler returning an object literal) are never skipped by
   * that walk, so N chained `register` calls cost O(N²) instantiations. As an
   * inferred type argument the union is substituted as-is. `TAppRoutes`
   * defaults to `never` (not `TRoutes`, whose default instantiation walks the
   * union again); it only applies when type arguments are passed explicitly.
   * A union-typed receiver cannot declare further routes — narrow it first.
   */
  register<TModuleRoutes, TPrefix extends string, TAppRoutes = never, TDefaultAuth = unknown>(
    this: TupikApp<TDeps, TAppRoutes, TPrincipal>,
    module: ModuleBuilder<TDeps, TModuleRoutes, TPrefix, TPrincipal, TDefaultAuth>,
  ): TupikApp<TDeps, TAppRoutes | TModuleRoutes, TPrincipal>;
  register<const TModules extends readonly AnyModuleBuilder<TDeps, TPrincipal>[], TAppRoutes = never>(
    this: TupikApp<TDeps, TAppRoutes, TPrincipal>,
    ...modules: TModules
  ): TupikApp<TDeps, TAppRoutes | ModulesRoutes<TModules>, TPrincipal>;
  register(...modules: readonly AnyModuleBuilder<TDeps, TPrincipal>[]): TupikApp<TDeps, unknown, TPrincipal> {
    const inserted: RouteEntry<TDeps>[][] = [];
    try {
      for (const module of modules) inserted.push(this.#insertModule(module));
    } catch (error) {
      // All or nothing: a refused route (duplicate, conflicting parameter) leaves the app as it was.
      for (const entries of inserted) for (const entry of entries) this.#router.remove(entry.route.method, encodeRoutePath(entry.route.path));
      throw error;
    }
    modules.forEach((module, index) => {
      for (const entry of inserted[index] ?? []) this.#routes.push(entry.route);
      if (!this.#scopes.includes(module.lifecycle)) this.#scopes.push(module.lifecycle);
    });
    return this;
  }

  /**
   * Compiles every route first (a configuration error registers nothing), then
   * inserts them. Returns the entries inserted; a refused route rolls back the
   * ones of this module already inserted.
   */
  #insertModule(module: AnyModuleBuilder<TDeps, TPrincipal>): RouteEntry<TDeps>[] {
    const entries = module.routes.map((contract) => compileRoute(contract, module.lifecycle, this.#settings));
    const inserted: RouteEntry<TDeps>[] = [];
    try {
      for (const entry of entries) {
        this.#router.insert(entry.route.method, encodeRoutePath(entry.route.path), entry);
        inserted.push(entry);
      }
    } catch (error) {
      for (const entry of inserted) this.#router.remove(entry.route.method, encodeRoutePath(entry.route.path));
      throw error;
    }
    return inserted;
  }

  /** App-level middleware, applied to every route before module middleware. */
  use(middleware: MiddlewareHandler<TDeps>): this {
    this.#middlewares.push(middleware);
    this.#middlewareVersion += 1;
    return this;
  }

  onStartup(hook: StartupHook<TDeps>): this {
    this.#lifecycle.onStartup(hook);
    return this;
  }

  onShutdown(hook: ShutdownHook<TDeps>): this {
    this.#lifecycle.onShutdown(hook);
    return this;
  }

  onRequest(hook: RequestHook<TDeps>): this {
    this.#lifecycle.onRequest(hook);
    return this;
  }

  preHandler(hook: RequestHook<TDeps>): this {
    this.#lifecycle.preHandler(hook);
    return this;
  }

  onSend(hook: SendHook<TDeps>): this {
    this.#lifecycle.onSend(hook);
    return this;
  }

  onError(hook: ErrorHook<TDeps>): this {
    this.#lifecycle.onError(hook);
    return this;
  }

  /**
   * True when a route answers the request's method and path, that is when
   * `handle` would run a route instead of the 404/405 fallback. Adapters use it
   * to pass unmatched requests on without replacing `notFound`.
   */
  matches(request: Request | RequestLike): boolean {
    return this.#router.matchInto(methodOf(request), pathnameOf(request.url), this.#state);
  }

  /** Handler for requests no route matches (default: JSON 404 `NOT_FOUND`). */
  notFound(handler: Handler<TDeps, RouteSchema>): this {
    this.#notFound = createRunner<TDeps>([], handler);
    return this;
  }

  /**
   * Handles one request. `env` and `executionCtx` are optional platform
   * bindings (Cloudflare Workers `fetch(request, env, ctx)`), exposed to
   * handlers as `ctx.runtime`.
   *
   * `request` may be a native `Request` or a driver-provided `RequestLike`
   * (see `ACCEPTS_REQUEST_LIKE`); either reaches handlers as `ctx.req`.
   */
  async fetch(request: Request | RequestLike, env?: unknown, executionCtx?: ExecutionContextLike): Promise<Response> {
    return this.handle(request, env, executionCtx);
  }

  /**
   * `fetch` that returns the `Response` itself when nothing had to wait (no
   * request/preHandler/send hook, no body, sync validators and handler), so
   * drivers skip a microtask. Failures still become a response.
   */
  handle(request: Request | RequestLike, env?: unknown, executionCtx?: ExecutionContextLike): Response | Promise<Response> {
    const method = methodOf(request);
    const pathname = pathnameOf(request.url);
    const state = this.#state;

    const matched = this.#router.matchInto(method, pathname, state) ? state.value : undefined;
    const entry = matched ?? this.#fallback;
    const { scope } = entry;
    // Copy params out of the shared state synchronously (before any await).
    let params: Record<string, string> | undefined = {};
    let paramError: unknown;
    if (matched !== undefined) {
      try {
        params = state.params();
      } catch (error) {
        params = undefined;
        paramError = error;
      }
    }
    const ctx: TupikContext<TDeps, Record<string, unknown>> = createContext<TDeps>({
      req: request,
      deps: this.#services,
      params: params ?? {},
      runtime: { env, executionCtx },
      authenticate: this.#settings.authenticate,
    });
    if (entry.shaper !== undefined) setResponseShaper(ctx, entry.shaper);
    if (matched !== undefined) setRouteMeta(ctx, matched.route.meta);

    try {
      if (params === undefined) {
        if (paramError instanceof URIError) {
          throw HttpError.badRequest('Malformed URI component in path', 'INVALID_PARAM');
        }
        throw paramError;
      }
      // Hooks and body reading always wait; the rest runs synchronously when it can.
      const response =
        this.#lifecycle.hasRequest || scope.hasRequest || request.body !== null
          ? this.#prelude(method, entry, ctx).then((early) => early ?? this.#main(method, entry, ctx))
          : this.#main(method, entry, ctx);
      if (!isThenable(response)) return response;
      return Promise.resolve(response).then(undefined, (error: unknown) => this.#fail(error, method, entry, ctx, pathname));
    } catch (error) {
      return this.#fail(error, method, entry, ctx, pathname);
    }
  }

  /** `onRequest` hooks and body; resolves with an early response, if any. */
  async #prelude(
    method: string,
    entry: RouteEntry<TDeps>,
    ctx: TupikContext<TDeps, Record<string, unknown>>,
  ): Promise<Response | undefined> {
    const { route, scope } = entry;
    const global = this.#lifecycle;
    const request = ctx.req;
    let branch: Request | RequestLike | undefined;
    try {
      if (global.hasRequest || scope.hasRequest) {
        // A hook may read `ctx.req`'s body (signature check, any media type): keep a branch for the engine.
        if (request.body !== null) branch = request.clone();
        const early = (await global.runRequest(ctx)) ?? (await scope.runRequest(ctx));
        if (early !== undefined) {
          // The body was not read: release the source too, not only the branch.
          cancelBody(request);
          return this.#send(method, scope, ctx, early);
        }
      }

      // The byte limit (413) is enforced here, before the handler; JSON
      // parsing is deferred to the first `ctx.body` read unless a body schema
      // needs the value now (validation runs before the handler).
      if (request.body !== null) {
        const bodySchema = route.schema?.body;
        const bytes = await readJsonBody(request, branch, bodySchema !== undefined, this.#bodyLimit);
        if (bytes !== undefined) {
          if (bodySchema !== undefined) ctx.body = parseJsonBytes(bytes);
          else deferBody(ctx, () => parseJsonBytes(bytes));
        }
      }
      return undefined;
    } finally {
      // An early answer or a throwing hook leaves the clone unread: release it, or a tee would buffer the body.
      if (branch !== undefined) cancelBody(branch);
    }
  }

  #main(method: string, entry: RouteEntry<TDeps>, ctx: TupikContext<TDeps, Record<string, unknown>>): Response | Promise<Response> {
    const schema = entry.route.schema;
    const issues = schema === undefined ? undefined : validateRouteInput(schema, ctx);
    return isThenable(issues)
      ? Promise.resolve(issues).then((found) => this.#proceed(method, entry, ctx, found))
      : this.#proceed(method, entry, ctx, issues);
  }

  #proceed(
    method: string,
    entry: RouteEntry<TDeps>,
    ctx: TupikContext<TDeps, Record<string, unknown>>,
    issues: ValidationIssue[] | undefined,
  ): Response | Promise<Response> {
    const { scope } = entry;
    if (issues !== undefined) return this.#send(method, scope, ctx, withContextHeaders(validationResponse(issues), ctx));
    if (this.#lifecycle.hasPreHandler || scope.hasPreHandler) return this.#preHandle(method, entry, ctx);
    const response = this.#pipelineFor(entry)(ctx);
    return isThenable(response)
      ? Promise.resolve(response).then((settled) => this.#send(method, scope, ctx, settled))
      : this.#send(method, scope, ctx, response);
  }

  async #preHandle(method: string, entry: RouteEntry<TDeps>, ctx: TupikContext<TDeps, Record<string, unknown>>): Promise<Response> {
    const { scope } = entry;
    const blocked = (await this.#lifecycle.runPreHandler(ctx)) ?? (await scope.runPreHandler(ctx));
    return this.#send(method, scope, ctx, blocked ?? (await this.#pipelineFor(entry)(ctx)));
  }

  async #fail(
    error: unknown,
    method: string,
    entry: RouteEntry<TDeps>,
    ctx: TupikContext<TDeps, Record<string, unknown>>,
    pathname: string,
  ): Promise<Response> {
    const response = withContextHeaders(await this.#failure(error, entry, ctx, pathname), ctx, true);
    try {
      return await this.#send(method, entry.scope, ctx, response);
    } catch (sendError) {
      // An `onSend` hook threw on the failure response too: answer 500 without running the hooks again.
      return finalize(method, withContextHeaders(internalErrorResponse(sendError, this.#exposeErrors), ctx, true));
    }
  }

  /**
   * Response for a failed request: `HttpError` and declared `ctx.fail` codes
   * answer directly; anything else goes to module then app `onError` hooks,
   * falling back to a generic 500. With no hook registered the error is
   * logged (a registered hook owns the log), with the concrete pathname (which may carry tokens or personal
   * data, e.g. `/reset/:token`): register an `onError` hook to control what is
   * logged.
   */
  async #failure(
    thrown: unknown,
    entry: RouteEntry<TDeps>,
    ctx: TupikContext<TDeps, Record<string, unknown>>,
    pathname: string,
  ): Promise<Response> {
    let error = thrown;
    // A status `new Response` refuses (204, 700...) makes `toResponse` throw: that becomes a 500 like any bug.
    if (error instanceof HttpError) {
      try {
        return error.toResponse();
      } catch (invalid) {
        error = invalid;
      }
    }
    const { route, scope } = entry;
    if (error instanceof RouteFailure) {
      const code = error.code;
      const definition = route.meta.errors.find((candidate) => candidate.code === code);
      if (definition !== undefined) return problemResponse(failureProblem(definition, error.detail));
      error = new Error(
        `${route.method} ${route.path}: ctx.fail('${code}') is not in the route's errors; add it: errors: [catalog.${code}]`,
      );
    }
    // Hooks always get an Error: a thrown string or object rides in `cause`, and the message names only its `typeof`,
    // since the value itself may carry request data.
    if (!(error instanceof Error)) error = new Error('thrown ' + typeof error, { cause: error });
    // Separate guards: a throwing module hook must still reach the global one.
    const report = (hookError: unknown): undefined => void console.error('[tupik] onError hook threw:', hookError);
    // A registered hook owns the log (it may log safely or report elsewhere); a hook that throws is always logged.
    if (!scope.hasError && !this.#lifecycle.hasError) console.error('[tupik] ' + ctx.req.method.toUpperCase() + ' ' + pathname + ' failed:', error);
    let handled = await scope.runError(error, ctx).then(undefined, report);
    handled ??= await this.#lifecycle.runError(error, ctx).then(undefined, report);
    return handled ?? internalErrorResponse(error, this.#exposeErrors);
  }

  /** Terminal handler of the fallback pipeline: 405, automatic OPTIONS or 404. */
  #unmatched(ctx: TupikContext<TDeps, Record<string, unknown>>): Response | Promise<Response> {
    const methods = this.#router.allowedMethods(pathnameOf(ctx.req.url));
    if (methods.length === 0) {
      if (this.#notFound !== undefined) return this.#notFound(ctx);
      return withContextHeaders(jsonError(404, 'NOT_FOUND', 'Route not found'), ctx);
    }
    const allow = allowHeader(methods);
    const response =
      ctx.req.method.toUpperCase() === 'OPTIONS'
        ? new Response(null, { status: 204, headers: { allow } })
        : jsonError(405, 'METHOD_NOT_ALLOWED', 'Method not allowed', { allow });
    return withContextHeaders(response, ctx);
  }

  /** Runs module then app `onSend` hooks, then strips the body of a HEAD response. */
  #send(
    method: string,
    scope: Lifecycle<TDeps>,
    ctx: TupikContext<TDeps, Record<string, unknown>>,
    response: Response,
  ): Response | Promise<Response> {
    const global = this.#lifecycle;
    if (!scope.hasSend && !global.hasSend) return finalize(method, response);
    return scope
      .runSend(ctx, response)
      .then((current) => global.runSend(ctx, current))
      .then((current) => finalize(method, current), (error: unknown) => {
        // The hook refused the response: its body (maybe a stream) is dropped, so release it.
        if (response.body !== null && !response.body.locked) response.body.cancel().catch(() => undefined);
        throw error;
      });
  }

  async start(): Promise<void> {
    if (this.#started) return;
    await this.#lifecycle.runStartup(this.#services);
    for (const scope of this.#scopes) await scope.runStartup(this.#services);
    this.#started = true;
  }

  async stop(): Promise<void> {
    if (!this.#started) return;
    for (let index = this.#scopes.length - 1; index >= 0; index -= 1) {
      const scope = this.#scopes[index];
      if (scope !== undefined) await scope.runShutdown(this.#services);
    }
    await this.#lifecycle.runShutdown(this.#services);
    this.#started = false;
  }

  #pipelineFor(entry: RouteEntry<TDeps>): RoutePipeline<TDeps> {
    if (entry.version === this.#middlewareVersion) return entry.pipeline;

    const routeRun = entry.run;
    if (this.#middlewares.length === 0) {
      entry.pipeline = routeRun;
    } else {
      const run = compose<TDeps>([...this.#middlewares, (ctx) => Promise.resolve(routeRun(ctx))]);
      entry.pipeline = async (ctx) => (await run(ctx)) ?? toResponse(undefined, ctx);
    }
    entry.version = this.#middlewareVersion;
    return entry.pipeline;
  }
}

/**
 * Creates an app. The principal type is inferred from `authenticate` (or
 * comes from `TupikRegister`); modules must expect the same principal.
 */
export function createApp<TDeps extends Record<string, unknown> = Record<string, unknown>, TPrincipal = RegisteredPrincipal>(
  options: AppOptions<TDeps, TPrincipal> = {},
): TupikApp<TDeps, never, TPrincipal> {
  return new TupikApp<TDeps, never, TPrincipal>(options);
}

import { DENIALS, defaultPrincipalId } from './access.js';
import type { Authenticate } from './access.js';
import { cancelBody, checkedLimit, hasBody, parseJsonBytes, readJsonBody } from './body.js';
import { problemResponse, refuse, RouteFailure } from './catalog.js';
import type { Problem } from './catalog.js';
import { compileRoute, FALLBACK_META, withAppTags } from './compile.js';
import type { CompileSettings, RouteEntry, RoutePipeline } from './compile.js';
import { createContext } from './context.js';
import type { ResponseMode, SchemaConverter } from './data-classes.js';
import { HttpError } from './errors.js';
import { allowHeader, encodeRoutePath, errorResponse, finalize, internalErrorResponse, pathnameOf } from './http.js';
import { deferBody, isThenable, promised, setResponseShaper, setRouteMeta, withContextHeaders } from './internal.js';
import { Lifecycle, runAll } from './lifecycle.js';
import type { ErrorHook, RefusalHook, RequestHook, SendHook, ShutdownHook, StartupHook } from './lifecycle.js';
import type { ModuleBuilder } from './module.js';
import { createRunner } from './pipeline.js';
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
import { validateRouteInput, validationProblem } from './validation.js';
import type { ValidationIssue } from './validation.js';

/**
 * Marker an app sets (value `true`) to tell runtime drivers that its `fetch`
 * accepts a `RequestLike`. Apps without it always receive a native `Request`.
 * Registered via `Symbol.for` so drivers can test it without importing core.
 */
export const ACCEPTS_REQUEST_LIKE: unique symbol = Symbol.for('tupik.acceptsRequestLike');

/**
 * Set (value `true`) on an app created with `errorFormat: 'problem'`, and on the contexts of its requests, so
 * drivers and middleware answer their own errors in the same format. Via `Symbol.for`: no import needed.
 */
const PROBLEM_ERRORS: unique symbol = Symbol.for('tupik.problemErrors');

export interface AppOptions<TDeps extends Record<string, unknown> = Record<string, unknown>, TPrincipal = RegisteredPrincipal> {
  services?: TDeps;
  exposeErrors?: boolean;
  /**
   * Maximum JSON request body size in bytes parsed by the engine. Larger
   * bodies are rejected with 413. Default 1 MiB; a route may set its own
   * `bodyLimit`, higher or lower. Only JSON bodies are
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
  /**
   * Runs the app middleware (`app.use`) before the engine decodes the path parameters, reads the body and validates
   * the input, so a refused request (400, 413, 415) passes through CORS, logging and rate limiting. A middleware then
   * sees the raw `ctx.query` and `ctx.headers`, and `ctx.body` is not read yet. Default `false`: the engine refuses
   * such a request before any middleware runs.
   */
  middlewareFirst?: boolean;
  /**
   * Body of the errors the engine answers for an unknown route or method, a refused body or parameter, `HttpError`
   * and a 500: `'json'` (default) is `{ code, message }`; `'problem'` is RFC 9457 `application/problem+json` with
   * `{ status, title, code }`, the format validation, `access` and `ctx.fail` always use.
   */
  errorFormat?: 'json' | 'problem';
  /**
   * Answers the requests that validation (400) or `access` (401, 403, 404) refuses, to give them the error format of
   * the app: `(error) => Response.json({ code: error.code, message: error.message }, { status: error.status })`.
   * Without it, or when it returns nothing, they are `application/problem+json`. Middleware sees the answer after
   * `await next()`, as it sees the standard one. `onError` hooks never receive a refusal: they are for failures.
   */
  onRefusal?: RefusalHook<TDeps>;
  /**
   * Decides the 401 of a route that needs a principal before its body is read and its input validated: a request
   * with no principal gets its 401 even when its body is invalid, too large or of another media type, and that body
   * is not parsed. `authenticate` runs right after the app middleware, before module middleware and `preHandler`
   * hooks: a session middleware that feeds it belongs in `app.use`. `check` and `owner` still run after validation,
   * because they may read the validated input. Implies `middlewareFirst`. Default `false`: an anonymous request with an
   * invalid body gets its 400 first.
   */
  accessFirst?: boolean;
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
 * the price is that a schema-invalid request gets its 400 before the 401, and
 * that a refused request runs no middleware: `middlewareFirst` moves the app
 * middleware to right after the `onRequest` hooks.
 * `onRequest`/`preHandler` hooks may return a `Response` to short-circuit.
 * Errors go to module `onError`, then app `onError` (`ctx.fail` and `HttpError`
 * skip them, and refusals go to `onRefusal`). Startup/shutdown hooks of every registered module stay global.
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
  readonly [PROBLEM_ERRORS]: boolean;
  readonly #middlewareFirst: boolean;
  readonly #accessFirst: boolean;
  readonly #services: TDeps;
  readonly #exposeErrors: boolean;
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
  /** Startup order: the app's own hooks, then each module's. */
  readonly #scopes: Lifecycle<TDeps>[] = [this.#lifecycle];
  readonly #middlewares: MiddlewareHandler<TDeps>[] = [];
  #notFound: RoutePipeline<TDeps> | undefined = undefined;
  /** Pseudo-route for unmatched requests (global hooks only, no module scope). */
  readonly #fallback: RouteEntry<TDeps>;
  /** The start in progress or done; cleared by a failed start and by `stop`. */
  #started: Promise<void> | undefined = undefined;
  #stopping: Promise<void> | undefined = undefined;

  constructor(options: AppOptions<TDeps, TPrincipal> = {}) {
    // An app created without services has an empty dependency record; callers
    // that need typed services always pass them explicitly.
    this.#services = options.services ?? ({} as unknown as TDeps);
    this.#exposeErrors = options.exposeErrors ?? false;
    this.#accessFirst = options.accessFirst ?? false;
    // `accessFirst` needs the app middleware before `authenticate`: a session middleware prepares the principal there.
    this.#middlewareFirst = this.#accessFirst || (options.middlewareFirst ?? false);
    this[PROBLEM_ERRORS] = options.errorFormat === 'problem';
    const bodyLimit = checkedLimit(options.bodyLimit ?? DEFAULT_BODY_LIMIT);
    const principalId = options.principalId;
    this.#settings = {
      // Erased to the engine's untyped principal; `TPrincipal` only types user code.
      authenticate: options.authenticate as Authenticate | undefined,
      principalId: principalId === undefined ? defaultPrincipalId : (principal) => principalId(principal as TPrincipal),
      response: options.response ?? 'strip',
      converter: options.schemaConverter,
      dev: options.dev ?? false,
      bodyLimit,
      // Erased like `authenticate`: it is only called with the contexts of this app.
      onRefusal: options.onRefusal as RefusalHook | undefined,
    };
    const run = createRunner<TDeps>([], (ctx) => this.#unmatched(ctx));
    const route: CompiledRoute<TDeps> = { method: 'GET', path: '/*', pipeline: promised(run), meta: FALLBACK_META };
    this.#fallback = { route, scope: new Lifecycle<TDeps>(), shaper: undefined, bodyLimit, run, pipeline: run, version: -1 };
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
    const inserted: RouteEntry<TDeps>[] = [];
    try {
      for (const module of modules) {
        for (const contract of module.routes) {
          const entry = compileRoute(contract, module.lifecycle, this.#settings);
          this.#router.insert(entry.route.method, encodeRoutePath(entry.route.path), entry);
          inserted.push(entry);
        }
      }
    } catch (error) {
      // All or nothing: a refused route (configuration error, duplicate, conflicting parameter) leaves the app as it was.
      for (const { route } of inserted) this.#router.remove(route.method, encodeRoutePath(route.path));
      throw error;
    }
    for (const { route } of inserted) this.#routes.push(route);
    for (const { lifecycle } of modules) if (!this.#scopes.includes(lifecycle)) this.#scopes.push(lifecycle);
    return this;
  }

  /** App-level middleware, applied to every route before module middleware. */
  use(middleware: MiddlewareHandler<TDeps>): this {
    this.#middlewares.push(middleware);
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
    let params: Record<string, string> = {};
    let failure: unknown;
    if (matched !== undefined) {
      try {
        params = state.params();
      } catch (error) {
        failure = error instanceof URIError ? HttpError.badRequest('Malformed URI component in path', 'INVALID_PARAM') : error;
      }
    }
    const ctx: TupikContext<TDeps, Record<string, unknown>> = createContext<TDeps>({
      req: request,
      deps: this.#services,
      params,
      runtime: { env, executionCtx },
      authenticate: this.#settings.authenticate,
    });
    if (entry.shaper !== undefined) setResponseShaper(ctx, entry.shaper);
    if (matched !== undefined) setRouteMeta(ctx, matched.route.meta);
    if (this[PROBLEM_ERRORS]) Object.assign(ctx, { [PROBLEM_ERRORS]: true });

    try {
      const first = this.#middlewareFirst;
      const input = (branch?: Request | RequestLike): Response | Promise<Response> => {
        if (failure !== undefined) throw failure;
        return this.#input(entry, ctx, branch);
      };
      // With `accessFirst`, neither the body nor a malformed parameter is needed to tell that the caller is anonymous.
      const guarded = (branch?: Request | RequestLike): Response | Promise<Response> =>
        this.#accessFirst && entry.route.meta.auth === 'required'
          ? ctx.getPrincipal().then((principal: unknown) => {
              if (principal !== null) return input(branch);
              cancelBody(request);
              return refuse(DENIALS[401], ctx, this.#settings.onRefusal);
            })
          : input(branch);
      const run = first ? (branch?: Request | RequestLike) => createRunner(this.#middlewares, () => guarded(branch))(ctx) : input;
      // Hooks and body reading always wait; the rest runs synchronously when it can. A malformed parameter is
      // refused before the hooks, unless the app middleware has to see it.
      const response =
        (first && request.body !== null) || ((first || failure === undefined) && (this.#lifecycle.hasRequest || scope.hasRequest))
          ? this.#prelude(scope, ctx, run)
          : run();
      const sent = isThenable(response)
        ? Promise.resolve(response).then((settled) => this.#send(method, scope, ctx, settled))
        : this.#send(method, scope, ctx, response);
      return isThenable(sent) ? Promise.resolve(sent).then(undefined, (error: unknown) => this.#fail(error, method, entry, ctx, pathname)) : sent;
    } catch (error) {
      return this.#fail(error, method, entry, ctx, pathname);
    }
  }

  /**
   * `onRequest` hooks, then `run`, which gets a clone of the body: hooks and
   * early middleware may read `ctx.req` (signature check, any media type).
   */
  async #prelude(
    scope: Lifecycle<TDeps>,
    ctx: TupikContext<TDeps, Record<string, unknown>>,
    run: (branch: Request | RequestLike | undefined) => Response | Promise<Response>,
  ): Promise<Response> {
    const request = ctx.req;
    let branch: Request | RequestLike | undefined;
    try {
      if (request.body !== null) branch = request.clone();
      const early = (await this.#lifecycle.runRequest(ctx)) ?? (await scope.runRequest(ctx));
      if (early === undefined) return await run(branch);
      // The body was not read: release the source too, not only the branch.
      cancelBody(request);
      return early;
    } finally {
      // An early answer or a throwing hook leaves the clone unread: release it, or a tee would buffer the body.
      cancelBody(branch);
    }
  }

  /** Body and validation, then the rest of the pipeline. */
  #input(
    entry: RouteEntry<TDeps>,
    ctx: TupikContext<TDeps, Record<string, unknown>>,
    branch: Request | RequestLike | undefined,
  ): Response | Promise<Response> {
    const { route, scope } = entry;
    const schema = route.schema;
    const proceed = (issues: ValidationIssue[] | undefined): Response | Promise<Response> => {
      if (issues !== undefined) return refuse(validationProblem(issues), ctx, this.#settings.onRefusal);
      // With `middlewareFirst` the app middleware is already around this call.
      const pipeline = this.#middlewareFirst ? entry.run : this.#pipelineFor(entry);
      if (!this.#lifecycle.hasPreHandler && !scope.hasPreHandler) return pipeline(ctx);
      return this.#lifecycle
        .runPreHandler(ctx)
        .then(async (blocked) => blocked ?? (await scope.runPreHandler(ctx)) ?? pipeline(ctx));
    };
    const main = (): Response | Promise<Response> => {
      const issues = schema === undefined ? undefined : validateRouteInput(schema, ctx);
      return isThenable(issues) ? Promise.resolve(issues).then(proceed) : proceed(issues);
    };
    if (!hasBody(ctx.req)) return main();
    // The byte limit (413) is enforced here, before the handler; JSON
    // parsing is deferred to the first `ctx.body` read unless a body schema
    // needs the value now (validation runs before the handler).
    const eager = schema?.body !== undefined;
    return readJsonBody(ctx.req, branch, eager, entry.bodyLimit).then((bytes) => {
      // Unread (not JSON): an open tee branch would buffer what the handler reads.
      cancelBody(branch);
      if (bytes !== undefined) {
        if (eager) ctx.body = parseJsonBytes(bytes);
        else deferBody(ctx, () => parseJsonBytes(bytes));
      }
      return main();
    });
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
      return finalize(method, withContextHeaders(this.#internalError(sendError), ctx, true));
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
        return error.toResponse(this[PROBLEM_ERRORS]);
      } catch (invalid) {
        error = invalid;
      }
    }
    const { route, scope } = entry;
    if (error instanceof RouteFailure) {
      const code = error.code;
      const definition = route.meta.errors.find((candidate) => candidate.code === code);
      // `JSON.stringify` leaves out an undefined `detail`.
      if (definition !== undefined) return problemResponse({ ...definition, detail: error.detail } as Problem);
      error = new Error(
        `${route.method} ${route.path}: ctx.fail('${code}') is not in the route's errors; add it: errors: [catalog.${code}]`,
      );
    }
    // Hooks always get an Error: a thrown string or object rides in `cause`, and the message names only its `typeof`,
    // since the value itself may carry request data.
    if (!(error instanceof Error)) error = new Error('thrown ' + typeof error, { cause: error });
    // A registered hook owns the log (it may log safely or report elsewhere); a hook that throws is always logged.
    if (!scope.hasError && !this.#lifecycle.hasError) console.error('[tupik] ' + ctx.req.method.toUpperCase() + ' ' + pathname + ' failed:', error);
    for (const hooks of [scope, this.#lifecycle]) {
      // Separate guards: a throwing module hook must still reach the global one.
      try {
        const handled = await hooks.runError(error, ctx);
        if (handled !== undefined) return handled;
      } catch (hookError) {
        console.error('[tupik] onError hook threw:', hookError);
      }
    }
    return this.#internalError(error);
  }

  #internalError(error: unknown): Response {
    return internalErrorResponse(error, this.#exposeErrors, this[PROBLEM_ERRORS]);
  }

  /** Terminal handler of the fallback pipeline: 405, automatic OPTIONS or 404. */
  #unmatched(ctx: TupikContext<TDeps, Record<string, unknown>>): Response | Promise<Response> {
    const methods = this.#router.allowedMethods(pathnameOf(ctx.req.url));
    if (methods.length === 0) {
      if (this.#notFound !== undefined) return this.#notFound(ctx);
      return withContextHeaders(errorResponse(this[PROBLEM_ERRORS], 404, 'NOT_FOUND', 'Route not found'), ctx);
    }
    const allow = allowHeader(methods);
    const response =
      ctx.req.method.toUpperCase() === 'OPTIONS'
        ? new Response(null, { status: 204, headers: { allow } })
        : errorResponse(this[PROBLEM_ERRORS], 405, 'METHOD_NOT_ALLOWED', 'Method not allowed', { allow });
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
        cancelBody(response);
        throw error;
      });
  }

  /** True when `start` has a hook to run, here or in a module. */
  get hasStartup(): boolean {
    return this.#scopes.some((scope) => scope.hasStartup);
  }

  /**
   * Runs the `onStartup` hooks once, in order (app, then modules); concurrent
   * calls share the same run. After a failure, the next call tries again.
   * `serve` of `@tupik/node` calls it before listening.
   */
  start(): Promise<void> {
    return (this.#started ??= (async () => {
      try {
        await this.#stopping?.catch(() => undefined);
        for (const scope of this.#scopes) await scope.runStartup(this.#services);
      } catch (error) {
        this.#started = undefined;
        throw error;
      }
    })());
  }

  /**
   * Runs every `onShutdown` hook once, in reverse order, even when one fails:
   * a single failure rejects as it is, several as an `AggregateError`. Does
   * nothing when the app did not start. `serve` of `@tupik/node` calls it once
   * the server is drained.
   */
  stop(): Promise<void> {
    return (this.#stopping ??= (async () => {
      try {
        const started = await this.#started?.then(() => true, () => false);
        this.#started = undefined;
        if (started) await runAll(this.#scopes.map((scope) => () => scope.runShutdown(this.#services)).reverse());
      } finally {
        this.#stopping = undefined;
      }
    })());
  }

  #pipelineFor(entry: RouteEntry<TDeps>): RoutePipeline<TDeps> {
    if (entry.version === this.#middlewares.length) return entry.pipeline;

    // Without middleware the route's own runner is used as is.
    entry.pipeline = this.#middlewares.length === 0 ? entry.run : createRunner(this.#middlewares, entry.run);
    entry.version = this.#middlewares.length;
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

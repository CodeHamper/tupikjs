import { planAccess } from './access.js';
import type { Access, AccessKeyword, AuthOf, EffectiveAuth, PrincipalFor } from './access.js';
import type { ErrorCodes, ErrorDefinition } from './catalog.js';
import { declareMeta } from './compile.js';
import { Lifecycle } from './lifecycle.js';
import type { ErrorHook, RequestHook, SendHook, ShutdownHook, StartupHook } from './lifecycle.js';
import { collectTags } from './meta.js';
import type {
  Handler,
  HandlerResult,
  HTTPMethod,
  InferRouteOutput,
  JoinPath,
  MiddlewareHandler,
  NormalizePrefix,
  RegisteredPrincipal,
  RouteContract,
  RouteInput,
  RouteSchema,
  RouteTypeInfo,
} from './types.js';

/** Route `access` option: required unless the module declares a default. */
type AccessOption<TAccess, TDefaultAuth> = [TDefaultAuth] extends [undefined] ? { access: TAccess } : { access?: TAccess };

export type RouteOptions<
  TDeps extends Record<string, unknown>,
  TSchema extends RouteSchema = RouteSchema,
  TResult extends HandlerResult = HandlerResult,
  TPrincipal = unknown,
  TAccess = Access,
  TErrors extends readonly ErrorDefinition[] = readonly [],
  TDefaultAuth = undefined,
> = {
  schema?: TSchema;
  /**
   * Largest JSON body of this route, in bytes (413 above it), instead of `createApp({ bodyLimit })`: higher for an
   * import, lower for a login. The limit of the server in front (`serve({ bodyLimit })`, 1 MiB) still applies.
   */
  bodyLimit?: number;
  /** Error codes the handler may raise with `ctx.fail` (from `defineErrors`). */
  errors?: TErrors;
  /** Free-form marks for `RouteMeta.tags` (audits, docs). */
  tags?: readonly string[];
  handler: Handler<TDeps, TSchema, TResult, PrincipalFor<EffectiveAuth<TAccess, TDefaultAuth>, TPrincipal>, ErrorCodes<TErrors>>;
} & AccessOption<TAccess, TDefaultAuth>;

/** Options of a declared route once its types are erased (the engine's view). */
interface AnyRouteOptions {
  readonly schema?: RouteSchema;
  readonly bodyLimit?: number;
  readonly errors?: readonly ErrorDefinition[];
  readonly tags?: readonly string[];
  readonly access?: unknown;
  readonly handler: (ctx: never) => unknown;
}

/** Access rule accepted by a route of a module (policy context typed by the route schema). */
type RouteAccess<TDeps extends Record<string, unknown>, TSchema extends RouteSchema, TPrincipal> = Access<
  TDeps,
  RouteInput<TSchema>,
  TPrincipal
>;

/**
 * Builder type after declaring one more route (type-level only). Routes whose
 * prefix or path is the wide `string` (e.g. `createModule<Deps>('/users')`,
 * where `TPrefix` cannot be inferred) are left out of the route union: their
 * pattern (`${string}/:id`) would otherwise accept arbitrary paths in the
 * typed client. Pass the prefix as a type argument to keep them typed:
 * `createModule<Deps, '/users'>('/users')`.
 */
export type WithRoute<
  TDeps extends Record<string, unknown>,
  TRoutes,
  TPrefix extends string,
  TMethod extends HTTPMethod,
  TPath extends string,
  TSchema extends RouteSchema,
  TResult,
  TPrincipal,
  TDefaultAuth,
  TErrors,
> = ModuleBuilder<
  TDeps,
  string extends TPrefix
    ? TRoutes
    : string extends TPath
      ? TRoutes
      : TRoutes | RouteTypeInfo<TMethod, JoinPath<TPrefix, TPath>, TSchema, InferRouteOutput<TSchema, TResult>, TErrors>,
  TPrefix,
  TPrincipal,
  TDefaultAuth
>;

function normalizePrefix(prefix: string): string {
  if (prefix === '' || prefix === '/') return '';
  if (!prefix.startsWith('/')) {
    throw new Error('Module prefix must start with "/"');
  }
  return prefix.endsWith('/') ? prefix.slice(0, -1) : prefix;
}

/**
 * Fluent module builder. `TRoutes` accumulates a `RouteTypeInfo` union for
 * every declared route and `TPrefix` the normalized prefix literal; both are
 * type-only (see the phantom `~routes` member) and power the typed client.
 * Route methods return the same instance at runtime.
 */
export class ModuleBuilder<
  TDeps extends Record<string, unknown> = Record<string, unknown>,
  TRoutes = never,
  TPrefix extends string = string,
  TPrincipal = RegisteredPrincipal,
  TDefaultAuth = undefined,
> {
  /** Phantom carrier for the route type union. Never assigned at runtime. */
  declare readonly '~routes'?: TRoutes;
  /** Phantom (contravariant) principal: `register` checks it against the app's `authenticate`. */
  declare readonly '~principal'?: (principal: TPrincipal) => void;
  /** Phantom default auth level (`undefined`: every route must declare `access`). */
  declare readonly '~defaultAuth'?: TDefaultAuth;
  readonly #prefix: string;
  #access: unknown;
  readonly #middlewares: MiddlewareHandler<TDeps>[] = [];
  readonly #routes: RouteContract<TDeps>[] = [];
  readonly #lifecycle = new Lifecycle<TDeps>();

  constructor(prefix = '', options: ModuleOptions = {}) {
    this.#prefix = normalizePrefix(prefix);
    if (options.access !== undefined) this.#setAccess(options.access);
  }

  get prefix(): string {
    return this.#prefix;
  }

  get routes(): readonly RouteContract<TDeps>[] {
    return [...this.#routes];
  }

  get lifecycle(): Lifecycle<TDeps> {
    return this.#lifecycle;
  }

  use(middleware: MiddlewareHandler<TDeps>): this {
    this.#middlewares.push(middleware);
    return this;
  }

  /**
   * Default access for the routes declared after this call (a route's own
   * `access` wins). Explicit by design: there is no implicit public module.
   */
  access<TAccess extends Access<TDeps, RouteInput<RouteSchema>, TPrincipal>, TSelfRoutes = never>(
    this: { readonly '~routes'?: TSelfRoutes },
    access: TAccess,
  ): ModuleBuilder<TDeps, TSelfRoutes, TPrefix, TPrincipal, AuthOf<TAccess>>;
  access(access: Access<TDeps, RouteInput<RouteSchema>, TPrincipal>): ModuleBuilder<TDeps, unknown, TPrefix, TPrincipal, unknown> {
    return this.#setAccess(access);
  }

  /** Validated now (teaching error at the declaration); stored untyped like route handlers. */
  #setAccess(access: unknown): this {
    planAccess(access, `module ${this.#prefix || '/'}`);
    this.#access = access;
    return this;
  }

  /*
   * Type-cost note: verbs read the accumulated route union from the receiver
   * via `this: { readonly '~routes'?: TSelfRoutes }`, same as
   * `TupikApp.register`. An explicit type argument fixes it to `never`; a
   * union-typed receiver cannot declare further routes — narrow it first.
   */
  get<
    TPath extends string,
    TSchema extends RouteSchema = RouteSchema,
    TResult extends HandlerResult = HandlerResult,
    TAccess extends RouteAccess<TDeps, TSchema, TPrincipal> = RouteAccess<TDeps, TSchema, TPrincipal>,
    TErrors extends readonly ErrorDefinition[] = readonly [],
    TSelfRoutes = never,
  >(
    this: { readonly '~routes'?: TSelfRoutes },
    path: TPath,
    options: RouteOptions<TDeps, TSchema, TResult, TPrincipal, TAccess, TErrors, TDefaultAuth>,
  ): WithRoute<TDeps, TSelfRoutes, TPrefix, 'GET', TPath, TSchema, TResult, TPrincipal, TDefaultAuth, TErrors[number]>;
  get(path: string, options: AnyRouteOptions): this {
    return this.#declare('GET', path, options);
  }

  post<
    TPath extends string,
    TSchema extends RouteSchema = RouteSchema,
    TResult extends HandlerResult = HandlerResult,
    TAccess extends RouteAccess<TDeps, TSchema, TPrincipal> = RouteAccess<TDeps, TSchema, TPrincipal>,
    TErrors extends readonly ErrorDefinition[] = readonly [],
    TSelfRoutes = never,
  >(
    this: { readonly '~routes'?: TSelfRoutes },
    path: TPath,
    options: RouteOptions<TDeps, TSchema, TResult, TPrincipal, TAccess, TErrors, TDefaultAuth>,
  ): WithRoute<TDeps, TSelfRoutes, TPrefix, 'POST', TPath, TSchema, TResult, TPrincipal, TDefaultAuth, TErrors[number]>;
  post(path: string, options: AnyRouteOptions): this {
    return this.#declare('POST', path, options);
  }

  put<
    TPath extends string,
    TSchema extends RouteSchema = RouteSchema,
    TResult extends HandlerResult = HandlerResult,
    TAccess extends RouteAccess<TDeps, TSchema, TPrincipal> = RouteAccess<TDeps, TSchema, TPrincipal>,
    TErrors extends readonly ErrorDefinition[] = readonly [],
    TSelfRoutes = never,
  >(
    this: { readonly '~routes'?: TSelfRoutes },
    path: TPath,
    options: RouteOptions<TDeps, TSchema, TResult, TPrincipal, TAccess, TErrors, TDefaultAuth>,
  ): WithRoute<TDeps, TSelfRoutes, TPrefix, 'PUT', TPath, TSchema, TResult, TPrincipal, TDefaultAuth, TErrors[number]>;
  put(path: string, options: AnyRouteOptions): this {
    return this.#declare('PUT', path, options);
  }

  delete<
    TPath extends string,
    TSchema extends RouteSchema = RouteSchema,
    TResult extends HandlerResult = HandlerResult,
    TAccess extends RouteAccess<TDeps, TSchema, TPrincipal> = RouteAccess<TDeps, TSchema, TPrincipal>,
    TErrors extends readonly ErrorDefinition[] = readonly [],
    TSelfRoutes = never,
  >(
    this: { readonly '~routes'?: TSelfRoutes },
    path: TPath,
    options: RouteOptions<TDeps, TSchema, TResult, TPrincipal, TAccess, TErrors, TDefaultAuth>,
  ): WithRoute<TDeps, TSelfRoutes, TPrefix, 'DELETE', TPath, TSchema, TResult, TPrincipal, TDefaultAuth, TErrors[number]>;
  delete(path: string, options: AnyRouteOptions): this {
    return this.#declare('DELETE', path, options);
  }

  patch<
    TPath extends string,
    TSchema extends RouteSchema = RouteSchema,
    TResult extends HandlerResult = HandlerResult,
    TAccess extends RouteAccess<TDeps, TSchema, TPrincipal> = RouteAccess<TDeps, TSchema, TPrincipal>,
    TErrors extends readonly ErrorDefinition[] = readonly [],
    TSelfRoutes = never,
  >(
    this: { readonly '~routes'?: TSelfRoutes },
    path: TPath,
    options: RouteOptions<TDeps, TSchema, TResult, TPrincipal, TAccess, TErrors, TDefaultAuth>,
  ): WithRoute<TDeps, TSelfRoutes, TPrefix, 'PATCH', TPath, TSchema, TResult, TPrincipal, TDefaultAuth, TErrors[number]>;
  patch(path: string, options: AnyRouteOptions): this {
    return this.#declare('PATCH', path, options);
  }

  head<
    TPath extends string,
    TSchema extends RouteSchema = RouteSchema,
    TResult extends HandlerResult = HandlerResult,
    TAccess extends RouteAccess<TDeps, TSchema, TPrincipal> = RouteAccess<TDeps, TSchema, TPrincipal>,
    TErrors extends readonly ErrorDefinition[] = readonly [],
    TSelfRoutes = never,
  >(
    this: { readonly '~routes'?: TSelfRoutes },
    path: TPath,
    options: RouteOptions<TDeps, TSchema, TResult, TPrincipal, TAccess, TErrors, TDefaultAuth>,
  ): WithRoute<TDeps, TSelfRoutes, TPrefix, 'HEAD', TPath, TSchema, TResult, TPrincipal, TDefaultAuth, TErrors[number]>;
  head(path: string, options: AnyRouteOptions): this {
    return this.#declare('HEAD', path, options);
  }

  options<
    TPath extends string,
    TSchema extends RouteSchema = RouteSchema,
    TResult extends HandlerResult = HandlerResult,
    TAccess extends RouteAccess<TDeps, TSchema, TPrincipal> = RouteAccess<TDeps, TSchema, TPrincipal>,
    TErrors extends readonly ErrorDefinition[] = readonly [],
    TSelfRoutes = never,
  >(
    this: { readonly '~routes'?: TSelfRoutes },
    path: TPath,
    options: RouteOptions<TDeps, TSchema, TResult, TPrincipal, TAccess, TErrors, TDefaultAuth>,
  ): WithRoute<TDeps, TSelfRoutes, TPrefix, 'OPTIONS', TPath, TSchema, TResult, TPrincipal, TDefaultAuth, TErrors[number]>;
  options(path: string, options: AnyRouteOptions): this {
    return this.#declare('OPTIONS', path, options);
  }

  route<
    TMethod extends HTTPMethod,
    TPath extends string,
    TSchema extends RouteSchema = RouteSchema,
    TResult extends HandlerResult = HandlerResult,
    TAccess extends RouteAccess<TDeps, TSchema, TPrincipal> = RouteAccess<TDeps, TSchema, TPrincipal>,
    TErrors extends readonly ErrorDefinition[] = readonly [],
    TSelfRoutes = never,
  >(
    this: { readonly '~routes'?: TSelfRoutes },
    method: TMethod,
    path: TPath,
    options: RouteOptions<TDeps, TSchema, TResult, TPrincipal, TAccess, TErrors, TDefaultAuth>,
  ): WithRoute<TDeps, TSelfRoutes, TPrefix, TMethod, TPath, TSchema, TResult, TPrincipal, TDefaultAuth, TErrors[number]>;
  route(method: HTTPMethod, path: string, options: AnyRouteOptions): this {
    return this.#declare(method, path, options);
  }

  #declare(method: HTTPMethod, path: string, options: AnyRouteOptions): this {
    const resolved = this.#resolve(path);
    const label = method + ' ' + resolved;
    // Route access wins over the module default; `undefined` is rejected by `register`.
    const access = (options.access ?? this.#access) as Access | undefined;
    const errors = options.errors ?? [];
    const contract: RouteContract<TDeps> = {
      method,
      path: resolved,
      bodyLimit: options.bodyLimit,
      middlewares: this.#middlewares.slice(),
      // Registration erases the schema-specific input type. Runtime validation
      // (Step 4) restores the declared shape before the handler runs.
      handler: options.handler as Handler<TDeps, RouteSchema>,
      access,
      meta: declareMeta(access, options.schema, errors, collectTags(this.#middlewares, options.tags ?? []), label),
    };

    if (options.schema !== undefined) contract.schema = options.schema;

    this.#routes.push(contract);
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

  #resolve(path: string): string {
    if (!path.startsWith('/')) {
      throw new Error('Route path must start with "/"');
    }
    if (this.#prefix === '') return path;
    if (path === '/') return this.#prefix;
    return this.#prefix + path;
  }
}

export interface ModuleOptions<TAccess = Access> {
  /** Default access of the module's routes (a route's own `access` wins). */
  readonly access?: TAccess;
}

/**
 * Creates a module. When `TDeps` is passed explicitly (`createModule<Deps>('/x')`)
 * TypeScript cannot infer `TPrefix` (it stays `string`), so the module's routes
 * are not exposed to the typed client; pass the prefix too to keep them typed:
 * `createModule<Deps, '/x'>('/x')`. The third type argument is the principal
 * type (default: `TupikRegister['principal']`). Runtime behaviour is identical.
 *
 * Every route needs `access`; `createModule('/x', { access })` or
 * `.access(...)` sets a module default.
 */
export function createModule<
  TDeps extends Record<string, unknown> = Record<string, unknown>,
>(): ModuleBuilder<TDeps, never, '', RegisteredPrincipal, undefined>;
export function createModule<
  TDeps extends Record<string, unknown> = Record<string, unknown>,
  TPrefix extends string = string,
  TPrincipal = RegisteredPrincipal,
  TAccess extends Access<TDeps, RouteInput<RouteSchema>, TPrincipal> = Access<TDeps, RouteInput<RouteSchema>, TPrincipal>,
>(
  prefix: TPrefix,
  options?: ModuleOptions<TAccess>,
): ModuleBuilder<TDeps, never, NormalizePrefix<TPrefix>, TPrincipal, AccessKeyword extends TAccess ? undefined : AuthOf<TAccess>>;
export function createModule<TDeps extends Record<string, unknown> = Record<string, unknown>>(
  prefix = '',
  options: ModuleOptions = {},
): ModuleBuilder<TDeps, never, string> {
  return new ModuleBuilder<TDeps, never, string>(prefix, options);
}

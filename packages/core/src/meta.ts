import type { AccessKind, AuthLevel } from './access.js';
import type { ErrorDefinition } from './catalog.js';
import type { RouteDataClasses } from './data-classes.js';
import { ROUTE_META } from './internal.js';
import type { CompiledRoute, HTTPMethod, MiddlewareHandler, RouteSchema } from './types.js';

/**
 * Read-only facts about a route, for OpenAPI, audits and agent tooling. Built
 * once at registration; `inspectRoutes` adds the app-level middleware tags.
 */
export interface RouteMeta {
  /** `'public'` also covers `{ auth: 'optional' }` without a check. */
  readonly access: AccessKind;
  /** Whether `authenticate` runs and must return a principal. */
  readonly auth: AuthLevel;
  readonly dataClasses: RouteDataClasses;
  readonly errors: readonly ErrorDefinition[];
  /** Free-form marks: route `tags` plus the `meta.tags` of its middleware (e.g. `'rate-limited'`). */
  readonly tags: ReadonlySet<string>;
  /**
   * Declared response statuses whose schema exposes no field list (an opaque Standard Schema without
   * `schemaConverter` or `classify`'s `fields`), so `'strip'` cannot cut undeclared fields there. Absent when none.
   */
  readonly unshaped?: readonly number[];
}

/** Meta of a declared (not yet registered) route: the access rule may still be missing. */
export type DeclaredRouteMeta = Omit<RouteMeta, 'access' | 'auth'> & {
  readonly access: AccessKind | undefined;
  readonly auth: AuthLevel | undefined;
};

/** A route as `inspectRoutes` reports it (no pipeline). */
export interface RouteInfo {
  readonly method: HTTPMethod;
  readonly path: string;
  readonly schema?: RouteSchema;
  readonly meta: RouteMeta;
}

/**
 * Marks a middleware so every route it guards carries `tags` in its meta,
 * without the core knowing the middleware: `withTags(rateLimit(...), 'rate-limited')`.
 * Returns the same function.
 */
export function withTags<TDeps extends Record<string, unknown>>(
  middleware: MiddlewareHandler<TDeps>,
  ...tags: string[]
): MiddlewareHandler<TDeps> {
  const previous = middleware.meta?.tags ?? [];
  Object.defineProperty(middleware, 'meta', { value: { tags: [...previous, ...tags] }, configurable: true });
  return middleware;
}

/** Union of the tags of `middlewares` and `extra`. */
export function collectTags(middlewares: readonly { readonly meta?: { readonly tags?: readonly string[] } }[], extra: readonly string[] = []): Set<string> {
  const tags = new Set(extra);
  for (const middleware of middlewares) {
    for (const tag of middleware.meta?.tags ?? []) tags.add(tag);
  }
  return tags;
}

/** Every route of `app` with its meta (app-level middleware tags included). */
export function inspectRoutes<TDeps extends Record<string, unknown>>(app: { readonly routes: readonly CompiledRoute<TDeps>[] }): RouteInfo[] {
  return app.routes.map(({ method, path, schema, meta }) => ({ method, path, meta, ...(schema !== undefined && { schema }) }));
}

/**
 * Meta of the route that matched this request (access rule, auth level, data classes, tags), so a middleware can
 * decide by what the route declares: `getRouteMeta(ctx)?.access === 'public'`. `undefined` when no route matched
 * (404/405) or for a context the engine did not build.
 */
export function getRouteMeta(ctx: object): RouteMeta | undefined {
  return (ctx as { [ROUTE_META]?: RouteMeta })[ROUTE_META];
}

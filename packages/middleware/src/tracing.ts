import { RadixRouter, isHttpError, routeDataClasses } from '@tupik/core';
import type { ClassPaths, ErrorDefinition, HTTPMethod, MiddlewareHandler, RouteSchema } from '@tupik/core';
import { createAttributeRedactor, createRuntimeTracer, formatTraceparent, parseTraceparent } from '@tupik/infra';
import type { AttributeValue, SpanContextLike, SpanLike, TracerLike } from '@tupik/infra';
import { sha256Hex } from './crypto.js';
import type { StoreHolder } from './headers.js';
import { getTenantId } from './tenant.js';

/** The slice of a registered route the middleware reads (`app.routes` items match it). */
export interface TraceableRoute {
  readonly method: HTTPMethod;
  readonly path: string;
  readonly schema?: RouteSchema | undefined;
  readonly meta: { readonly errors: readonly ErrorDefinition[] };
}

export interface TracingMiddlewareOptions {
  /** OpenTelemetry tracer (`trace.getTracer('api')`) or any `TracerLike`. Without it the middleware only calls `next`. */
  tracer?: TracerLike;
  /**
   * The app (anything with `routes`), read on the first request: gives the
   * route template (`http.route`, never the raw URL with ids) and the data
   * classes used to clean attributes added with `setTraceAttributes`.
   */
  app: { readonly routes: readonly TraceableRoute[] };
  /** Extra keys redacted from added attributes, on top of `DEFAULT_REDACT_KEYS`. */
  redact?: readonly string[];
  /**
   * Adds `user.hash` = SHA-256 of `salt:id` (never the raw id). Off by default.
   * `id` defaults to `principal.id` (or the principal when primitive).
   */
  principal?: { readonly salt: string; readonly id?: (principal: unknown) => unknown };
  /**
   * Turns the incoming W3C parent into an OTel `Context` (e.g.
   * `(parent) => trace.setSpanContext(context.active(), parent)`). Without it
   * the parent is attached as a span link.
   */
  parentContext?: (parent: SpanContextLike) => unknown;
}

/** OpenTelemetry `SpanKind.SERVER`. */
const SPAN_KIND_SERVER = 1;
/** OpenTelemetry `SpanStatusCode.ERROR`. */
const STATUS_ERROR = 2;
const TRACE = 'tracing';
const KNOWN_METHODS: ReadonlySet<string> = new Set(['GET', 'HEAD', 'POST', 'PUT', 'DELETE', 'CONNECT', 'OPTIONS', 'TRACE', 'PATCH']);

interface TracedRoute {
  readonly path: string;
  readonly clean: Clean;
  readonly errors: readonly { readonly code: string; readonly status: number }[];
}

type Clean = (attributes: Record<string, unknown>) => Record<string, AttributeValue>;

interface ActiveTrace {
  readonly span: SpanLike;
  readonly clean: Clean;
}

/** Every classified field path of a route (inputs and responses), whatever its class. */
function sensitivePaths(route: TraceableRoute): string[] {
  const classes = routeDataClasses(route);
  const groups: ClassPaths[] = [classes.body, classes.query, classes.params, classes.headers, ...Object.values(classes.response ?? {})].filter(
    (paths): paths is ClassPaths => paths !== undefined,
  );
  return groups.flatMap((paths) => Object.values(paths).flat());
}

/** Route lookup built from `app.routes`; rebuilt when routes are added after the first request. */
function createRouteIndex(options: TracingMiddlewareOptions) {
  let router: RadixRouter<TracedRoute> | undefined;
  let size = -1;
  const redact = options.redact ?? [];
  const unmatched = createAttributeRedactor({ redact });

  function build(): RadixRouter<TracedRoute> {
    const routes = options.app.routes;
    if (router !== undefined && routes.length === size) return router;
    router = new RadixRouter<TracedRoute>();
    for (const route of routes) {
      router.insert(route.method, route.path, {
        path: route.path,
        clean: createAttributeRedactor({ redact, sensitive: sensitivePaths(route) }),
        errors: route.meta.errors,
      });
    }
    size = routes.length;
    return router;
  }

  return {
    unmatched,
    find(method: string, url: string): TracedRoute | undefined {
      const routes = build();
      const pathname = new URL(url).pathname;
      try {
        const match = routes.match(method as HTTPMethod, pathname) ?? (method === 'HEAD' ? routes.match('GET', pathname) : null);
        return match?.value;
      } catch {
        // Malformed escapes in the path: the app answers 400; the span stays unnamed.
        return undefined;
      }
    },
  };
}

/** Status the app will answer for a thrown error: `HttpError`, a declared `ctx.fail` code, else 500. */
function statusOf(error: unknown, route: TracedRoute | undefined): number {
  if (isHttpError(error)) return error.status;
  const code = (error as { code?: unknown } | null)?.code;
  return route?.errors.find((definition) => definition.code === code)?.status ?? 500;
}

function defaultPrincipalId(principal: unknown): unknown {
  if (typeof principal === 'object' && principal !== null) return (principal as { id?: unknown }).id;
  return principal;
}

/**
 * One OpenTelemetry SERVER span per request, with HTTP semantic attributes
 * only: `http.request.method`, `http.route` (template), `url.scheme`,
 * `http.response.status_code`, plus `tenant.id` and an optional salted
 * `user.hash`. Query, body, headers and the raw URL are never recorded;
 * errors keep only `error.type`. Attributes added with `setTraceAttributes`
 * go through the shared redaction and the route's `pii`/`health`/`secret`
 * fields. Reads the W3C `traceparent` header. Register it with `app.use`
 * first, so it wraps the other middleware.
 */
export function tracing<TDeps extends Record<string, unknown> = Record<string, unknown>>(
  options: TracingMiddlewareOptions,
): MiddlewareHandler<TDeps> {
  const tracer = options.tracer;
  if (tracer === undefined) return (_ctx, next) => next();
  const runtime = createRuntimeTracer({ tracer, errorDetail: 'name' });
  const index = createRouteIndex(options);
  const principal = options.principal;

  return async (ctx, next) => {
    const method = ctx.req.method.toUpperCase();
    const route = index.find(method, ctx.req.url);
    const attributes: Record<string, unknown> = {
      'http.request.method': KNOWN_METHODS.has(method) ? method : '_OTHER',
      'url.scheme': new URL(ctx.req.url).protocol.slice(0, -1),
    };
    if (route !== undefined) attributes['http.route'] = route.path;
    const parent = parseTraceparent(ctx.req.headers.get('traceparent'));
    const relation =
      parent === undefined ? {} : options.parentContext === undefined ? { links: [{ context: parent }] } : { context: options.parentContext(parent) };

    async function finish(span: SpanLike, status: number): Promise<void> {
      try {
        span.setAttribute('http.response.status_code', status);
        if (status >= 500) span.setStatus?.({ code: STATUS_ERROR });
        const tenantId = getTenantId(ctx);
        if (tenantId !== undefined) span.setAttribute('tenant.id', tenantId);
        const id = principal === undefined || ctx.principal === null ? undefined : (principal.id ?? defaultPrincipalId)(ctx.principal);
        if (principal !== undefined && (typeof id === 'string' || typeof id === 'number')) {
          span.setAttribute('user.hash', await sha256Hex(principal.salt + ':' + String(id)));
        }
      } catch {
        // Instrumentation never changes the answer.
      }
    }

    // A 4xx thrown by the route is an answer, not a span error: it travels out as a value.
    const outcome = await runtime.span(
      route === undefined ? method : method + ' ' + route.path,
      async (span) => {
        ctx.rawStore.set(TRACE, { span, clean: route?.clean ?? index.unmatched } satisfies ActiveTrace);
        try {
          const response = await next();
          await finish(span, response?.status ?? 200);
          return { response };
        } catch (error) {
          const status = statusOf(error, route);
          await finish(span, status);
          if (status >= 500) throw error;
          return { error };
        }
      },
      { attributes, kind: SPAN_KIND_SERVER, ...relation },
    );
    if ('error' in outcome) throw outcome.error;
    return outcome.response;
  };
}

function activeTrace(ctx: StoreHolder): ActiveTrace | undefined {
  return ctx.rawStore.get(TRACE) as ActiveTrace | undefined;
}

/**
 * Adds attributes to the request span, cleaned first: `DEFAULT_REDACT_KEYS`
 * and the route's classified fields become `'[redacted]'`. No-op without `tracing`.
 */
export function setTraceAttributes(ctx: StoreHolder, attributes: Record<string, unknown>): void {
  const trace = activeTrace(ctx);
  if (trace === undefined) return;
  for (const [key, value] of Object.entries(trace.clean(attributes))) trace.span.setAttribute(key, value);
}

/** W3C `traceparent` of the request span, for outgoing calls; `undefined` without `tracing` or a real span. */
export function getTraceparent(ctx: StoreHolder): string | undefined {
  const context = activeTrace(ctx)?.span.spanContext?.();
  return context === undefined ? undefined : formatTraceparent(context);
}

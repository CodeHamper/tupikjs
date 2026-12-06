import type { MiddlewareHandler } from '@tupik/core';
import { applyHeaders, mergeVary } from './headers.js';
import type { HeaderEntries } from './headers.js';
import { checkNumber } from './numeric-options.js';

export type CorsOrigin = string | readonly string[] | ((origin: string) => boolean);

export interface CorsOptions {
  /**
   * Allowed origins. `'*'` (default) answers `*` and never reflects; a string,
   * list or predicate reflects the request `Origin` when it is allowed and adds
   * `vary: origin`. Disallowed origins get no `access-control-allow-origin`
   * (the request is not blocked: the browser enforces the policy).
   * `'*'` cannot be combined with `credentials: true` (throws).
   */
  origin?: CorsOrigin;
  /**
   * Accepts the opaque `Origin: null` (sandboxed iframes, `file:`, some
   * redirects) when the list or predicate allows it. Default `false`: any
   * page can produce `null`, so it is never reflected unless opted in.
   */
  allowNullOrigin?: boolean;
  /** Preflight `access-control-allow-methods`. Default `GET,HEAD,PUT,PATCH,POST,DELETE`. */
  methods?: readonly string[];
  /** Preflight `access-control-allow-headers`. Default: echo `access-control-request-headers`. */
  allowedHeaders?: readonly string[];
  /** `access-control-expose-headers` on actual responses. */
  exposedHeaders?: readonly string[];
  /** Sends `access-control-allow-credentials: true` when `true`. */
  credentials?: boolean;
  /** Preflight `access-control-max-age`, in seconds. */
  maxAge?: number;
}

const DEFAULT_METHODS = 'GET,HEAD,PUT,PATCH,POST,DELETE';

type OriginResolver = (origin: string | null) => { allow: string | undefined; vary: boolean };

function originResolver(origin: CorsOrigin, allowNull: boolean): OriginResolver {
  if (origin === '*') return () => ({ allow: '*', vary: false });
  let allowed: (value: string) => boolean;
  if (typeof origin === 'function') {
    allowed = origin;
  } else if (typeof origin === 'string') {
    allowed = (value) => value === origin;
  } else {
    const set = new Set(origin);
    allowed = (value) => set.has(value);
  }
  return (requestOrigin) => ({
    allow: requestOrigin !== null && (allowNull || requestOrigin !== 'null') && allowed(requestOrigin) ? requestOrigin : undefined,
    vary: true,
  });
}

/**
 * CORS middleware. Preflights (`OPTIONS` + `access-control-request-method`)
 * are answered with `204` without calling `next()`. Registered with
 * `app.use()`, it also sees unmatched `OPTIONS` requests (the engine runs
 * global middleware before its automatic OPTIONS/405/404), so no `OPTIONS`
 * route is needed; on a module (`module.use()`) it only runs for that
 * module's matched routes, so declare `.options('/*path', ...)` there. Other
 * requests get the CORS response headers. Throws at creation for `'*'` with
 * `credentials: true`; the `'null'` origin is refused unless `allowNullOrigin`.
 */
export function cors<TDeps extends Record<string, unknown> = Record<string, unknown>>(
  options: CorsOptions = {},
): MiddlewareHandler<TDeps> {
  const origin = options.origin ?? '*';
  const credentials = options.credentials === true;
  if (origin === '*' && credentials) {
    throw new TypeError(
      "cors: origin '*' cannot be used with credentials: true; list the allowed origins (origin: ['https://app.example'])",
    );
  }
  const resolve = originResolver(origin, options.allowNullOrigin === true);
  const methods = options.methods === undefined ? DEFAULT_METHODS : options.methods.join(',');
  const allowedHeaders = options.allowedHeaders?.join(',');
  const exposed = options.exposedHeaders !== undefined && options.exposedHeaders.length > 0
    ? options.exposedHeaders.join(',')
    : undefined;
  const maxAge = options.maxAge === undefined ? undefined : String(Math.floor(checkNumber('cors', 'maxAge', options.maxAge)));

  return async (ctx, next) => {
    const headers = ctx.req.headers;
    const { allow, vary } = resolve(headers.get('origin'));
    const entries: Array<[string, string]> = [];
    if (allow !== undefined) entries.push(['access-control-allow-origin', allow]);
    if (allow !== undefined && credentials) entries.push(['access-control-allow-credentials', 'true']);

    const requestMethod = headers.get('access-control-request-method');
    if (ctx.req.method.toUpperCase() === 'OPTIONS' && requestMethod !== null) {
      const varyValues = vary ? ['origin'] : [];
      entries.push(['access-control-allow-methods', methods]);
      if (allowedHeaders !== undefined) {
        entries.push(['access-control-allow-headers', allowedHeaders]);
      } else {
        const requested = headers.get('access-control-request-headers');
        if (requested !== null && requested !== '') entries.push(['access-control-allow-headers', requested]);
        varyValues.push('access-control-request-headers');
      }
      if (maxAge !== undefined) entries.push(['access-control-max-age', maxAge]);
      const out = new Headers(ctx.resHeaders);
      for (const [name, value] of entries) out.set(name, value);
      if (varyValues.length > 0) out.set('vary', mergeVary(out.get('vary'), varyValues));
      return new Response(null, { status: 204, headers: out });
    }

    if (exposed !== undefined && allow !== undefined) entries.push(['access-control-expose-headers', exposed]);
    if (vary) entries.push(['vary', 'origin']);
    const final: HeaderEntries = entries;
    // Set on ctx first so error-free `ctx.json()`/`toResponse` results carry them,
    // then make sure a raw `Response` returned by the handler gets them too.
    for (const [name, value] of final) {
      if (name === 'vary') ctx.resHeaders.set('vary', mergeVary(ctx.resHeaders.get('vary'), [value]));
      else ctx.header(name, value);
    }
    const response = await next();
    if (response === undefined) return undefined;
    return applyHeaders(response, final, true);
  };
}

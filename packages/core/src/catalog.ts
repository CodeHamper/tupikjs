import { HttpError } from './errors.js';
import { withContextHeaders } from './internal.js';
import type { RefusalHook } from './lifecycle.js';
import type { TupikContext } from './types.js';

/**
 * Typed error catalog. Codes are declared once (`defineErrors`), listed per
 * route (`errors: [...]`) and raised with `ctx.fail(code)`, which the engine
 * turns into an RFC 9457 `application/problem+json` response carrying `code`.
 */
export interface ErrorDefinition<TCode extends string = string, TStatus extends number = number> {
  readonly code: TCode;
  readonly status: TStatus;
  readonly title: string;
  /** Problem type URI; omitted from the response when absent (RFC 9457 `about:blank`). */
  readonly type?: string;
}

export interface ErrorSpec {
  readonly status: number;
  readonly title: string;
  readonly type?: string;
}

export type ErrorCatalog<TSpecs extends Record<string, ErrorSpec>> = {
  readonly [TCode in keyof TSpecs & string]: ErrorDefinition<TCode, TSpecs[TCode]['status']>;
};

/** Codes of a route's `errors` list. */
export type ErrorCodes<TErrors extends readonly ErrorDefinition[]> = TErrors[number]['code'];

/** `defineErrors({ EMAIL_NAO_VERIFICADO: { status: 403, title: 'E-mail não verificado' } })`. */
export function defineErrors<const TSpecs extends Record<string, ErrorSpec>>(specs: TSpecs): ErrorCatalog<TSpecs> {
  const catalog: Record<string, ErrorDefinition> = {};
  for (const [code, spec] of Object.entries(specs)) {
    if (!Number.isInteger(spec.status) || spec.status < 400 || spec.status > 599) {
      throw new RangeError(`defineErrors: ${code} has status ${spec.status}; use a 4xx or 5xx status`);
    }
    catalog[code] = { code, status: spec.status, title: spec.title, ...(spec.type !== undefined && { type: spec.type }) };
  }
  // Built from `specs` key by key above, so every declared code is present.
  return catalog as ErrorCatalog<TSpecs>;
}

/** Thrown by `ctx.fail`; the engine resolves `code` against the route's `errors`. */
export class RouteFailure extends Error {
  readonly code: string;
  readonly detail: string | undefined;

  constructor(code: string, detail: string | undefined) {
    super(`ctx.fail('${code}')`);
    this.name = 'RouteFailure';
    this.code = code;
    this.detail = detail;
  }
}

export interface Problem {
  readonly status: number;
  readonly title: string;
  readonly code: string;
  readonly type?: string;
  readonly detail?: string;
}

/** RFC 9457 response (`application/problem+json`) with the `code` extension member. */
export function problemResponse(problem: Problem): Response {
  return new Response(JSON.stringify(problem), {
    status: problem.status,
    headers: { 'content-type': 'application/problem+json; charset=utf-8' },
  });
}

/**
 * Answer of a request that validation or `access` refused: what `onRefusal` returns, else `problem`. It is returned,
 * never thrown: the middleware around it must see the status after `await next()` (access log, audit, security
 * headers). A translated answer takes the context headers like any other error answer (no `set-cookie`, see
 * `withContextHeaders`). A hook that throws is logged and the request stays refused.
 */
export function refuse(
  problem: Problem & { readonly errors?: unknown },
  ctx: TupikContext,
  onRefusal: RefusalHook | undefined,
): Response | Promise<Response> {
  const standard = (): Response => withContextHeaders(problemResponse(problem), ctx);
  if (onRefusal === undefined) return standard();
  const { title, status, code, errors: details } = problem;
  return (async () => onRefusal(new HttpError(title, { status, code, details }), ctx))()
    .catch((error: unknown) => console.error('[tupik] onRefusal threw:', error))
    .then((response) => (response instanceof Response ? withContextHeaders(response, ctx, true) : standard()));
}

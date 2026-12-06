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
    catalog[code] = spec.type === undefined
      ? { code, status: spec.status, title: spec.title }
      : { code, status: spec.status, title: spec.title, type: spec.type };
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

/** Response with an RFC 9457 body: the one place that sets the `application/problem+json` media type. */
export function problemJson(body: object, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/problem+json; charset=utf-8' },
  });
}

/** RFC 9457 response (`application/problem+json`) with the `code` extension member. */
export function problemResponse(problem: Problem): Response {
  return problemJson(problem, problem.status);
}

/** Problem for a `ctx.fail` of a declared code. */
export function failureProblem(definition: ErrorDefinition, detail: string | undefined): Problem {
  const problem: { -readonly [K in keyof Problem]: Problem[K] } = {
    status: definition.status,
    title: definition.title,
    code: definition.code,
  };
  if (definition.type !== undefined) problem.type = definition.type;
  if (detail !== undefined) problem.detail = detail;
  return problem;
}

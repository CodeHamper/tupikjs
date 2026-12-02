import type { AccessKind, AuthLevel, ErrorDefinition, RouteMeta } from '@tupik/core';
import type { JsonSchemaObject } from './schema-json.js';

/** Scheme name → required scopes. `[]` on a route means "no auth"; `{}` inside means "auth optional". */
export type OpenApiSecurityRequirement = Record<string, string[]>;

/**
 * Problems the core answers by itself when an access rule denies a request
 * (same codes as `@tupik/core`'s guard). `auth: 'required'` adds the 401.
 */
const UNAUTHORIZED: ErrorDefinition = { code: 'UNAUTHORIZED', status: 401, title: 'Unauthorized' };
const ACCESS_DENIALS: Readonly<Record<AccessKind, readonly ErrorDefinition[]>> = {
  public: [],
  authenticated: [],
  policy: [{ code: 'FORBIDDEN', status: 403, title: 'Forbidden' }],
  owner: [{ code: 'NOT_FOUND', status: 404, title: 'Not Found' }],
};

/** Every problem a route may answer: its access denials plus its declared `errors`. */
export function routeProblems(meta: Pick<RouteMeta, 'access' | 'auth' | 'errors'>): ErrorDefinition[] {
  return [...(meta.auth === 'required' ? [UNAUTHORIZED] : []), ...ACCESS_DENIALS[meta.access], ...meta.errors];
}

/** RFC 9457 problem body schema whose `code` is the enum of `codes`. */
export function problemSchema(codes: readonly string[]): JsonSchemaObject {
  return {
    type: 'object',
    required: ['status', 'title'],
    properties: {
      type: { type: 'string' },
      title: { type: 'string' },
      status: { type: 'integer' },
      detail: { type: 'string' },
      code: codes.length === 0 ? { type: 'string' } : { type: 'string', enum: [...codes] },
    },
  };
}

/** `application/problem+json` responses keyed by status, one per status with every code it may carry. */
export function problemResponses(problems: readonly ErrorDefinition[]): Map<string, Record<string, unknown>> {
  const byStatus = new Map<string, ErrorDefinition[]>();
  for (const problem of problems) {
    const list = byStatus.get(String(problem.status)) ?? [];
    if (!list.some((known) => known.code === problem.code)) list.push(problem);
    byStatus.set(String(problem.status), list);
  }
  const responses = new Map<string, Record<string, unknown>>();
  for (const [status, list] of byStatus) {
    responses.set(status, {
      description: [...new Set(list.map((problem) => problem.title))].join('; '),
      content: { 'application/problem+json': { schema: problemSchema(list.map((problem) => problem.code)) } },
    });
  }
  return responses;
}

const SECURITY_BY_AUTH: Readonly<Record<AuthLevel, (scheme: string) => OpenApiSecurityRequirement[]>> = {
  none: () => [],
  optional: (scheme) => [{}, { [scheme]: [] }],
  required: (scheme) => [{ [scheme]: [] }],
};

/** Security requirement of an auth level under `scheme`. */
export function securityFor(auth: AuthLevel, scheme: string): OpenApiSecurityRequirement[] {
  return SECURITY_BY_AUTH[auth](scheme);
}

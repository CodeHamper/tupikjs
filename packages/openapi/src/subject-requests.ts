import { createModule } from '@tupik/core';
import type { Access, TupikContext } from '@tupik/core';

/** Tags that mark the subject request routes, read by `buildDataMap`. */
export const SUBJECT_REQUEST_TAGS = {
  export: 'subject-request:export',
  erase: 'subject-request:erase',
} as const;

export type SubjectRequestKind = keyof typeof SUBJECT_REQUEST_TAGS;

type AnyContext = TupikContext<Record<string, unknown>, { params: Record<string, string> }>;

export interface SubjectRequestOptions {
  /** Every personal data record of the subject (JSON-serialisable). */
  readonly export: (subjectId: string, ctx: AnyContext) => unknown;
  /** Deletes or anonymises the subject's data (may enqueue the work). */
  readonly erase: (subjectId: string, ctx: AnyContext) => unknown;
  /** Who may call the routes. Default `'authenticated'`; `'public'` is refused. */
  readonly access?: Access;
  /** Route prefix. Default `'/privacy'` (`GET /privacy/export`, `DELETE /privacy/data`). */
  readonly prefix?: string;
  /** Subject of the request. Default: the principal id (`principal.id`, or a string principal). */
  readonly subjectId?: (ctx: AnyContext) => string;
}

function principalSubject(ctx: AnyContext): string {
  const principal: unknown = ctx.principal;
  const id = typeof principal === 'object' && principal !== null ? (principal as { id?: unknown }).id : principal;
  if (typeof id !== 'string' || id === '') {
    throw new TypeError('defineSubjectRequests: the principal has no string id; return { id } from authenticate or pass subjectId: (ctx) => ...');
  }
  return id;
}

/**
 * Routes for data subject requests (LGPD art. 18, GDPR arts. 15, 17 and 20):
 * `GET <prefix>/export` answers `{ subjectId, exportedAt, data }` with
 * `cache-control: no-store`; `DELETE <prefix>/data` runs `erase` and answers
 * 202. Both need a principal and are tagged so `tupik data-map` lists them.
 */
export function defineSubjectRequests(options: SubjectRequestOptions) {
  const access = options.access ?? 'authenticated';
  if (access === 'public') {
    throw new TypeError("defineSubjectRequests: access 'public' would let anyone export or erase personal data; use 'authenticated' or a policy");
  }
  if (typeof access === 'object' && access.auth === 'optional') {
    throw new TypeError("defineSubjectRequests: access { auth: 'optional' } lets anonymous requests reach the subject routes; use 'authenticated' or a policy");
  }
  const subjectOf = options.subjectId ?? principalSubject;

  return createModule(options.prefix ?? '/privacy')
    .access(access)
    .get('/export', {
      tags: [SUBJECT_REQUEST_TAGS.export],
      handler: async (ctx) => {
        const subjectId = subjectOf(ctx);
        const data: unknown = await options.export(subjectId, ctx);
        return ctx.header('cache-control', 'no-store').json({ subjectId, exportedAt: new Date().toISOString(), data });
      },
    })
    .delete('/data', {
      tags: [SUBJECT_REQUEST_TAGS.erase],
      handler: async (ctx) => {
        const subjectId = subjectOf(ctx);
        await options.erase(subjectId, ctx);
        return ctx.status(202).json({ subjectId, requestedAt: new Date().toISOString() });
      },
    });
}

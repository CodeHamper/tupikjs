import { refuse } from './catalog.js';
import type { RefusalHook } from './lifecycle.js';
import type { Handler, HandlerResult, RouteSchema, TupikContext } from './types.js';

/**
 * Route access rules. Every route declares one (or inherits its module's
 * default): there is no implicit "public". The engine runs the rule after the
 * app and module middleware, right before the handler.
 */
export type AccessKind = 'public' | 'authenticated' | 'policy' | 'owner';

/** Whether `authenticate` runs (`optional`) and must yield a principal (`required`). */
export type AuthLevel = 'none' | 'optional' | 'required';

/** `true` grants, `false` (or anything that is not `true`) answers 403, a `Response` is sent as is. */
export type PolicyResult = boolean | Response;

type InputShape = { body?: unknown; query?: unknown; params?: unknown; headers?: unknown };

export type AccessPolicy<
  TDeps extends Record<string, unknown> = Record<string, unknown>,
  TInput extends InputShape = Record<string, unknown>,
  TPrincipal = unknown,
> = (ctx: TupikContext<TDeps, TInput, TPrincipal>) => PolicyResult | Promise<PolicyResult>;

/** Anonymous requests pass; `ctx.principal` is the principal or `null`. */
export interface OptionalAuthAccess<
  TDeps extends Record<string, unknown> = Record<string, unknown>,
  TInput extends InputShape = Record<string, unknown>,
  TPrincipal = unknown,
> {
  readonly auth: 'optional';
  readonly check?: AccessPolicy<TDeps, TInput, TPrincipal | null>;
}

/** A principal is required (401 otherwise); `check` and `owner` run in that order. */
export interface RequiredAuthAccess<
  TDeps extends Record<string, unknown> = Record<string, unknown>,
  TInput extends InputShape = Record<string, unknown>,
  TPrincipal = unknown,
> {
  readonly auth?: 'required' | undefined;
  readonly check?: AccessPolicy<TDeps, TInput, TPrincipal>;
  /**
   * Owner id of the requested record (BOLA guard), compared with the
   * principal id (`principal.id`, or `createApp({ principalId })`).
   * `undefined`/`null` means "no such record" (404).
   */
  readonly owner?: (ctx: TupikContext<TDeps, TInput, TPrincipal>) => unknown;
  /** Status for a record owned by someone else. Default 404 (existence is not revealed). */
  readonly ownerMismatch?: 403 | 404;
}

/**
 * Type-only `auth?: undefined` on the non-object forms: with it every member
 * of `Access` can be discriminated by `auth`, so an object literal without
 * `auth` (`{ check: (ctx) => ... }`) is contextually typed as the required rule.
 */
type WithoutAuth = { readonly auth?: undefined };

/** `'public'` (no principal) or `'authenticated'` (principal required). */
export type AccessKeyword = ('public' | 'authenticated') & WithoutAuth;

export type Access<
  TDeps extends Record<string, unknown> = Record<string, unknown>,
  TInput extends InputShape = Record<string, unknown>,
  TPrincipal = unknown,
> =
  | AccessKeyword
  | (AccessPolicy<TDeps, TInput, TPrincipal> & WithoutAuth)
  | OptionalAuthAccess<TDeps, TInput, TPrincipal>
  | RequiredAuthAccess<TDeps, TInput, TPrincipal>;

/** Auth level of an access rule, at the type level. */
export type AuthOf<TAccess> = TAccess extends 'public'
  ? 'none'
  : TAccess extends { readonly auth: 'optional' }
    ? 'optional'
    : 'required';

/**
 * Auth level of a route: its own `access`, else the module default. An
 * omitted `access` leaves `TAccess` at its whole constraint, which (unlike any
 * declared rule) contains both keywords.
 */
export type EffectiveAuth<TAccess, TDefaultAuth> = AccessKeyword extends TAccess ? TDefaultAuth : AuthOf<TAccess>;

/** `ctx.principal` type for an auth level. */
export type PrincipalFor<TAuth, TPrincipal> = TAuth extends 'none'
  ? null
  : TAuth extends 'optional'
    ? TPrincipal | null
    : TPrincipal;

export type Authenticate<TDeps extends Record<string, unknown> = Record<string, unknown>, TPrincipal = unknown> = (
  ctx: TupikContext<TDeps, Record<string, unknown>>,
) => TPrincipal | null | undefined | Promise<TPrincipal | null | undefined>;

type AnyContext = TupikContext<Record<string, unknown>, Record<string, unknown>>;
type AnyCheck = (ctx: AnyContext) => unknown;

/** Normalized rule the engine executes. */
export interface AccessPlan {
  readonly kind: AccessKind;
  readonly auth: AuthLevel;
  readonly check: AnyCheck | undefined;
  readonly owner: AnyCheck | undefined;
  readonly ownerMismatch: 403 | 404;
}

const PUBLIC: AccessPlan = { kind: 'public', auth: 'none', check: undefined, owner: undefined, ownerMismatch: 404 };
const AUTHENTICATED: AccessPlan = { ...PUBLIC, kind: 'authenticated', auth: 'required' };

function optionalFunction(value: unknown, label: string, name: string): AnyCheck | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== 'function') throw new TypeError(`${label}: access.${name} must be a function (ctx) => ...`);
  // Checked to be callable; it receives the route context like a handler.
  return value as AnyCheck;
}

/** Validates a declared rule. Every message names the route and the fix. */
export function planAccess(access: unknown, label: string): AccessPlan {
  if (access === undefined) {
    throw new TypeError(
      `${label} has no access rule: declare access: 'public' or a policy ` +
        "(route option `access`, or a module default with createModule(prefix, { access }) / module.access(...))",
    );
  }
  if (access === 'public') return PUBLIC;
  if (access === 'authenticated') return AUTHENTICATED;
  if (typeof access === 'function') return { ...AUTHENTICATED, kind: 'policy', check: optionalFunction(access, label, 'check') };
  if (typeof access !== 'object' || access === null) {
    throw new TypeError(
      `${label} has an unknown access rule ${JSON.stringify(access)}: use 'public', 'authenticated', ` +
        'a policy function (ctx) => boolean, or { auth, check, owner }',
    );
  }
  const rule = access as { auth?: unknown; check?: unknown; owner?: unknown; ownerMismatch?: unknown };
  const auth = rule.auth ?? 'required';
  if (auth !== 'required' && auth !== 'optional') {
    throw new TypeError(`${label}: access.auth must be 'required' or 'optional' (got ${JSON.stringify(rule.auth)})`);
  }
  const check = optionalFunction(rule.check, label, 'check');
  const owner = optionalFunction(rule.owner, label, 'owner');
  if (owner !== undefined && auth === 'optional') {
    throw new TypeError(`${label}: access.owner needs a principal; remove auth: 'optional' (owner implies a signed-in user)`);
  }
  const ownerMismatch = rule.ownerMismatch ?? 404;
  if (ownerMismatch !== 403 && ownerMismatch !== 404) {
    throw new TypeError(`${label}: access.ownerMismatch must be 403 or 404`);
  }
  const kind: AccessKind = owner !== undefined ? 'owner' : check !== undefined ? 'policy' : auth === 'optional' ? 'public' : 'authenticated';
  return { kind, auth, check, owner, ownerMismatch };
}

/** Standard answers of a refused access rule (and of a refused request with no principal, see `accessFirst`). */
export const DENIALS = {
  401: { status: 401, title: 'Unauthorized', code: 'UNAUTHORIZED' },
  403: { status: 403, title: 'Forbidden', code: 'FORBIDDEN' },
  404: { status: 404, title: 'Not Found', code: 'NOT_FOUND' },
} as const;

/** Default principal id: `principal.id` for objects, the value itself for primitives. */
export function defaultPrincipalId(principal: unknown): unknown {
  return typeof principal === 'object' && principal !== null ? (principal as { id?: unknown }).id : principal;
}

export interface GuardOptions {
  readonly plan: AccessPlan;
  readonly authenticate: Authenticate | undefined;
  readonly principalId: (principal: unknown) => unknown;
  readonly label: string;
  readonly onRefusal: RefusalHook | undefined;
}

/**
 * Wraps a handler with its access rule. Public routes keep the bare handler,
 * so they pay nothing. Order: authenticate (401; `ctx.getPrincipal()`, so a
 * middleware that already asked reuses its result) → `check` (403 or its
 * Response) → `owner` (404, or `ownerMismatch`) → handler.
 */
export function guardHandler<TDeps extends Record<string, unknown>>(
  handler: Handler<TDeps, RouteSchema>,
  options: GuardOptions,
): Handler<TDeps, RouteSchema> {
  const { plan, authenticate, principalId, label, onRefusal } = options;
  if (plan.auth === 'none') return handler;
  if (authenticate === undefined) {
    throw new TypeError(
      `${label} needs a principal (access '${plan.kind}') but the app has no authenticate: ` +
        'pass createApp({ authenticate }) returning the principal or null',
    );
  }

  return async (ctx): Promise<HandlerResult> => {
    // The engine context is untyped here; the declared rule types it for users.
    const anyCtx = ctx as unknown as AnyContext;
    const principal: unknown = await anyCtx.getPrincipal();
    (anyCtx as { principal: unknown }).principal = principal;
    if (principal === null && plan.auth === 'required') return refuse(DENIALS[401], anyCtx, onRefusal);
    if (plan.check !== undefined) {
      const result = await plan.check(anyCtx);
      if (result instanceof Response) return result;
      if (result !== true) return refuse(DENIALS[403], anyCtx, onRefusal);
    }
    if (plan.owner !== undefined) {
      const owner = await plan.owner(anyCtx);
      if (owner === undefined || owner === null) return refuse(DENIALS[404], anyCtx, onRefusal);
      const id = principalId(principal);
      if (id === undefined || id === null) {
        throw new TypeError(
          `${label}: access.owner needs the principal id; return { id } from authenticate or pass createApp({ principalId })`,
        );
      }
      if (owner !== id) return refuse(DENIALS[plan.ownerMismatch], anyCtx, onRefusal);
    }
    return handler(ctx);
  };
}

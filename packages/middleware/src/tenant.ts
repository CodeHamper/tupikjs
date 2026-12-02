import type { MiddlewareHandler, TupikContext } from '@tupik/core';
import { problem } from './headers.js';
import type { Awaitable, StoreHolder } from './headers.js';

type TenantContext<TDeps extends Record<string, unknown>> = TupikContext<TDeps, Record<string, unknown>>;

interface TenantOptionsBase<TTenant, TDeps extends Record<string, unknown>> {
  /**
   * Mandatory: proves the caller may act on `tenantId` (membership check,
   * workspace lookup) and returns the tenant. `false`/`null`/`undefined`
   * answers `403 TENANT_FORBIDDEN`. A raw header is never trusted.
   */
  verify: (ctx: TenantContext<TDeps>, tenantId: string) => Awaitable<TTenant | false | null | undefined>;
  /** Without a tenant id: `true` (default) answers `400 TENANT_REQUIRED`, `false` continues without one. */
  required?: boolean;
  /** Accepted id format. Default `/^[A-Za-z0-9_-]{1,128}$/`. */
  pattern?: RegExp;
}

/** Where the tenant id comes from. */
export type TenantOptions<TTenant, TDeps extends Record<string, unknown> = Record<string, unknown>> = TenantOptionsBase<TTenant, TDeps> &
  (
    | { from: 'header'; /** Default `x-workspace-id`. */ header?: string }
    | { from: 'subdomain'; /** The label right before it is the id: `acme.app.example.com` → `acme`. */ baseDomain: string }
    | { from: (ctx: TenantContext<TDeps>) => string | undefined }
  );

export type TenantMiddleware<TTenant, TDeps extends Record<string, unknown> = Record<string, unknown>> = MiddlewareHandler<TDeps> & {
  /** Verified tenant of the request (`undefined` only when `required: false` and none was sent). */
  get(ctx: StoreHolder): TTenant | undefined;
};

const TENANT = 'tenant';
const DEFAULT_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;

interface StoredTenant {
  readonly id: string;
  readonly value: unknown;
}

function isStoredTenant(value: unknown): value is StoredTenant {
  return typeof value === 'object' && value !== null && typeof (value as { id?: unknown }).id === 'string';
}

function sourceOf<TTenant, TDeps extends Record<string, unknown>>(
  options: TenantOptions<TTenant, TDeps>,
): (ctx: TenantContext<TDeps>) => string | undefined {
  const { from } = options;
  if (typeof from === 'function') return from;
  if (from === 'header') {
    const header = ('header' in options ? options.header : undefined) ?? 'x-workspace-id';
    return (ctx) => ctx.req.headers.get(header) ?? undefined;
  }
  if (from === 'subdomain') {
    const base = 'baseDomain' in options ? options.baseDomain : undefined;
    if (typeof base !== 'string' || base === '') throw new TypeError("tenant: from: 'subdomain' needs baseDomain");
    const suffix = '.' + base.toLowerCase();
    return (ctx) => {
      const host = new URL(ctx.req.url).hostname.toLowerCase();
      if (!host.endsWith(suffix)) return undefined;
      const label = host.slice(0, -suffix.length);
      return label.includes('.') ? undefined : label;
    };
  }
  throw new TypeError("tenant: from must be 'header', 'subdomain' or a function");
}

/**
 * Resolves the tenant (workspace) of each request from a header, a subdomain
 * or a function, then calls the mandatory `verify` before anything else
 * runs: the factory throws without it, so a forged `x-workspace-id` can never
 * reach a handler unchecked. Read it with `tenants.get(ctx)` (typed) or the
 * id with `getTenantId(ctx)` (used by `audit`).
 */
export function tenant<TTenant, TDeps extends Record<string, unknown> = Record<string, unknown>>(
  options: TenantOptions<TTenant, TDeps>,
): TenantMiddleware<TTenant, TDeps> {
  if (typeof options?.verify !== 'function') {
    throw new TypeError('tenant: verify(ctx, tenantId) is required; a tenant id from the request is never trusted as is');
  }
  const { verify } = options;
  const read = sourceOf(options);
  const required = options.required !== false;
  const pattern = options.pattern ?? DEFAULT_PATTERN;

  const handler: MiddlewareHandler<TDeps> = async (ctx, next) => {
    const id = read(ctx);
    if (id === undefined || id === '') {
      if (required) return problem(400, 'TENANT_REQUIRED', 'Tenant is required');
      return next();
    }
    if (!pattern.test(id)) return problem(400, 'TENANT_INVALID', 'Tenant id is malformed');
    const value = await verify(ctx, id);
    if (value === false || value === null || value === undefined) return problem(403, 'TENANT_FORBIDDEN', 'Tenant not allowed');
    const stored: StoredTenant = { id, value };
    ctx.rawStore.set(TENANT, stored);
    return next();
  };
  return Object.assign(handler, {
    get(ctx: StoreHolder): TTenant | undefined {
      const stored = ctx.rawStore.get(TENANT);
      // Only this middleware writes the key, with the value `verify` returned.
      return isStoredTenant(stored) ? (stored.value as TTenant) : undefined;
    },
  });
}

/** Verified tenant id of the request (from `tenant()`), or `undefined`. */
export function getTenantId(ctx: StoreHolder): string | undefined {
  const stored = ctx.rawStore.get(TENANT);
  return isStoredTenant(stored) ? stored.id : undefined;
}

import type { MiddlewareHandler, TupikContext } from '@tupik/core';
import { fromBase64, secretEqual } from './crypto.js';
import { problem } from './headers.js';
import type { Awaitable } from './headers.js';

type BasicContext<TDeps extends Record<string, unknown>> = TupikContext<TDeps, Record<string, unknown>>;

interface BasicAuthBase {
  /** `realm` of the challenge. Default `'Restricted'`. No quotes, backslashes or control characters. */
  realm?: string;
}

/** Fixed users (`username → password`) or a `verify` function; exactly one of them. */
export type BasicAuthOptions<TDeps extends Record<string, unknown> = Record<string, unknown>> = BasicAuthBase &
  (
    | { users: Readonly<Record<string, string>>; verify?: never }
    | { verify: (username: string, password: string, ctx: BasicContext<TDeps>) => Awaitable<boolean>; users?: never }
  );

const decoder = new TextDecoder('utf-8', { fatal: true });

function credentials(header: string | null): { username: string; password: string } | undefined {
  if (header === null) return undefined;
  const match = /^Basic +([A-Za-z0-9+/]+=*) *$/i.exec(header);
  const bytes = match?.[1] === undefined ? undefined : fromBase64(match[1]);
  if (bytes === undefined) return undefined;
  let text: string;
  try {
    text = decoder.decode(bytes);
  } catch {
    return undefined;
  }
  const colon = text.indexOf(':');
  if (colon < 0) return undefined;
  return { username: text.slice(0, colon), password: text.slice(colon + 1) };
}

/** Checks every configured user so the time does not depend on which name matched. */
async function matchUsers(users: ReadonlyArray<readonly [string, string]>, username: string, password: string): Promise<boolean> {
  let ok = false;
  for (const [name, secret] of users) {
    const [sameName, samePassword] = await Promise.all([secretEqual(name, username), secretEqual(secret, password)]);
    if (sameName && samePassword) ok = true;
  }
  return ok;
}

/**
 * HTTP Basic authentication (RFC 7617) for internal tools and staging.
 * Credentials are compared in constant time; failures answer `401
 * UNAUTHORIZED` with `WWW-Authenticate: Basic realm="...", charset="UTF-8"`.
 * Only over HTTPS: Basic sends the password on every request.
 */
export function basicAuth<TDeps extends Record<string, unknown> = Record<string, unknown>>(
  options: BasicAuthOptions<TDeps>,
): MiddlewareHandler<TDeps> {
  const realm = options?.realm ?? 'Restricted';
  if (typeof realm !== 'string' || /["\\\x00-\x1f\x7f]/.test(realm)) {
    throw new TypeError('basicAuth: realm must not contain quotes, backslashes or control characters');
  }
  const { users, verify } = options;
  let check: (username: string, password: string, ctx: BasicContext<TDeps>) => Awaitable<boolean>;
  if (typeof verify === 'function') check = verify;
  else if (users !== undefined && Object.keys(users).length > 0) {
    const entries = Object.entries(users);
    check = (username, password) => matchUsers(entries, username, password);
  } else throw new TypeError('basicAuth: pass a non-empty users map or a verify function');
  const challenge: ReadonlyArray<readonly [string, string]> = [['www-authenticate', `Basic realm="${realm}", charset="UTF-8"`]];

  return async (ctx, next) => {
    const given = credentials(ctx.req.headers.get('authorization'));
    if (given === undefined || !(await check(given.username, given.password, ctx))) {
      return problem(401, 'UNAUTHORIZED', 'Authentication required', challenge);
    }
    return next();
  };
}

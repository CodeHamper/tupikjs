import { parseCookies, serializeCookie } from '@tupik/core';
import type { MiddlewareHandler, TupikContext } from '@tupik/core';
import { jsonError, writeSetCookies } from './headers.js';
import { checkKeyContext, hmacKey } from './hmac-key.js';
import { base64UrlDecode, base64UrlEncode } from './jwt.js';

export interface CsrfOptions<TDeps extends Record<string, unknown> = Record<string, unknown>> {
  /** HMAC secret (UTF-8), at least 32 bytes. */
  secret: string;
  /**
   * Derives the HMAC key from the secret and this label (see `deriveHmacKey`), so the same secret used elsewhere (`jwt`,
   * another service) gives another key. Setting or changing it is like changing the secret: tokens already issued stop
   * validating, and the next safe request gets a new one. Default: none, the secret is the key.
   */
  keyContext?: string;
  /**
   * Session id of the request. It enters the HMAC, so a token only validates
   * for the session that received it; a stale token is rejected on unsafe
   * methods and replaced on safe ones. `undefined` means "no session"
   * (anonymous token). Pass the `session()` middleware itself (anything with
   * an `id(ctx)` method) or a function; register the session middleware first.
   */
  session?: CsrfSessionSource<TDeps>;
  /** Cookie carrying the signed token. Default `__Host-tupik_csrf` (Secure, Path=/, no Domain). */
  cookieName?: string;
  /** Request header that must echo the cookie. Default `x-csrf-token`. */
  headerName?: string;
  /**
   * Exact `Origin` values accepted on unsafe requests: any other Origin gets
   * 403. Requests without `Origin` are judged by `Sec-Fetch-Site` (see `csrf`).
   */
  origins?: readonly string[];
  /** Emits `Secure` on the cookie. Default `true`; `false` needs a `cookieName` without `__Host-`. */
  secure?: boolean;
  /** Cookie `SameSite` attribute. Default `Lax`. `None` requires `secure`. */
  sameSite?: 'Strict' | 'Lax' | 'None';
}

type CsrfContext<TDeps extends Record<string, unknown>> = TupikContext<TDeps, Record<string, unknown>>;
type SessionIdReader<TDeps extends Record<string, unknown>> = (
  ctx: CsrfContext<TDeps>,
) => string | undefined | Promise<string | undefined>;

/** A session id reader, or an object exposing one as `id` (the `session()` middleware). */
export type CsrfSessionSource<TDeps extends Record<string, unknown> = Record<string, unknown>> =
  | SessionIdReader<TDeps>
  | { id: SessionIdReader<TDeps> };

/** The `id` method wins: the `session()` middleware is itself a function. */
function sessionReader<TDeps extends Record<string, unknown>>(
  source: CsrfSessionSource<TDeps> | undefined,
): SessionIdReader<TDeps> | undefined {
  if (source === undefined) return undefined;
  if ('id' in source && typeof source.id === 'function') {
    const owner = source;
    return (ctx) => owner.id(ctx);
  }
  if (typeof source === 'function') return source;
  throw new TypeError('csrf: session must be a function or an object with an id(ctx) method');
}

/** RFC 9110 token: a valid cookie or header name, with no whitespace or separators. */
const TOKEN = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const DEFAULT_COOKIE = '__Host-tupik_csrf';
const DEFAULT_HEADER = 'x-csrf-token';
const SAFE_METHODS: ReadonlySet<string> = new Set(['GET', 'HEAD', 'OPTIONS', 'TRACE']);
/** `Sec-Fetch-Site` values that cannot come from a cross-site attacker page. */
const TRUSTED_FETCH_SITES: ReadonlySet<string> = new Set(['same-origin', 'same-site', 'none']);
const NONCE_BYTES = 32;
/** Same floor as `jwt`: a short HMAC key is brute-forceable from observed tokens. */
const CSRF_MIN_SECRET_BYTES = 32;
const SIGNATURE_BYTES = 32;
const encoder = new TextEncoder();

function readName(value: string | undefined, fallback: string, option: string): string {
  const resolved = value === undefined ? fallback : value;
  if (typeof resolved !== 'string' || !TOKEN.test(resolved)) {
    throw new TypeError(`csrf: ${option} must be a non-empty HTTP token`);
  }
  return resolved;
}

/** Splits `nonce.signature` and rejects any token whose parts are not the expected sizes. */
function splitToken(token: string): { nonce: string; signature: Uint8Array<ArrayBuffer> } | undefined {
  const separator = token.indexOf('.');
  if (separator <= 0 || separator !== token.lastIndexOf('.')) return undefined;
  const nonce = token.slice(0, separator);
  const encodedSignature = token.slice(separator + 1);
  if (nonce === '' || encodedSignature === '') return undefined;
  try {
    const nonceBytes = base64UrlDecode(nonce);
    const signature = base64UrlDecode(encodedSignature);
    if (nonceBytes.length !== NONCE_BYTES || signature.length !== SIGNATURE_BYTES) return undefined;
    return { nonce, signature };
  } catch {
    return undefined;
  }
}

/** HMAC input: the fixed-length nonce, then the session id (empty when anonymous). */
function signedMessage(nonce: string, session: string): Uint8Array<ArrayBuffer> {
  return encoder.encode(nonce + '.' + session);
}

async function issueToken(key: CryptoKey, session: string): Promise<string> {
  const nonce = base64UrlEncode(crypto.getRandomValues(new Uint8Array(NONCE_BYTES)));
  const signature = await crypto.subtle.sign('HMAC', key, signedMessage(nonce, session));
  return nonce + '.' + base64UrlEncode(new Uint8Array(signature));
}

async function verifyToken(token: string, key: CryptoKey, session: string): Promise<boolean> {
  const parts = splitToken(token);
  if (parts === undefined) return false;
  // `subtle.verify` compares the MAC in constant time.
  try {
    return await crypto.subtle.verify('HMAC', key, parts.signature, signedMessage(parts.nonce, session));
  } catch {
    return false;
  }
}

/**
 * With `origins`, an `Origin` header must be listed. Without `Origin` (or
 * without `origins`), `Sec-Fetch-Site` must be `same-origin`, `same-site`,
 * `none` or absent (older browsers and non-browser clients send none; the
 * token check still applies).
 */
function originAllowed(headers: { get(name: string): string | null }, origins: readonly string[] | undefined): boolean {
  const origin = headers.get('origin');
  if (origin !== null && origins !== undefined) return origins.includes(origin);
  const site = headers.get('sec-fetch-site');
  return site === null || TRUSTED_FETCH_SITES.has(site.toLowerCase());
}

/**
 * Signed double-submit CSRF protection. Safe methods (`GET`, `HEAD`,
 * `OPTIONS`, `TRACE`) ensure a valid signed cookie exists; unsafe methods
 * require a header that matches the cookie and a valid HMAC signature (bound
 * to `session` when given). Unsafe methods also check the source: with
 * `origins`, a present `Origin` must be listed; when `Origin` is absent (or
 * `origins` is not set), `Sec-Fetch-Site` must be `same-origin`, `same-site`,
 * `none` or absent. Note that `same-site` admits sibling subdomains.
 *
 * This is not authentication, session storage or a replacement for HTTPS: it
 * only proves that the request came from a client able to read the cookie.
 */
export function csrf<TDeps extends Record<string, unknown> = Record<string, unknown>>(
  options: CsrfOptions<TDeps>,
): MiddlewareHandler<TDeps> {
  if (typeof options !== 'object' || options === null) {
    throw new TypeError('csrf: options is required');
  }
  if (typeof options.secret !== 'string' || encoder.encode(options.secret).length < CSRF_MIN_SECRET_BYTES) {
    throw new TypeError(
      `csrf: secret must be a string of at least ${CSRF_MIN_SECRET_BYTES} bytes (UTF-8), e.g. 32 random bytes in base64`,
    );
  }
  checkKeyContext(options.keyContext, 'csrf');
  const cookieName = readName(options.cookieName, DEFAULT_COOKIE, 'cookieName');
  const headerName = readName(options.headerName, DEFAULT_HEADER, 'headerName').toLowerCase();
  const secure = options.secure !== false;
  const sameSite = options.sameSite ?? 'Lax';
  if (sameSite !== 'Strict' && sameSite !== 'Lax' && sameSite !== 'None') {
    throw new TypeError("csrf: sameSite must be 'Strict', 'Lax' or 'None'");
  }
  if (sameSite === 'None' && !secure) {
    throw new TypeError("csrf: sameSite 'None' requires secure: true");
  }
  if (!secure && cookieName.startsWith('__Host-')) {
    throw new TypeError("csrf: secure: false needs a cookieName without the __Host- prefix (for plain-HTTP dev only)");
  }
  // HttpOnly is never emitted: the double-submit client must read this cookie.
  const cookieOptions = { path: '/', secure, httpOnly: false, sameSite } as const;
  const sessionOf = sessionReader(options.session);
  const origins = options.origins;
  if (origins !== undefined) {
    if (!Array.isArray(origins) || origins.some((origin) => typeof origin !== 'string')) {
      throw new TypeError('csrf: origins must be an array of strings');
    }
  }

  // One imported key per middleware instance, reused by every request.
  const keyPromise = hmacKey(options.secret, 'SHA-256', options.keyContext);
  const reject = (ctx: object): Response => jsonError(ctx, 403, 'CSRF_INVALID', 'Invalid CSRF token', []);

  return async (ctx, next) => {
    const key = await keyPromise;
    const cookies = parseCookies(ctx.req.headers.get('cookie'));
    const cookie = Object.hasOwn(cookies, cookieName) ? cookies[cookieName] : undefined;
    const safe = SAFE_METHODS.has(ctx.req.method.toUpperCase());
    const session = (sessionOf === undefined ? undefined : await sessionOf(ctx)) ?? '';

    if (safe) {
      let issued: string | undefined;
      if (cookie === undefined || !(await verifyToken(cookie, key, session))) {
        issued = await issueToken(key, session);
      }
      const response = await next();
      if (issued === undefined) return response;

      return writeSetCookies(response, ctx.resHeaders, [serializeCookie(cookieName, issued, cookieOptions)]);
    }

    if (!originAllowed(ctx.req.headers, origins)) return reject(ctx);

    const header = ctx.req.headers.get(headerName);
    if (header === null || cookie === undefined || header !== cookie) return reject(ctx);
    if (!(await verifyToken(header, key, session))) return reject(ctx);
    return next();
  };
}

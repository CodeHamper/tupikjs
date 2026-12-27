import type { MiddlewareHandler } from '@tupik/core';
import { jsonError } from './headers.js';
import { checkKeyContext, hmacKey, type HmacHash } from './hmac-key.js';
import { checkNumber } from './numeric-options.js';

export type JwtAlgorithm = 'HS256' | 'HS384' | 'HS512';

export type JwtPayload = Record<string, unknown>;

export interface JwtHeader {
  alg: string;
  typ?: string;
  [key: string]: unknown;
}

export interface SignJwtOptions {
  /** Default `HS256`. */
  algorithm?: JwtAlgorithm;
  /** Sets `iat` (if absent) and `exp = iat + expiresInSec`. */
  expiresInSec?: number;
  /** Extra JOSE header fields (e.g. `kid`). `alg`/`typ` are always set by the signer. */
  header?: Record<string, unknown>;
  /**
   * Derives the HMAC key from the secret and this label (see `deriveHmacKey`), so the same secret used elsewhere (`csrf`,
   * another service) gives another key. `verifyJwt` and `jwt` need the same value. Default: none, the secret is the key.
   */
  keyContext?: string;
}

/**
 * HMAC secret (UTF-8, at least 32 bytes), or a `kid → secret` map for key
 * rotation. With a map, a token must carry a `kid` present in it.
 */
export type JwtSecret = string | Readonly<Record<string, string>>;

/** Key and claim options shared by `verifyJwt` and the `jwt` middleware. */
export interface JwtClaimOptions {
  /** Rejects tokens without `exp`. Default `true`; set `false` only for tokens revoked by other means. */
  requireExp?: boolean;
  /** Accepted `aud` values; the token must contain at least one (string or array claim). */
  audience?: string | readonly string[];
  /** Accepted `iss` values. */
  issuer?: string | readonly string[];
  /** Leeway, in seconds, applied to `exp`/`nbf`/`iat`. Default 0. */
  clockToleranceSec?: number;
  /**
   * Derives the HMAC key from the secret and this label (see `deriveHmacKey`), so the same secret used elsewhere (`csrf`,
   * another service) gives another key. It must be the value `signJwt` used: with any other, or
   * none, the token is rejected. Default: none, the secret is the key.
   */
  keyContext?: string;
}

export interface VerifyJwtOptions extends JwtClaimOptions {
  /** Accepted algorithms. Default `['HS256']`. `none` is never accepted. */
  algorithms?: readonly JwtAlgorithm[];
  /** Current time in epoch seconds (injectable for tests). */
  now?: number;
}

export type JwtVerifyResult =
  | { valid: true; header: JwtHeader; payload: JwtPayload }
  | { valid: false; reason: string };

export interface JwtOptions extends JwtClaimOptions {
  /** HMAC secret (UTF-8, at least 32 bytes) or a `kid → secret` map. */
  secret: JwtSecret;
  /** Default `['HS256']`. */
  algorithms?: JwtAlgorithm[];
  /** Header carrying the token. Default `authorization` (requires the `Bearer` scheme). */
  header?: string;
  /** When `false`, requests without a token continue without a payload. Default `true`. */
  required?: boolean;
}

const HASHES: Record<JwtAlgorithm, HmacHash> = { HS256: 'SHA-256', HS384: 'SHA-384', HS512: 'SHA-512' };
const BASE64URL = /^[A-Za-z0-9_-]*$/;
const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8', { fatal: true });

function isAlgorithm(value: unknown): value is JwtAlgorithm {
  return value === 'HS256' || value === 'HS384' || value === 'HS512';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** base64url (RFC 4648 §5) without padding. Uses `btoa`, available on every target runtime. */
export function base64UrlEncode(bytes: Uint8Array): string {
  let binary = '';
  for (let index = 0; index < bytes.length; index += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Strict base64url decoder; throws `TypeError` on invalid input. */
export function base64UrlDecode(input: string): Uint8Array<ArrayBuffer> {
  if (!BASE64URL.test(input) || input.length % 4 === 1) throw new TypeError('Invalid base64url');
  const base64 = input.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (input.length % 4)) % 4);
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  // The unused bits of the last character must be zero: another spelling of the same bytes is not a signature we issued.
  if (base64UrlEncode(bytes) !== input) throw new TypeError('Invalid base64url');
  return bytes;
}

function decodeJson(segment: string): Record<string, unknown> | undefined {
  try {
    const value: unknown = JSON.parse(decoder.decode(base64UrlDecode(segment)));
    return isRecord(value) ? value : undefined;
  } catch {
    return undefined;
  }
}

/** Minimum HMAC key size (RFC 7518 §3.2 asks for at least the hash size; 32 bytes for HS256). */
const MIN_SECRET_BYTES = 32;

function assertSecret(secret: unknown, label: string): asserts secret is string {
  if (typeof secret !== 'string' || encoder.encode(secret).length < MIN_SECRET_BYTES) {
    throw new TypeError(`${label}: the HMAC secret must be a string of at least ${MIN_SECRET_BYTES} bytes (UTF-8)`);
  }
}

/** Validates every secret up front and returns the `kid` map, or `undefined` for a single secret. */
function readSecret(secret: JwtSecret, label: string): Readonly<Record<string, string>> | undefined {
  if (typeof secret === 'string') {
    assertSecret(secret, label);
    return undefined;
  }
  if (typeof secret !== 'object' || secret === null || Object.keys(secret).length === 0) {
    throw new TypeError(`${label}: secret must be a string or a non-empty kid → secret map`);
  }
  for (const value of Object.values(secret)) assertSecret(value, label);
  return secret;
}

/** The secret for `kid`, or `undefined` when a map is used and the kid is unknown. */
function secretFor(secret: JwtSecret, kid: unknown): string | undefined {
  if (typeof secret === 'string') return secret;
  return typeof kid === 'string' && Object.hasOwn(secret, kid) ? secret[kid] : undefined;
}

/** Signs `payload` as a compact JWS (HMAC) with WebCrypto. */
export async function signJwt(payload: JwtPayload, secret: string, options: SignJwtOptions = {}): Promise<string> {
  assertSecret(secret, 'signJwt');
  checkKeyContext(options.keyContext, 'signJwt');
  const algorithm = options.algorithm ?? 'HS256';
  const claims: JwtPayload = { ...payload };
  if (options.expiresInSec !== undefined) {
    checkNumber('signJwt', 'expiresInSec', options.expiresInSec, Number.NEGATIVE_INFINITY);
    const iat = typeof claims['iat'] === 'number' ? claims['iat'] : Math.floor(Date.now() / 1000);
    claims['iat'] = iat;
    claims['exp'] = iat + options.expiresInSec;
  }
  const header = { ...options.header, alg: algorithm, typ: 'JWT' };
  const input = base64UrlEncode(encoder.encode(JSON.stringify(header))) + '.' +
    base64UrlEncode(encoder.encode(JSON.stringify(claims)));
  const key = await hmacKey(secret, HASHES[algorithm], options.keyContext);
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(input));
  return input + '.' + base64UrlEncode(new Uint8Array(signature));
}

/** Imported key for `algorithm` and the token's `kid`, or `undefined` when the kid is unknown. */
type KeyLoader = (algorithm: JwtAlgorithm, kid: unknown) => Promise<CryptoKey> | undefined;

/**
 * A non-finite leeway or clock turns the time checks off (`NaN` compares false
 * with everything, `Infinity` accepts any expiry): refused when configured.
 */
function checkClaimOptions(options: VerifyJwtOptions, label: string): void {
  const { clockToleranceSec, now } = options;
  checkKeyContext(options.keyContext, label);
  if (clockToleranceSec !== undefined && (!Number.isFinite(clockToleranceSec) || clockToleranceSec < 0)) {
    throw new RangeError(`${label}: clockToleranceSec must be a finite number of seconds, 0 or more`);
  }
  if (now !== undefined && !Number.isFinite(now)) throw new RangeError(`${label}: now must be a finite epoch in seconds`);
}

function checkTime(payload: JwtPayload, now: number, tolerance: number, requireExp: boolean): string | undefined {
  const exp = payload['exp'];
  const nbf = payload['nbf'];
  const iat = payload['iat'];
  if (exp === undefined && requireExp) return 'Missing exp claim';
  if (exp !== undefined) {
    if (typeof exp !== 'number' || !Number.isFinite(exp)) return 'Invalid exp claim';
    if (now >= exp + tolerance) return 'Token expired';
  }
  if (nbf !== undefined) {
    if (typeof nbf !== 'number' || !Number.isFinite(nbf)) return 'Invalid nbf claim';
    if (now + tolerance < nbf) return 'Token not yet valid';
  }
  if (iat !== undefined) {
    if (typeof iat !== 'number' || !Number.isFinite(iat)) return 'Invalid iat claim';
    if (now + tolerance < iat) return 'Token issued in the future';
  }
  return undefined;
}

function oneOf(accepted: string | readonly string[] | undefined, claim: unknown): boolean {
  if (accepted === undefined) return true;
  const list: readonly string[] = typeof accepted === 'string' ? [accepted] : accepted;
  const values: readonly unknown[] = Array.isArray(claim) ? claim : [claim];
  return values.some((value) => typeof value === 'string' && list.includes(value));
}

async function verifyWith(token: string, loadKey: KeyLoader, options: VerifyJwtOptions): Promise<JwtVerifyResult> {
  // Guard against oversized tokens forcing large allocations / JSON.parse work.
  if (token.length > 8192) return { valid: false, reason: 'Token too large' };
  const parts = token.split('.');
  const [head, body, signature] = parts;
  if (parts.length !== 3 || head === undefined || body === undefined || signature === undefined) {
    return { valid: false, reason: 'Malformed token' };
  }
  const header = decodeJson(head);
  const payload = decodeJson(body);
  let signatureBytes: Uint8Array<ArrayBuffer>;
  try {
    signatureBytes = base64UrlDecode(signature);
  } catch {
    return { valid: false, reason: 'Malformed token' };
  }
  if (header === undefined || payload === undefined || typeof header['alg'] !== 'string') {
    return { valid: false, reason: 'Malformed token' };
  }

  // RFC 7515 §4.1.11: no JOSE extension is understood here, so any `crit` must be refused.
  if (header['crit'] !== undefined) return { valid: false, reason: 'Unsupported crit header' };
  const alg = header['alg'];
  const allowed = options.algorithms ?? ['HS256'];
  if (!isAlgorithm(alg) || !allowed.includes(alg)) return { valid: false, reason: 'Algorithm not allowed' };

  const keyPromise = loadKey(alg, header['kid']);
  if (keyPromise === undefined) return { valid: false, reason: 'Unknown key id' };
  // `subtle.verify` compares the MAC in constant time.
  const key = await keyPromise;
  const ok = await crypto.subtle.verify('HMAC', key, signatureBytes, encoder.encode(head + '.' + body));
  if (!ok) return { valid: false, reason: 'Invalid signature' };

  const now = options.now ?? Math.floor(Date.now() / 1000);
  const timeError = checkTime(payload, now, options.clockToleranceSec ?? 0, options.requireExp !== false);
  if (timeError !== undefined) return { valid: false, reason: timeError };
  if (!oneOf(options.audience, payload['aud'])) return { valid: false, reason: 'Invalid audience' };
  if (!oneOf(options.issuer, payload['iss'])) return { valid: false, reason: 'Invalid issuer' };

  // `alg` was checked to be a string above; the remaining fields are open JOSE members.
  return { valid: true, header: header as JwtHeader, payload };
}

/**
 * Verifies an HMAC-signed JWT (signature, allowed `alg`, `kid`, `exp`/`nbf`/`iat`,
 * `aud`, `iss`). Resolves `{ valid: false }` on bad tokens; rejects only on a
 * bad secret (configuration error).
 */
export async function verifyJwt(token: string, secret: JwtSecret, options: VerifyJwtOptions = {}): Promise<JwtVerifyResult> {
  readSecret(secret, 'verifyJwt');
  checkClaimOptions(options, 'verifyJwt');
  return verifyWith(token, (algorithm, kid) => {
    const selected = secretFor(secret, kid);
    return selected === undefined ? undefined : hmacKey(selected, HASHES[algorithm], options.keyContext);
  }, options);
}

const BEARER = /^Bearer[ \t]+(\S+)[ \t]*$/i;

/**
 * Bearer JWT authentication. On success stores the claims in
 * `ctx.rawStore` under `'jwt'` and `'jwt.claims'` and calls `next()`; on
 * failure answers `401 { code: 'UNAUTHORIZED' }` with `www-authenticate`.
 */
export function jwt<TDeps extends Record<string, unknown> = Record<string, unknown>>(
  options: JwtOptions,
): MiddlewareHandler<TDeps> {
  const { secret, header, required: requiredOption, ...verifyOptions } = options;
  readSecret(secret, 'jwt');
  checkClaimOptions(verifyOptions, 'jwt');
  const headerName = (header ?? 'authorization').toLowerCase();
  const customHeader = headerName !== 'authorization';
  const required = requiredOption !== false;
  // One imported CryptoKey per (kid, algorithm), reused across requests.
  const keys = new Map<string, Promise<CryptoKey>>();
  const loadKey: KeyLoader = (algorithm, kid) => {
    const selected = secretFor(secret, kid);
    if (selected === undefined) return undefined;
    const cacheKey = (typeof secret === 'string' ? '' : String(kid)) + ':' + algorithm;
    let key = keys.get(cacheKey);
    if (key === undefined) {
      key = hmacKey(selected, HASHES[algorithm], verifyOptions.keyContext);
      keys.set(cacheKey, key);
    }
    return key;
  };

  return async (ctx, next) => {
    const raw = ctx.req.headers.get(headerName);
    let token: string | undefined;
    if (raw !== null && raw.trim() !== '') {
      const bearer = BEARER.exec(raw.trim());
      if (bearer !== null) token = bearer[1];
      else if (customHeader) token = raw.trim();
    }

    if (token === undefined) {
      if (!required) return next();
      return jsonError(ctx, 401, 'UNAUTHORIZED', 'Missing bearer token', [['www-authenticate', 'Bearer realm="tupik"']]);
    }

    const result = await verifyWith(token, loadKey, verifyOptions);
    if (!result.valid) {
      // The exact reason (expired, bad signature, unknown kid...) stays in `verifyJwt`'s result for logs, not in the response.
      return jsonError(ctx, 401, 'UNAUTHORIZED', 'Invalid token', [
        ['www-authenticate', 'Bearer realm="tupik", error="invalid_token"'],
      ]);
    }
    ctx.rawStore.set('jwt', result.payload);
    ctx.rawStore.set('jwt.claims', result.payload);
    return next();
  };
}

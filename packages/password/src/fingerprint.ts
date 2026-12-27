import { parsePhc } from './phc.js';

export interface ShortHashOptions {
  /**
   * Secret the HMAC-SHA-256 key is derived from, a string of at least 32 bytes (UTF-8). Without it,
   * anyone who reads the hash can find a value from a small set (an IPv4 address, an e-mail from a list) by hashing the
   * candidates. Leave the property out for a hash without a secret: `secret: undefined` throws, because it is what a missing
   * environment variable looks like.
   */
  secret?: string;
  /** Bytes kept from the digest, 8 to 32. Default 12 (16 characters). */
  bytes?: number;
}

const DEFAULT_SHORT_HASH_BYTES = 12;
const MIN_SHORT_HASH_BYTES = 8;
const MAX_SHORT_HASH_BYTES = 32;
const MIN_SECRET_BYTES = 32;
/** Versioned HKDF `info`, outside the `tupik:hmac-key:v1:` prefix of `@tupik/middleware`: no `keyContext` gives this key. */
const SHORT_HASH_INFO = 'tupik:password:short-hash:v1';
const encoder = new TextEncoder();

function base64Url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * Fingerprint of a stored password hash: SHA-256 of the whole PHC string, base64url without padding (43 characters). Put
 * it in a long-lived session or token and compare it with the fingerprint of the hash stored now: a new password has a
 * new salt, so every session made before the change stops matching. So does a rehash (`needsRehash`) of the same
 * password: after one, renew the current session.
 *
 * The PHC string carries a random salt, so the fingerprint does not help to guess the password. Throws `TypeError` when
 * `phc` is not an Argon2id v1.3 PHC string, like `verifyPassword`: a missing hash must not give a valid fingerprint.
 */
export async function passwordFingerprint(phc: string): Promise<string> {
  if (typeof phc !== 'string' || !parsePhc(phc)) throw new TypeError('@tupik/password: not an Argon2id v1.3 PHC string');
  return base64Url(new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(phc))));
}

/**
 * HKDF-SHA-256 (RFC 5869) with an empty salt. With the raw secret as the key, `shortHash(value, { bytes: 32 })` of a value
 * the client chose would be a valid HS256 signature for a JWT signed with the same secret.
 */
async function shortHashKey(secret: Uint8Array<ArrayBuffer>): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveBits']);
  const info = encoder.encode(SHORT_HASH_INFO);
  const bits = await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(0), info }, base, 256);
  return crypto.subtle.importKey('raw', bits, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
}

/**
 * Short base64url hash of a value (IP, e-mail, slug), to key a rate limit or a log line without writing the value
 * itself: HMAC-SHA-256 with `secret`, plain SHA-256 without it, cut to `bytes`. Only `secret` gives privacy: a value from
 * a small set is found by dictionary in a plain hash. The value is hashed as given: trim and lowercase an e-mail first.
 * Not for passwords: use `hashPassword`.
 *
 * The HMAC key is derived from `secret` for this function alone, so a hash is never a valid signature of a JWT or CSRF
 * token made with the same secret.
 *
 * Throws `TypeError` when `value` is not a string or `secret` is present and not a string of at least 32 bytes,
 * `RangeError` when `bytes` is not an integer from 8 to 32.
 */
export async function shortHash(value: string, options: ShortHashOptions = {}): Promise<string> {
  const { secret, bytes = DEFAULT_SHORT_HASH_BYTES } = options;
  if (typeof value !== 'string') throw new TypeError('@tupik/password: shortHash value must be a string');
  if (!Number.isInteger(bytes) || bytes < MIN_SHORT_HASH_BYTES || bytes > MAX_SHORT_HASH_BYTES) {
    throw new RangeError(`@tupik/password: shortHash bytes must be an integer from ${MIN_SHORT_HASH_BYTES} to ${MAX_SHORT_HASH_BYTES}`);
  }
  const data = encoder.encode(value);
  let digest: ArrayBuffer;
  if (!('secret' in options)) {
    digest = await crypto.subtle.digest('SHA-256', data);
  } else {
    const keyBytes = typeof secret === 'string' ? encoder.encode(secret) : new Uint8Array(0);
    if (keyBytes.length < MIN_SECRET_BYTES) {
      throw new TypeError(`@tupik/password: shortHash secret must be a string of at least ${MIN_SECRET_BYTES} bytes (UTF-8)`);
    }
    digest = await crypto.subtle.sign('HMAC', await shortHashKey(keyBytes), data);
  }
  return base64Url(new Uint8Array(digest, 0, bytes));
}

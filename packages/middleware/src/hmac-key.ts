/** Hash of an HMAC key. */
export type HmacHash = 'SHA-256' | 'SHA-384' | 'SHA-512';

const HASH_BITS: Record<HmacHash, number> = { 'SHA-256': 256, 'SHA-384': 384, 'SHA-512': 512 };
/** Same floor as `jwt` and `csrf`: a short HMAC key can be found by brute force from one signed value. */
const MIN_SECRET_BYTES = 32;
/** Versioned, so another derivation can be added without changing the keys of this one. */
const INFO_PREFIX = 'tupik:hmac-key:v1:';
const encoder = new TextEncoder();

function importRaw(bytes: Uint8Array<ArrayBuffer> | ArrayBuffer, hash: HmacHash): Promise<CryptoKey> {
  return crypto.subtle.importKey('raw', bytes, { name: 'HMAC', hash }, false, ['sign', 'verify']);
}

/** An empty context (an unset variable, for example) would look like separation and give none: refused. */
export function checkKeyContext(context: unknown, label: string): void {
  if (context !== undefined && (typeof context !== 'string' || context === '')) {
    throw new TypeError(`${label}: keyContext must be a non-empty string`);
  }
}

/**
 * HMAC key for one use of a shared secret: HKDF-SHA-256 (RFC 5869) with an empty salt and `context` in the `info`
 * field, as long as the output of `hash`. Two contexts give unrelated keys, so a value signed for one never verifies
 * for the other, and neither key is the raw secret.
 *
 * It is what `keyContext` of `jwt`, `signJwt`, `verifyJwt` and `csrf` uses; call it for your own signatures (download
 * links, unsubscribe tokens). The context is a public label, not a secret. The key is not extractable and can sign and
 * verify. Throws `TypeError` for a secret under 32 bytes (UTF-8) or an empty context.
 */
export async function deriveHmacKey(secret: string, context: string, hash: HmacHash = 'SHA-256'): Promise<CryptoKey> {
  if (typeof secret !== 'string' || encoder.encode(secret).length < MIN_SECRET_BYTES) {
    throw new TypeError(`deriveHmacKey: the secret must be a string of at least ${MIN_SECRET_BYTES} bytes (UTF-8)`);
  }
  if (typeof context !== 'string' || context === '') throw new TypeError('deriveHmacKey: context must be a non-empty string');
  if (!Object.hasOwn(HASH_BITS, hash)) throw new TypeError("deriveHmacKey: hash must be 'SHA-256', 'SHA-384' or 'SHA-512'");
  const base = await crypto.subtle.importKey('raw', encoder.encode(secret), 'HKDF', false, ['deriveBits']);
  const info = encoder.encode(INFO_PREFIX + context);
  const bits = await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(0), info }, base, HASH_BITS[hash]);
  return importRaw(bits, hash);
}

/** Key of `jwt` and `csrf`: the secret as is without a context (the format of every token issued so far), else derived. */
export function hmacKey(secret: string, hash: HmacHash, context: string | undefined): Promise<CryptoKey> {
  return context === undefined ? importRaw(encoder.encode(secret), hash) : deriveHmacKey(secret, context, hash);
}

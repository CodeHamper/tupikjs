import type { Signer, Verifier } from './types.js';

export function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function utf8(text: string): Uint8Array<ArrayBuffer> {
  return new TextEncoder().encode(text);
}

export async function sha256(data: string | Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer>> {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', typeof data === 'string' ? utf8(data) : data));
}

export async function sha256Hex(data: string | Uint8Array<ArrayBuffer>): Promise<string> {
  return toHex(await sha256(data));
}

export function toBase64(bytes: Uint8Array): string {
  return btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(''));
}

/** Standard or URL-safe base64; `undefined` when it is neither. */
export function fromBase64(text: string): Uint8Array<ArrayBuffer> | undefined {
  try {
    return Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (char) => char.charCodeAt(0));
  } catch {
    return undefined;
  }
}

export function toBase64Url(bytes: Uint8Array): string {
  return toBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function keyBytes(key: string, label: string): Uint8Array<ArrayBuffer> {
  const bytes = fromBase64(key.trim());
  if (bytes === undefined || bytes.length === 0) throw new TypeError(`${label}: the key must be base64, as "tupik-updates keygen" prints it`);
  return bytes;
}

export interface SigningKeys {
  /** Raw Ed25519 key, 32 bytes in base64. It ships in the app. */
  readonly publicKey: string;
  /** PKCS #8, in base64. It stays in the secrets of the repository that publishes. */
  readonly privateKey: string;
}

export async function generateSigningKeys(): Promise<SigningKeys> {
  // Ed25519 always gives a pair; the type of WebCrypto covers every algorithm.
  const pair = (await crypto.subtle.generateKey('Ed25519', true, ['sign', 'verify'])) as CryptoKeyPair;
  return {
    publicKey: toBase64(new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey))),
    privateKey: toBase64(new Uint8Array(await crypto.subtle.exportKey('pkcs8', pair.privateKey))),
  };
}

/** Ed25519 signer from the private key of `generateSigningKeys`. */
export function createSigner(privateKey: string): Signer {
  const bytes = keyBytes(privateKey, 'createSigner');
  let key: Promise<CryptoKey> | undefined;
  return {
    async sign(payload) {
      key ??= crypto.subtle.importKey('pkcs8', bytes, 'Ed25519', false, ['sign']);
      return toBase64(new Uint8Array(await crypto.subtle.sign('Ed25519', await key, payload)));
    },
  };
}

/** Ed25519 verifier. Give more than one public key while a new one replaces the old one in the installed apps. */
export function createVerifier(publicKey: string | readonly string[]): Verifier {
  const all = (typeof publicKey === 'string' ? [publicKey] : publicKey).map((key) => keyBytes(key, 'createVerifier'));
  if (all.length === 0) throw new TypeError('createVerifier: give at least one public key');
  let keys: Promise<CryptoKey[]> | undefined;
  return {
    async verify(payload, signature) {
      const bytes = fromBase64(signature);
      if (bytes?.length !== 64) return false;
      keys ??= Promise.all(all.map((raw) => crypto.subtle.importKey('raw', raw, 'Ed25519', false, ['verify'])));
      for (const key of await keys) if (await crypto.subtle.verify('Ed25519', key, bytes, payload)) return true;
      return false;
    },
  };
}

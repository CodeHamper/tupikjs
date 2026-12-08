import type { Argon2Params, ParsedPhc } from './types.js';

/**
 * PHC string format for Argon2id v1.3 (the only variant this package writes or
 * reads). Salt and tag are 8 to 1024 and 4 to 1024 bytes (11 to 1366 and 6 to
 * 1366 B64 characters), the bounds `argon2idRaw` accepts.
 */
const PHC_PATTERN = /^\$argon2id\$v=19\$m=(\d{1,10}),t=(\d{1,10}),p=(\d{1,8})\$([A-Za-z0-9+/]{11,1366})\$([A-Za-z0-9+/]{6,1366})$/;

/** PHC "B64": standard alphabet, no padding. */
export function encodeB64(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=+$/, '');
}

function decodeB64(text: string): Uint8Array | undefined {
  if (text.length % 4 === 1) return undefined;
  const binary = atob(text);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  // Non-canonical trailing bits would decode to the same bytes from two spellings.
  return encodeB64(bytes) === text ? bytes : undefined;
}

export function formatPhc(params: Argon2Params, salt: Uint8Array, hash: Uint8Array): string {
  return `$argon2id$v=19$m=${params.memoryCost},t=${params.timeCost},p=${params.parallelism}$${encodeB64(salt)}$${encodeB64(hash)}`;
}

/** Parses an Argon2id v1.3 PHC string; `undefined` when it is malformed or another variant. */
export function parsePhc(phc: string): ParsedPhc | undefined {
  const match = PHC_PATTERN.exec(phc);
  if (!match) return undefined;
  const [, m = '', t = '', p = '', saltText = '', hashText = ''] = match;
  const salt = decodeB64(saltText);
  const hash = decodeB64(hashText);
  if (!salt || !hash) return undefined;
  return {
    algorithm: 'argon2id',
    version: 19,
    memoryCost: Number(m),
    timeCost: Number(t),
    parallelism: Number(p),
    salt,
    hash,
  };
}

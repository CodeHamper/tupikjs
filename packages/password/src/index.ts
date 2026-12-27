import { checkStoredCosts } from './limits.js';
import { formatPhc, parsePhc } from './phc.js';
import type {
  Argon2Params,
  HashOptions,
  PasswordInput,
  PasswordInputOptions,
  ProfileName,
  RehashOptions,
  VerifyOptions,
} from './types.js';
import { argon2idRaw } from './wasm.js';

export type {
  Argon2Params,
  HashOptions,
  ParsedPhc,
  PasswordInput,
  PasswordInputOptions,
  ProfileName,
  RawArgon2Input,
  RehashOptions,
  VerifyLimits,
  VerifyOptions,
  WasmSource,
} from './types.js';
export { passwordFingerprint, shortHash } from './fingerprint.js';
export type { ShortHashOptions } from './fingerprint.js';
export { parsePhc } from './phc.js';
export { argon2idRaw, initPassword, MAX_MEMORY_COST } from './wasm.js';

/**
 * Cost profiles.
 * - `owasp`: OWASP Password Storage Cheat Sheet minimum for Argon2id
 *   (19 MiB, 2 passes, 1 lane). Use it on servers without a tight CPU budget.
 * - `light`: 4 MiB, 1 pass, 1 lane, about 10x cheaper per hash (~4 ms vs
 *   ~40 ms in Node.js 24 on this WASM build). Every guess of an attacker with
 *   a stolen database is 10x cheaper too: it is below the OWASP minimum and
 *   meant only for runtimes with a hard CPU cap (Cloudflare Workers free plan,
 *   10 ms of CPU per request). Prefer `owasp` on the paid plan.
 */
export const PROFILES: Readonly<Record<ProfileName, Argon2Params>> = {
  owasp: { memoryCost: 19_456, timeCost: 2, parallelism: 1 },
  light: { memoryCost: 4_096, timeCost: 1, parallelism: 1 },
};

const DEFAULT_HASH_LENGTH = 32;
const DEFAULT_SALT_LENGTH = 16;
const DEFAULT_MAX_PASSWORD_BYTES = 1024;

const encoder = new TextEncoder();

function encodeInput(input: PasswordInput, normalize: PasswordInputOptions['normalize']): Uint8Array {
  if (typeof input !== 'string') return input;
  return encoder.encode(normalize === 'NFC' ? input.normalize('NFC') : input);
}

/** Password bytes, or `undefined` when longer than `maxPasswordBytes`. */
function passwordBytes(password: PasswordInput, options: PasswordInputOptions): Uint8Array | undefined {
  const bytes = encodeInput(password, options.normalize);
  return bytes.length > (options.maxPasswordBytes ?? DEFAULT_MAX_PASSWORD_BYTES) ? undefined : bytes;
}

/**
 * Pepper bytes, or `undefined` when the option is left out. Anything present that would hash without a pepper throws: a
 * missing environment variable is `undefined` or `''`, and Argon2 gives the same hash for an empty secret and for none.
 */
function secretBytes(options: PasswordInputOptions): Uint8Array | undefined {
  if (!('secret' in options)) return undefined;
  const secret: unknown = options.secret;
  const bytes = typeof secret === 'string' || secret instanceof Uint8Array ? encodeInput(secret, false) : undefined;
  if (!bytes?.length) throw new TypeError('@tupik/password: secret must be a non-empty string or Uint8Array; leave it out for no pepper');
  return bytes;
}

function targetParams(options: RehashOptions): Argon2Params & { readonly hashLength: number } {
  const base = PROFILES[options.profile ?? 'owasp'];
  return {
    memoryCost: options.memoryCost ?? base.memoryCost,
    timeCost: options.timeCost ?? base.timeCost,
    parallelism: options.parallelism ?? base.parallelism,
    hashLength: options.hashLength ?? DEFAULT_HASH_LENGTH,
  };
}

/** Constant-time comparison: the loop always walks the whole tag. */
function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  return diff === 0;
}

/**
 * Hashes a password with Argon2id and a fresh random salt
 * (`crypto.getRandomValues`). Returns the PHC string
 * `$argon2id$v=19$m=…,t=…,p=…$<salt>$<hash>` to store as is.
 * Throws `RangeError` for a password over `maxPasswordBytes` or invalid costs,
 * and `TypeError` when `secret` is present but `undefined`, empty or another type.
 */
export async function hashPassword(password: PasswordInput, options: HashOptions = {}): Promise<string> {
  const secret = secretBytes(options);
  const bytes = passwordBytes(password, options);
  if (!bytes) {
    throw new RangeError(`@tupik/password: password longer than ${options.maxPasswordBytes ?? DEFAULT_MAX_PASSWORD_BYTES} bytes`);
  }
  const params = targetParams(options);
  const salt = crypto.getRandomValues(new Uint8Array(options.saltLength ?? DEFAULT_SALT_LENGTH));
  const hash = await argon2idRaw({ ...params, password: bytes, salt, ...(secret ? { secret } : {}) });
  return formatPhc(params, salt, hash);
}

/**
 * Checks a password against a stored PHC string in constant time. Resolves
 * `false` for a wrong password (or one over `maxPasswordBytes`); throws
 * `TypeError` when `phc` is not an Argon2id v1.3 PHC string, since that is a
 * storage bug rather than a failed login, and `RangeError` when its stored
 * costs exceed `maxMemoryCost`/`maxTimeCost`/`maxParallelism`. Refuses the same
 * `secret` values as `hashPassword`.
 */
export async function verifyPassword(phc: string, password: PasswordInput, options: VerifyOptions = {}): Promise<boolean> {
  const parsed = parsePhc(phc);
  if (!parsed) throw new TypeError('@tupik/password: not an Argon2id v1.3 PHC string');
  checkStoredCosts(parsed, options);
  const secret = secretBytes(options);
  const bytes = passwordBytes(password, options);
  if (!bytes) return false;
  const computed = await argon2idRaw({
    memoryCost: parsed.memoryCost,
    timeCost: parsed.timeCost,
    parallelism: parsed.parallelism,
    hashLength: parsed.hash.length,
    password: bytes,
    salt: parsed.salt,
    ...(secret ? { secret } : {}),
  });
  return timingSafeEqual(computed, parsed.hash);
}

/**
 * `true` when the stored hash should be recomputed on the next successful
 * login: malformed, another Argon2 variant/version, or costs/tag length that
 * differ from the target (`options`, default profile `owasp`).
 */
export function needsRehash(phc: string, options: RehashOptions = {}): boolean {
  const parsed = parsePhc(phc);
  if (!parsed) return true;
  const target = targetParams(options);
  return (
    parsed.memoryCost !== target.memoryCost ||
    parsed.timeCost !== target.timeCost ||
    parsed.parallelism !== target.parallelism ||
    parsed.hash.length !== target.hashLength
  );
}

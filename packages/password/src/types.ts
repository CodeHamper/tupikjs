/** Argon2id cost parameters, as they appear in the PHC string (`m=…,t=…,p=…`). */
export interface Argon2Params {
  /** Memory in KiB (`m`). */
  readonly memoryCost: number;
  /** Passes over memory (`t`). */
  readonly timeCost: number;
  /** Lanes (`p`). The WASM build is single-threaded: lanes run one after the other. */
  readonly parallelism: number;
}

/** Built-in cost profiles (see `PROFILES`). */
export type ProfileName = 'owasp' | 'light';

/** A `string` is UTF-8 encoded (after optional NFC); bytes are used as given. */
export type PasswordInput = string | Uint8Array;

/** Options shared by hashing and verification. */
export interface PasswordInputOptions {
  /**
   * Server-side pepper (Argon2 "secret" input, RFC 9106 `K`). Keep it out of
   * the database; a hash made with a pepper only verifies with the same pepper.
   * Leave the property out for no pepper: `undefined` or an empty value throws
   * `TypeError`, because it is what a missing environment variable looks like.
   */
  readonly secret?: PasswordInput;
  /** Longest password accepted, in UTF-8 bytes. Default 1024. */
  readonly maxPasswordBytes?: number;
  /**
   * `'NFC'` normalizes string passwords first, so the same password typed on
   * different keyboards (composed vs decomposed accents) matches. Default
   * `false`, which keeps hashes interoperable with other Argon2 libraries.
   * Use the same value when hashing and verifying.
   */
  readonly normalize?: 'NFC' | false;
}

export interface HashOptions extends PasswordInputOptions, Partial<Argon2Params> {
  /** Base profile; explicit `memoryCost`/`timeCost`/`parallelism` override it. Default `'owasp'`. */
  readonly profile?: ProfileName;
  /** Tag length in bytes. Default 32. */
  readonly hashLength?: number;
  /** Random salt length in bytes (min 8). Default 16. */
  readonly saltLength?: number;
}

/**
 * Ceilings for the costs read from the stored PHC string. A hash above them
 * makes `verifyPassword` throw `RangeError` without hashing, so a hostile or
 * corrupted hash cannot burn CPU or memory.
 */
export interface VerifyLimits {
  /** Largest stored `m`, in KiB. Default 262144 (256 MiB). */
  readonly maxMemoryCost?: number;
  /** Largest stored `t`. Default 10. */
  readonly maxTimeCost?: number;
  /** Largest stored `p`. Default 16. */
  readonly maxParallelism?: number;
}

export interface VerifyOptions extends PasswordInputOptions, VerifyLimits {}

/** Rehash target: the parameters `hashPassword` would use with these options. */
export type RehashOptions = Pick<HashOptions, 'profile' | 'memoryCost' | 'timeCost' | 'parallelism' | 'hashLength'>;

/** Low-level Argon2id input (`argon2idRaw`). */
export interface RawArgon2Input extends Argon2Params {
  readonly password: Uint8Array;
  readonly salt: Uint8Array;
  readonly secret?: Uint8Array;
  readonly associatedData?: Uint8Array;
  readonly hashLength: number;
}

/** Decoded PHC string. */
export interface ParsedPhc extends Argon2Params {
  readonly algorithm: 'argon2id';
  readonly version: 19;
  readonly salt: Uint8Array;
  readonly hash: Uint8Array;
}

/**
 * Where the WebAssembly module comes from: an already compiled
 * `WebAssembly.Module` (Cloudflare Workers `.wasm` import), the raw bytes, or a
 * `Response` (e.g. `fetch` of the `.wasm` URL in a browser or Deno).
 */
export type WasmSource = WebAssembly.Module | BufferSource | Response;

import type { RawArgon2Input, WasmSource } from './types.js';

/** Functions exported by `rust/src/lib.rs`. */
interface Argon2Exports {
  readonly memory: WebAssembly.Memory;
  readonly alloc: (len: number) => number;
  readonly dealloc: (ptr: number, len: number) => void;
  readonly argon2id_hash: (...args: number[]) => number;
}

/** Status codes of `argon2id_hash` (see `rust/src/lib.rs`). */
const STATUS_MESSAGES: Readonly<Record<number, string>> = {
  1: 'invalid Argon2id parameters',
  2: 'Argon2id hashing failed',
};

/** Upper bound for `memoryCost` (1 GiB): fails fast instead of exhausting wasm memory. */
export const MAX_MEMORY_COST = 1024 * 1024;

let instance: Promise<Argon2Exports> | undefined;
/** The last module that loaded: a later failed load goes back to it. */
let working: Argon2Exports | undefined;
/** Loads run one after another, so a failure settles before the next load can check `working`. */
let queue: Promise<unknown> = Promise.resolve();

function exportedFunction<T>(exports: WebAssembly.Exports, name: string): T {
  const value = exports[name];
  if (typeof value !== 'function') throw new TypeError(`@tupik/password: wasm export "${name}" is missing`);
  // The signature is fixed by `rust/src/lib.rs`; wasm exports are typed only as `Function`.
  return value as unknown as T;
}

function bindExports(instance: WebAssembly.Instance): Argon2Exports {
  const { exports } = instance;
  const memory = exports['memory'];
  if (!(memory instanceof WebAssembly.Memory)) throw new TypeError('@tupik/password: wasm memory export is missing');
  return {
    memory,
    alloc: exportedFunction(exports, 'alloc'),
    dealloc: exportedFunction(exports, 'dealloc'),
    argon2id_hash: exportedFunction(exports, 'argon2id_hash'),
  };
}

/**
 * Reads the bundled `wasm/argon2.wasm` (one level above `src/` and `dist/`)
 * from disk on Node.js, Bun and Deno. Resolved lazily: bundled Workers code
 * may have no usable `import.meta.url`, and the `node:` specifier stays hidden
 * from bundlers.
 */
async function readBundledWasm(): Promise<Uint8Array> {
  // Built at runtime so minifiers cannot fold it back into a literal that Workers bundlers try to resolve.
  const specifier = ['node', 'fs/promises'].join(':');
  const fs = (await import(/* @vite-ignore */ specifier)) as { readFile: (url: URL) => Promise<Uint8Array> };
  return fs.readFile(new URL('../wasm/argon2.wasm', import.meta.url));
}

async function instantiate(source: WasmSource | undefined): Promise<Argon2Exports> {
  const resolved = source ?? (await readBundledWasm());
  if (resolved instanceof WebAssembly.Module) return bindExports(await WebAssembly.instantiate(resolved, {}));
  const bytes = resolved instanceof Response ? await resolved.arrayBuffer() : resolved;
  const { instance: created } = await WebAssembly.instantiate(bytes, {});
  return bindExports(created);
}

function load(source: WasmSource | undefined): Promise<Argon2Exports> {
  const next = queue.then(() => instantiate(source)).then((loaded) => {
    working = loaded;
    return loaded;
  });
  queue = next.catch(() => undefined);
  instance = next;
  next.catch(() => {
    // A failed load keeps the module that worked before it: on Workers the bundled file cannot be read again.
    if (instance === next) instance = working === undefined ? undefined : Promise.resolve(working);
  });
  return next;
}

/**
 * Loads the Argon2id WebAssembly module. Optional on Node.js/Bun/Deno (the
 * first hash reads the bundled `.wasm` from disk); required on Cloudflare
 * Workers, which forbid compiling wasm from bytes at runtime: pass the module
 * imported with `import wasm from '@tupik/password/argon2.wasm'`, or import
 * `@tupik/password/workers`, which does it for you.
 */
export async function initPassword(source?: WasmSource): Promise<void> {
  await load(source);
}

function checkParams(input: RawArgon2Input): void {
  const { memoryCost, timeCost, parallelism, hashLength, salt } = input;
  const ints: ReadonlyArray<readonly [string, number, number, number]> = [
    ['parallelism', parallelism, 1, 0xff_ffff],
    ['timeCost', timeCost, 1, 0xffff_ffff],
    ['memoryCost', memoryCost, 8 * parallelism, MAX_MEMORY_COST],
    ['hashLength', hashLength, 4, 1024],
    ['salt length', salt.length, 8, 1024],
  ];
  for (const [name, value, min, max] of ints) {
    if (!Number.isInteger(value) || value < min || value > max) {
      throw new RangeError(`@tupik/password: ${name} must be an integer in [${min}, ${max}], got ${value}`);
    }
  }
}

/**
 * Raw Argon2id v1.3 (RFC 9106): returns the `hashLength`-byte tag. Building
 * block for `hashPassword`; use it directly only for test vectors or KDF use.
 */
export async function argon2idRaw(input: RawArgon2Input): Promise<Uint8Array> {
  checkParams(input);
  const pending = instance ?? load(undefined);
  const wasm = await pending;
  const buffers: Array<readonly [ptr: number, len: number]> = [];
  const put = (bytes: Uint8Array | undefined): readonly [number, number] => {
    if (!bytes || bytes.length === 0) return [0, 0];
    const ptr = wasm.alloc(bytes.length);
    if (ptr === 0) throw new RangeError('@tupik/password: wasm allocation failed');
    buffers.push([ptr, bytes.length]);
    new Uint8Array(wasm.memory.buffer, ptr, bytes.length).set(bytes);
    return [ptr, bytes.length];
  };
  let trapped = false;
  try {
    const password = put(input.password);
    const salt = put(input.salt);
    const secret = put(input.secret);
    const ad = put(input.associatedData);
    const out = wasm.alloc(input.hashLength);
    if (out === 0) throw new RangeError('@tupik/password: wasm allocation failed');
    buffers.push([out, input.hashLength]);
    let status: number;
    try {
      status = wasm.argon2id_hash(...password, ...salt, ...secret, ...ad, input.memoryCost, input.timeCost, input.parallelism, out, input.hashLength);
    } catch (error) {
      trapped = true;
      throw error;
    }
    if (status !== 0) throw new RangeError(`@tupik/password: ${STATUS_MESSAGES[status] ?? `status ${status}`}`);
    return new Uint8Array(wasm.memory.buffer, out, input.hashLength).slice();
  } finally {
    // A trap leaves the allocator state untrustworthy: drop the instance, reload on next use.
    if (trapped) {
      if (instance === pending) instance = undefined;
      // Nor may a later failed load fall back to it.
      if (working === wasm) working = undefined;
    } else {
      for (const [ptr, len] of buffers) {
        new Uint8Array(wasm.memory.buffer, ptr, len).fill(0);
        wasm.dealloc(ptr, len);
      }
    }
  }
}

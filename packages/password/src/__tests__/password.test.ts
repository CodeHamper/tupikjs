import { readFile } from 'node:fs/promises';
import { hash as nodeRsHash, verify as nodeRsVerify } from '@node-rs/argon2';
import { describe, expect, it, vi } from 'vitest';
import { argon2idRaw, hashPassword, initPassword, needsRehash, parsePhc, PROFILES, verifyPassword } from '../index.js';

const hex = (bytes: Uint8Array): string => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
const filled = (length: number, value: number): Uint8Array => new Uint8Array(length).fill(value);

/** Small costs keep the suite fast; the OWASP profile runs in the timing test only. */
const FAST = { memoryCost: 1024, timeCost: 1, parallelism: 1 } as const;

describe('concurrent initPassword', () => {
  it('a failing load does not drop the module a concurrent good load is still loading', async () => {
    const good = await readFile(new URL('../../wasm/argon2.wasm', import.meta.url));
    const loading = initPassword(good);
    const failing = initPassword(new Uint8Array([0, 1, 2]));
    await expect(failing).rejects.toThrow();
    await loading;
    // The good module is the working one: hashing must not instantiate the wasm again.
    const instantiate = vi.spyOn(WebAssembly, 'instantiate');
    try {
      await argon2idRaw({ password: filled(4, 1), salt: filled(16, 2), hashLength: 32, ...FAST });
      expect(instantiate).not.toHaveBeenCalled();
    } finally {
      instantiate.mockRestore();
    }
  });
});

describe('argon2idRaw (known answers)', () => {
  it('matches the RFC 9106 section 5.3 Argon2id test vector (secret + associated data, 4 lanes)', async () => {
    const tag = await argon2idRaw({
      password: filled(32, 0x01),
      salt: filled(16, 0x02),
      secret: filled(8, 0x03),
      associatedData: filled(12, 0x04),
      memoryCost: 32,
      timeCost: 3,
      parallelism: 4,
      hashLength: 32,
    });
    expect(hex(tag)).toBe('0d640df58d78766c08c037a34a8b53c9d01ef0452d75b65eb52520e96b01e659');
  });

  it('matches the reference implementation ("password" / "somesalt", m=64 MiB, t=2, p=1)', async () => {
    const reference = '$argon2id$v=19$m=65536,t=2,p=1$c29tZXNhbHQ$CTFhFdXPJO1aFaMaO6Mm5c8y7cJHAph8ArZWb2GRPPc';
    await expect(verifyPassword(reference, 'password')).resolves.toBe(true);
    await expect(verifyPassword(reference, 'Password')).resolves.toBe(false);
  });

  it('rejects out-of-range costs before calling wasm', async () => {
    const base = { password: filled(4, 1), salt: filled(16, 2), hashLength: 32, ...FAST };
    await expect(argon2idRaw({ ...base, memoryCost: 4 })).rejects.toThrow(RangeError);
    await expect(argon2idRaw({ ...base, timeCost: 0 })).rejects.toThrow(/timeCost/);
    await expect(argon2idRaw({ ...base, salt: filled(4, 2) })).rejects.toThrow(/salt length/);
    await expect(argon2idRaw({ ...base, hashLength: 2 })).rejects.toThrow(/hashLength/);
  });
});

describe('hashPassword / verifyPassword', () => {
  it('writes an OWASP PHC string by default with a 16-byte random salt', async () => {
    const phc = await hashPassword('correct horse');
    expect(phc).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$[A-Za-z0-9+/]{22}\$[A-Za-z0-9+/]{43}$/);
    const other = await hashPassword('correct horse');
    expect(other).not.toBe(phc);
    await expect(verifyPassword(phc, 'correct horse')).resolves.toBe(true);
    await expect(verifyPassword(phc, 'correct horsf')).resolves.toBe(false);
  });

  it('uses the light profile and explicit costs', async () => {
    expect(await hashPassword('x', { profile: 'light' })).toMatch(/^\$argon2id\$v=19\$m=4096,t=1,p=1\$/);
    expect(await hashPassword('x', { ...FAST, parallelism: 2, hashLength: 16 })).toMatch(/^\$argon2id\$v=19\$m=1024,t=1,p=2\$[^$]+\$[A-Za-z0-9+/]{22}$/);
  });

  it('interoperates with @node-rs/argon2 in both directions', async () => {
    const theirs = await nodeRsHash('s3nha forte', { algorithm: 2 /* Algorithm.Argon2id (const enum) */, ...FAST });
    await expect(verifyPassword(theirs, 's3nha forte')).resolves.toBe(true);
    await expect(verifyPassword(theirs, 's3nha fraca')).resolves.toBe(false);

    const ours = await hashPassword('çãõ 🔑', { ...FAST, parallelism: 3 });
    await expect(nodeRsVerify(ours, 'çãõ 🔑')).resolves.toBe(true);
  });

  it('applies the pepper (secret) on both sides', async () => {
    const phc = await hashPassword('pw', { ...FAST, secret: 'pepper' });
    await expect(verifyPassword(phc, 'pw', { secret: 'pepper' })).resolves.toBe(true);
    await expect(verifyPassword(phc, 'pw')).resolves.toBe(false);
    await expect(verifyPassword(phc, 'pw', { secret: 'other' })).resolves.toBe(false);
  });

  it('takes the pepper as text or as the same bytes', async () => {
    const bytes = new TextEncoder().encode('pepper');
    const phc = await hashPassword('pw', { ...FAST, secret: bytes });
    await expect(verifyPassword(phc, 'pw', { secret: 'pepper' })).resolves.toBe(true);
    await expect(verifyPassword(phc, 'pw', { secret: Buffer.from('pepper') })).resolves.toBe(true);
    await expect(verifyPassword(phc, 'pw')).resolves.toBe(false);
  });

  it.each([
    ['undefined, as from a missing environment variable', undefined],
    ['null', null],
    ['an empty string', ''],
    ['no bytes', new Uint8Array(0)],
    ['a number', 12345],
    ['an array', [1, 2, 3]],
    ['an ArrayBuffer', new ArrayBuffer(8)],
  ])('refuses a secret that is %s instead of dropping the pepper', async (_, secret) => {
    const options = { secret } as { secret: string };
    const message = /secret must be a non-empty string or Uint8Array/;
    const hash = hashPassword('pw', { ...FAST, ...options });
    await expect(hash).rejects.toThrow(TypeError);
    await expect(hash).rejects.toThrow(message);
    // Verification too: a hash made without a pepper would match, and one made with it would look like a wrong password.
    const phc = await hashPassword('pw', FAST);
    const verified = verifyPassword(phc, 'pw', options);
    await expect(verified).rejects.toThrow(TypeError);
    await expect(verified).rejects.toThrow(message);
    await expect(verifyPassword(phc, 'x'.repeat(1025), options)).rejects.toThrow(message);
  });

  it('hashes without a pepper when the option is left out', async () => {
    const phc = await hashPassword('pw', FAST);
    await expect(verifyPassword(phc, 'pw')).resolves.toBe(true);
    await expect(verifyPassword(phc, 'pw', {})).resolves.toBe(true);
    await expect(verifyPassword(phc, 'pw', { secret: 'pepper' })).resolves.toBe(false);
  });

  it('moves a hash without a pepper to one with it at sign-in, as the README shows', async () => {
    const pepper = { secret: 'pepper' };
    const old = await hashPassword('pw');
    await expect(verifyPassword(old, 'pw', pepper)).resolves.toBe(false);
    expect(needsRehash(old)).toBe(false);
    await expect(verifyPassword(old, 'pw')).resolves.toBe(true);
    const migrated = await hashPassword('pw', pepper);
    await expect(verifyPassword(migrated, 'pw', pepper)).resolves.toBe(true);
    await expect(verifyPassword(migrated, 'pw')).resolves.toBe(false);
  });

  it('normalizes to NFC only when asked', async () => {
    const composed = 'café';
    const decomposed = 'café';
    const phc = await hashPassword(composed, { ...FAST, normalize: 'NFC' });
    await expect(verifyPassword(phc, decomposed, { normalize: 'NFC' })).resolves.toBe(true);
    await expect(verifyPassword(phc, decomposed)).resolves.toBe(false);
  });

  it('limits the password length (hash throws, verify answers false)', async () => {
    const long = 'a'.repeat(1025);
    await expect(hashPassword(long, FAST)).rejects.toThrow(/longer than 1024 bytes/);
    const phc = await hashPassword('a'.repeat(1024), FAST);
    await expect(verifyPassword(phc, long)).resolves.toBe(false);
    await expect(hashPassword(long, { ...FAST, maxPasswordBytes: 2048 })).resolves.toMatch(/^\$argon2id/);
  });

  it('accepts raw bytes as the password', async () => {
    const phc = await hashPassword(new Uint8Array([0, 255, 7]), FAST);
    await expect(verifyPassword(phc, new Uint8Array([0, 255, 7]))).resolves.toBe(true);
  });
});

describe('malformed PHC strings', () => {
  const valid = '$argon2id$v=19$m=1024,t=1,p=1$c29tZXNhbHQ$CTFhFdXPJO1aFaMaO6Mm5c8y7cJHAph8ArZWb2GRPPc';
  const malformed: ReadonlyArray<readonly [string, string]> = [
    ['empty', ''],
    ['argon2i variant', valid.replace('argon2id', 'argon2i')],
    ['old version', valid.replace('v=19', 'v=16')],
    ['missing version', valid.replace('v=19$', '')],
    ['params out of order', valid.replace('m=1024,t=1', 't=1,m=1024')],
    ['extra param', valid.replace('p=1', 'p=1,keyid=a')],
    ['padded base64', valid + '='],
    ['invalid base64 char', valid.replace('c29t', 'c2-t')],
    ['non-canonical base64', valid.replace('PPc', 'PPd')],
    ['missing hash', '$argon2id$v=19$m=1024,t=1,p=1$c29tZXNhbHQ'],
  ];

  it.each(malformed)('verifyPassword throws for %s', async (_name, phc) => {
    await expect(verifyPassword(phc, 'password')).rejects.toThrow(TypeError);
    expect(parsePhc(phc)).toBeUndefined();
    expect(needsRehash(phc)).toBe(true);
  });
});

describe('hostile PHC strings', () => {
  const hash = '$c29tZXNhbHQ$CTFhFdXPJO1aFaMaO6Mm5c8y7cJHAph8ArZWb2GRPPc';
  const tooCostly: ReadonlyArray<readonly [string, string]> = [
    ['timeCost', 'm=1024,t=4000,p=1'],
    ['memoryCost', 'm=1048576,t=1,p=1'],
    ['parallelism', 'm=1024,t=1,p=64'],
  ];

  it.each(tooCostly)('verifyPassword refuses a stored %s above the limit without hashing', async (name, params) => {
    const started = performance.now();
    await expect(verifyPassword(`$argon2id$v=19$${params}${hash}`, 'password')).rejects.toThrow(new RegExp(`${name} .*exceeds`));
    expect(performance.now() - started).toBeLessThan(200);
  });

  it('raises the limits on request', async () => {
    const phc = `$argon2id$v=19$m=1024,t=12,p=1${hash}`;
    await expect(verifyPassword(phc, 'password')).rejects.toThrow(/timeCost/);
    await expect(verifyPassword(phc, 'password', { maxTimeCost: 12 })).resolves.toBe(false);
  });

  it('treats a salt or tag over 1024 bytes as malformed', async () => {
    const long = 'A'.repeat(1368);
    for (const phc of [`$argon2id$v=19$m=1024,t=1,p=1$${long}$CTFhFdXPJO1aFaMaO6Mm5c8y7cJHAph8ArZWb2GRPPc`, `$argon2id$v=19$m=1024,t=1,p=1$c29tZXNhbHQ$${long}`]) {
      expect(parsePhc(phc)).toBeUndefined();
      await expect(verifyPassword(phc, 'password')).rejects.toThrow(TypeError);
    }
  });
});

describe('needsRehash', () => {
  it('is false for a hash made with the target parameters', async () => {
    expect(needsRehash(await hashPassword('x'))).toBe(false);
    expect(needsRehash(await hashPassword('x', { profile: 'light' }), { profile: 'light' })).toBe(false);
  });

  it('is true when any cost or the tag length differ', async () => {
    const light = await hashPassword('x', { profile: 'light' });
    expect(needsRehash(light)).toBe(true);
    expect(needsRehash(light, { profile: 'light', timeCost: 3 })).toBe(true);
    expect(needsRehash(light, { profile: 'light', hashLength: 64 })).toBe(true);
  });
});

describe('loading the wasm module', () => {
  it('accepts a precompiled WebAssembly.Module (the Workers path) and raw bytes', async () => {
    const bytes = await readFile(new URL('../../wasm/argon2.wasm', import.meta.url));
    await initPassword(new WebAssembly.Module(bytes));
    await expect(hashPassword('m', FAST)).resolves.toMatch(/^\$argon2id/);
    await initPassword(bytes);
    await expect(hashPassword('b', FAST)).resolves.toMatch(/^\$argon2id/);
    await initPassword(new Response(bytes));
    await expect(hashPassword('r', FAST)).resolves.toMatch(/^\$argon2id/);
  });

  it('keeps the module that worked when a later init fails, without reloading it', async () => {
    const bytes = await readFile(new URL('../../wasm/argon2.wasm', import.meta.url));
    await initPassword(new WebAssembly.Module(bytes));
    await expect(initPassword(new Uint8Array([0, 1, 2]))).rejects.toThrow();
    const instantiate = vi.spyOn(WebAssembly, 'instantiate');
    try {
      await expect(hashPassword('kept', FAST)).resolves.toMatch(/^\$argon2id/);
      expect(instantiate).not.toHaveBeenCalled();
    } finally {
      instantiate.mockRestore();
    }
  });

  it('never falls back to an instance that trapped', async () => {
    // Hand-assembled module with the package exports; `argon2id_hash` is `unreachable`.
    const trapping = new Uint8Array([
      0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00,
      0x01, 0x1c, 0x03, 0x60, 0x01, 0x7f, 0x01, 0x7f, 0x60, 0x02, 0x7f, 0x7f, 0x00,
      0x60, 0x0d, ...new Array<number>(13).fill(0x7f), 0x01, 0x7f,
      0x03, 0x04, 0x03, 0x00, 0x01, 0x02,
      0x05, 0x03, 0x01, 0x00, 0x01,
      0x07, 0x2c, 0x04,
      0x06, ...new TextEncoder().encode('memory'), 0x02, 0x00,
      0x05, ...new TextEncoder().encode('alloc'), 0x00, 0x00,
      0x07, ...new TextEncoder().encode('dealloc'), 0x00, 0x01,
      0x0d, ...new TextEncoder().encode('argon2id_hash'), 0x00, 0x02,
      0x0a, 0x0d, 0x03, 0x04, 0x00, 0x41, 0x10, 0x0b, 0x02, 0x00, 0x0b, 0x03, 0x00, 0x00, 0x0b,
    ]);
    await initPassword(trapping);
    await expect(hashPassword('trap', FAST)).rejects.toThrow(WebAssembly.RuntimeError);
    await expect(initPassword(new Uint8Array([0, 1, 2]))).rejects.toThrow();
    await expect(hashPassword('after', FAST)).resolves.toMatch(/^\$argon2id/);
  });

  it('surfaces an invalid module and recovers with the bundled one', async () => {
    await expect(initPassword(new Uint8Array([0, 1, 2]))).rejects.toThrow();
    await expect(hashPassword('again', FAST)).resolves.toMatch(/^\$argon2id/);
  });
});

describe('timing (Node.js, informative)', () => {
  it('reports the cost of each profile', async () => {
    for (const [name, params] of Object.entries(PROFILES)) {
      await hashPassword('warm-up', params);
      const runs = 5;
      const start = performance.now();
      for (let i = 0; i < runs; i++) await hashPassword('benchmark', params);
      const perHash = (performance.now() - start) / runs;
      console.info(`@tupik/password ${name} (m=${params.memoryCost}, t=${params.timeCost}, p=${params.parallelism}): ${perHash.toFixed(1)} ms/hash`);
      expect(perHash).toBeGreaterThan(0);
    }
  });
});

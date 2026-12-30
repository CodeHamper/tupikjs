# @tupik/password

Argon2id password hashing for **Tupik**, compiled from Rust (RustCrypto `argon2`) to WebAssembly.
One API on Cloudflare Workers, Node.js and Bun: PHC strings, constant-time verification, `needsRehash`
and OWASP defaults. Workers only ships PBKDF2 in WebCrypto; this package fills that gap.

- `wasm/argon2.wasm`: **34.4 kB** (12.9 kB gzip), no imports, no JS glue. Ships in the package: no Rust needed to install.
- Zero runtime dependencies.

Documentation: [tupik.org/docs/password](https://tupik.org/docs/password/)

## Install

```bash
npm install @tupik/password
```

## Usage

```ts
import { hashPassword, needsRehash, verifyPassword } from '@tupik/password';

const phc = await hashPassword(password); // $argon2id$v=19$m=19456,t=2,p=1$<salt>$<hash>
await db.saveUser({ email, passwordHash: phc });

// Login (inside a route with errors: [Errors.INVALID_CREDENTIALS])
if (!(await verifyPassword(user.passwordHash, password))) return ctx.fail('INVALID_CREDENTIALS');
if (needsRehash(user.passwordHash)) await db.updateHash(user.id, await hashPassword(password));
```

### Loading the WebAssembly module

| Runtime | How |
| --- | --- |
| Node.js 22.12 or later, Bun | Nothing to do: the first call reads `wasm/argon2.wasm` from the package. |
| Cloudflare Workers (Wrangler) | `import { hashPassword } from '@tupik/password/workers'`. The entry imports the `.wasm` (Wrangler compiles it to a `WebAssembly.Module`) and calls `initPassword` for you. |
| Workers, manual | `import wasm from '@tupik/password/argon2.wasm'; await initPassword(wasm);` |
| Anything else | `await initPassword(bytes \| WebAssembly.Module \| Response)` before the first hash. |

Workers forbid compiling WebAssembly from bytes at runtime, so there the module must come from a `.wasm` import.

## API

| Export | Purpose |
| --- | --- |
| `hashPassword(password, options?)` | Argon2id with a fresh 16-byte salt (`crypto.getRandomValues`); returns the PHC string |
| `verifyPassword(phc, password, options?)` | Constant-time check; `false` for a wrong password, throws `TypeError` for a malformed PHC string and `RangeError` when its stored costs exceed the verify limits |
| `needsRehash(phc, options?)` | `true` when the stored costs/tag length differ from the target (or the string is malformed) |
| `PROFILES` | `owasp` (m=19456 KiB, t=2, p=1) and `light` (m=4096 KiB, t=1, p=1) |
| `initPassword(source?)` | Loads the wasm module (see above) |
| `argon2idRaw(input)` | Raw RFC 9106 Argon2id tag (password, salt, secret, associated data) for test vectors or KDF use |
| `parsePhc(phc)` | Decodes an Argon2id v1.3 PHC string, `undefined` if malformed. It checks the format, not the costs: `m=0` is decoded, and `verifyPassword` then throws `RangeError` |
| `passwordFingerprint(phc)` | SHA-256 of the stored PHC string, base64url (43 characters); throws `TypeError` for a malformed PHC string |
| `shortHash(value, { secret?, bytes? })` | Short base64url hash of a value (12 bytes, 16 characters by default; `bytes` from 8 to 32); HMAC-SHA-256 with a key derived from `secret` (32 bytes or more), SHA-256 without it |

Options: `profile`, `memoryCost` (KiB), `timeCost`, `parallelism`, `hashLength` (32), `saltLength` (16),
`secret` (pepper, Argon2 `K` input; keep it outside the database), `maxPasswordBytes` (1024; longer passwords
make `hashPassword` throw and `verifyPassword` answer `false`, so a 1 MB "password" cannot burn CPU) and
`normalize: 'NFC'` (off by default to stay compatible with other Argon2 libraries; use the same value on both sides).

Leave `secret` out for no pepper. When it is present, `hashPassword` and `verifyPassword` throw `TypeError` unless it is a
non-empty string or `Uint8Array`: `secret: undefined` or `''` is what a missing environment variable gives, and hashing
without the pepper would hide it. Before 1.23.1 those values were accepted and the hash was made without a pepper: treat such
hashes as in the next section.

`verifyPassword` also takes `maxMemoryCost` (262144 KiB, 256 MiB), `maxTimeCost` (10) and `maxParallelism` (16):
ceilings for the costs read from the stored PHC string. A hash above them throws `RangeError` without hashing, so a
hostile or corrupted hash (say `t=4000000000` or `m=1048576`) cannot pin the CPU or grow the wasm memory. The defaults
cover the usual Argon2 library defaults (64 MiB, t=3 or 4, p=4); raise them only for hashes you made yourself.
Salt and tag are read up to 1024 bytes each; longer ones make the string malformed.

Only Argon2id v1.3 is read and written. Hashes from `argon2`, `@node-rs/argon2`, `argon2-cffi` or PHP verify as is.

## Add a pepper to existing hashes

A hash made without a pepper does not verify once `secret` is set: `verifyPassword` answers `false`, as for a wrong password.
The PHC string does not record whether a pepper was used, so `needsRehash` does not detect it either. To check such a hash,
leave `secret` out. The password is only known at sign-in, so migrate there:

```ts
const pepper = { secret: env.PASSWORD_PEPPER };

const peppered = await verifyPassword(user.passwordHash, password, pepper);
if (!peppered && !(await verifyPassword(user.passwordHash, password))) return ctx.fail('INVALID_CREDENTIALS');
if (!peppered || needsRehash(user.passwordHash)) {
  user.passwordHash = await hashPassword(password, pepper); // a token issued below needs the new hash
  await db.updateHash(user.id, user.passwordHash);
}
```

During the migration a wrong password costs two verifications, and the sign-in that updates a hash costs two and a new hash:
check it against the CPU limit of your plan on Workers. End the migration by removing the second check; users who did not sign
in until then need a password reset. To replace a pepper, pass the old one as `secret` in the second check.

- **Sessions.** The new hash has another fingerprint, so adding or replacing a pepper ends every session and token of that
  user that carries a [`passwordFingerprint`](#end-the-old-sessions-when-the-password-changes), on every device. Keep the
  assignment to `user.passwordHash`: a token issued in the same sign-in with the fingerprint of the old hash is already
  invalid.
- **Profile.** The example uses the default `owasp`. If you hash with other costs, pass them to both calls:
  `needsRehash(user.passwordHash, { profile: 'light' })` and `hashPassword(password, { ...pepper, profile: 'light' })`.
  Without them a `light` hash is replaced by an `owasp` one (`m=19456,t=2`), which does not fit the CPU limit of the free
  plan on Workers.

## End the old sessions when the password changes

Put the fingerprint of the stored hash in the session or token, and compare it with the hash stored now. A new password
has a new salt, so everything issued before the change stops matching, with no list of sessions to delete:

```ts
import { passwordFingerprint } from '@tupik/password';

// Sign in
const token = await signJwt({ sub: user.id, pwf: await passwordFingerprint(user.passwordHash) }, env.JWT_SECRET, { expiresInSec: 2_592_000 });

// Each request: load the user and compare
if (claims.pwf !== (await passwordFingerprint(user.passwordHash))) return ctx.fail('SESSION_EXPIRED');
```

The check needs the stored hash, so it costs one read of the user. A rehash (`needsRehash`) also changes the fingerprint,
even with the same password: compute it from the new hash, after the rehash. So does a
[new pepper](#add-a-pepper-to-existing-hashes), at the next sign-in of each user. The PHC string carries a random salt, so the fingerprint does
not help to guess the password.

## Rate-limit keys without the value

`shortHash` turns an IP, an e-mail or a slug into a key that does not show the value in the store:

```ts
import { shortHash } from '@tupik/password';

const key = `login:${await shortHash(email.trim().toLowerCase(), { secret: env.RATE_LIMIT_SECRET })}`;
```

**The secret is what gives privacy.** Without it, whoever reads the store hashes every IPv4 address, or a list of e-mails,
and finds the value. It takes 32 bytes or more; a shorter one throws, and so does `secret: undefined`, which is what a missing
environment variable gives. For a hash without a secret, leave the property out. Prefer a secret of its own, so you can change it
alone. If it has to be the one of your JWTs or CSRF tokens, the uses stay apart: the HMAC key is derived from the secret
(HKDF-SHA-256, a label of this function), so a hash is never a valid signature of a token. The value is hashed as given,
so normalize it first. `shortHash` is not for passwords.

## Cost and the Workers CPU limit

CPU time per hash or verification, one at a time. The Node.js columns are `@tupik/password` 1.12.0 (commit
`6596822`) on Node.js 24.21.0, linux x64, Intel Core i7-6700, 2026-12-22, next to the native `@node-rs/argon2`:
`pnpm bench:password` in the repository, 10th to 90th percentile of 40 samples. The Workers column is a deployed
Cloudflare Worker using the published 1.1.0 package (CPU time reported by `wrangler tail`, 2026-12-02):

| Profile | m / t / p | WASM on Node.js (1.12.0) | WASM on Workers (1.1.0) | Native on Node.js |
| --- | --- | --- | --- | --- |
| `owasp` | 19456 KiB / 2 / 1 | ~37 to 40 ms | ~40 to 60 ms | ~15 to 17 ms |
| `light` | 4096 KiB / 1 / 1 | ~3 to 4 ms | ~6 to 9 ms | ~2 ms |

A sign-in that hashes once and verifies once costs about twice the per-operation figure.

Cloudflare Workers count **CPU time** per request: **10 ms on the free plan**, 30 s by default on the paid plan.
`owasp` does not fit the free plan (the request fails with "exceeded CPU"); on the paid plan it is fine.
`light` fits the free plan with room for the rest of the request, but each attacker guess against a stolen
database is about 10x cheaper: it is below the OWASP minimum. Use `light` only when the plan forces it, and
move to `owasp` later with `needsRehash(phc)` (it returns `true` for `light` hashes by default), which upgrades
each user on their next login.

Memory is the other Workers limit: a Worker gets 128 MB, and the default `maxMemoryCost` (262144 KiB, 256 MiB) is
above it, so one stored hash near that ceiling (hostile or corrupted) can exhaust the isolate. When you verify hashes you
do not control, pass a lower ceiling: `verifyPassword(phc, password, { maxMemoryCost: 65536 })` (64 MiB) still covers the
default of common Argon2 libraries.

Keep sign-in endpoints rate limited (`rateLimit` from `@tupik/middleware`): a slow hash is also a cheap way to
spend your CPU budget.

## Rebuilding the WebAssembly

```bash
rustup target add wasm32-unknown-unknown
pnpm --filter @tupik/password build:wasm   # cargo build --release + copy to wasm/argon2.wasm (+ wasm-opt -Oz if installed)
```

The crate in `rust/` exports `alloc`, `dealloc` and `argon2id_hash` as plain `extern "C"` functions
(`opt-level = "z"`, LTO, `panic = "abort"`, stripped). The build is reproducible from `rust/Cargo.lock`.

## License

MIT

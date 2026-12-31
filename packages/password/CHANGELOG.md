# @tupik/password

## 1.25.5

No changes in this release.

## 1.25.4

No changes in this release.

## 1.25.3

No changes in this release.

## 1.25.2

No changes in this release.

## 1.25.1

No changes in this release.

## 1.25.0

No changes in this release.

## 1.24.12

### Patch Changes

- a5e7d40: Document the Workers memory limit: the default `maxMemoryCost` (256 MiB) is above a Worker's 128 MB, so pass a lower
  ceiling such as `{ maxMemoryCost: 65536 }` when verifying hashes you do not control. Defaults are unchanged.

## 1.24.11

No changes in this release.

## 1.24.10

No changes in this release.

## 1.24.9

No changes in this release.

## 1.24.8

No changes in this release.

## 1.24.7

No changes in this release.

## 1.24.6

No changes in this release.

## 1.24.5

No changes in this release.

## 1.24.4

No changes in this release.

## 1.24.3

No changes in this release.

## 1.24.2

No changes in this release.

## 1.24.1

### Patch Changes

- da075c4: Documentation: adding or replacing a pepper ends the sessions that carry a `passwordFingerprint`. The sign-in example now updates
  `user.passwordHash` with the new hash, so a token issued right after it is valid, and the text says to pass the same `profile` to
  `needsRehash` and `hashPassword`.

## 1.24.0

### Patch Changes

- 4edaeab: The README explains how to add a pepper to existing hashes: a hash made without one does not verify once `secret` is set, and
  `needsRehash` does not detect it.

## 1.23.1

### Patch Changes

- 9b23543: `hashPassword` and `verifyPassword` throw `TypeError` when `secret` is present but `undefined`, `null`, empty or not a string or
  `Uint8Array`. A missing environment variable used to remove the pepper without any warning. Leave `secret` out for no pepper, also
  to verify hashes that were made while the variable was missing.
- 9486dde: `shortHash(value, { secret: undefined })` throws `TypeError` instead of giving a plain SHA-256. A missing environment variable used to
  remove the secret without any warning. Leave `secret` out for a hash without one.

## 1.23.0

### Minor Changes

- d97cb31: `passwordFingerprint(phc)` gives the SHA-256 of a stored hash, to put in a session or token: a new password ends the ones issued before.
  `shortHash(value, { secret?, bytes? })` gives a short key for an IP, an e-mail or a slug, so a rate limit does not store the value. Pass a
  `secret`: without one, a value from a small set can be found by dictionary. The HMAC key is
  derived from it for this function alone, so a short hash is never a valid signature of a token made with the same secret.

## 1.22.3

No changes in this release.

## 1.22.2

No changes in this release.

## 1.22.1

No changes in this release.

## 1.22.0

No changes in this release.

## 1.21.0

No changes in this release.

## 1.20.0

No changes in this release.

## 1.19.0

No changes in this release.

## 1.18.1

No changes in this release.

## 1.18.0

No changes in this release.

## 1.17.0

No changes in this release.

## 1.16.0

No changes in this release.

## 1.15.0

No changes in this release.

## 1.14.0

No changes in this release.

## 1.13.0

No changes in this release.

## 1.12.1

### Patch Changes

- 3339eea: The measurements in the READMEs were taken again and name the version, the commit, the machine and the command that
  produced them. `@tupik/uws` against `@tupik/node` comes from `pnpm bench:drivers`, and the Argon2id cost on Node.js from
  `pnpm bench:password`, both in the repository. No code changed.

## 1.12.0

No changes in this release.

## 1.11.0

No changes in this release.

## 1.10.0

No changes in this release.

## 1.9.0

No changes in this release.

## 1.8.0

No changes in this release.

## 1.7.0

No changes in this release.

## 1.6.0

No changes in this release.

## 1.5.7

No changes in this release.

## 1.5.6

No changes in this release.

## 1.5.5

No changes in this release.

## 1.5.4

### Patch Changes

- 068a1a4: `verifyPassword` now refuses a stored PHC string whose costs exceed `maxMemoryCost` (262144 KiB by default), `maxTimeCost` (10) or `maxParallelism` (16), throwing `RangeError` before any hashing. A hostile or corrupted hash used to run with whatever it asked for: up to 1 GiB of wasm memory that is never released, or billions of passes. The new `VerifyOptions` fields raise the limits for hashes you made with higher costs.
  
  A PHC salt or tag longer than 1024 bytes now makes the string malformed (`parsePhc` returns `undefined`, `verifyPassword` throws `TypeError`, `needsRehash` returns `true`) instead of being decoded in full and rejected later with a `RangeError`.
  
  After the wasm instance traps, a later failed `initPassword` no longer falls back to that instance: the next hash loads a fresh module instead of reusing an allocator in an unknown state.

## 1.5.3

No changes in this release.

## 1.5.2

No changes in this release.

## 1.5.1

No changes in this release.

## 1.5.0

### Patch Changes

- 26eb247: Fixes from the review of the auxiliary packages:
  
  - `@tupik/infra`: the redactor cleans what a value's `toJSON` returns (keys, IPs, depth and cycles), so an object cannot bypass redaction with its own `toJSON`. A `Date` in a log field or a trace attribute is now kept as its ISO string.
  - `@tupik/lint`: `tupik/no-unscoped-lookup` treats a handler as checked only when a comparison sets the record's owner or tenant against the principal. A comparison of the principal alone (a role check) no longer silences the rule. `--output` is resolved against the working directory.
  - `@tupik/mcp`: wildcard routes (`/files/*path`) become tools that take the rest of the path as `params.path`; `.` and `..` segments are refused. Two routes that would become the same tool name now fail when the server is created instead of one silently replacing the other.
  - `@tupik/testing`: the fuzzer reports classified fields that leak in error responses. `expectContract` sends placeholders for the captures of a route pattern (`test-id`) instead of the literal pattern. `inject` sends a `null` body as JSON `null`.
  - `@tupik/env`: `string({ pattern })` works with `g` and `y` regular expressions on every value. `url({ protocols })` matches protocol names in any case.
  - `@tupik/password`: a failed `initPassword` keeps the module that loaded before, instead of forcing a reload of the bundled file.
- 26eb247: Second review of the auxiliary packages.
  
  - `@tupik/lint`: `tupik/no-unscoped-lookup` counts a manual ownership check only when it is the test of an `if` whose branch returns or throws. A comparison whose result is discarded, one against a literal, or one whose branch does not leave the handler no longer silences the rule. `tupik/no-dynamic-key-write` follows request data by binding and function scope, and also tracks `Object.entries`/`Object.keys` callbacks, destructured handler parameters, `await ctx.req.json()`, and `Reflect.set`. Only `Object.create(null)` is exempt, and a key checked first (`ALLOWED.has(k)`, `Object.hasOwn`, a `__proto__` rejection that returns) is not reported.
  - `@tupik/env`: `boolean()` looks its words up in a `Map`, so `constructor` and `__proto__` are invalid values. `url({ protocols })` accepts names without the colon (`'https'`). Variables are read as own properties of the source, and a variable named `__proto__` is kept as an own value.
  - `@tupik/password`: concurrent `initPassword` calls load the wasm one after another, so a failing load no longer drops the module a concurrent good load is still loading.
  - `@tupik/mcp`: a `:param` value of `.` or `..` is refused like a wildcard dot segment, because the URL parser would normalize it out of the route.
  - `@tupik/infra`: a `toJSON` that returns a new object with another `toJSON` counts one level of depth per hop, so the redactor ends at `[truncated]` instead of overflowing the stack.
  - `@tupik/testing`: the fuzzer varies `*wildcard` captures too. `fillPath` encodes each part of a wildcard value. `expectContract` fills `:id` and `*rest` placeholders when the path has a query string.
  - `create-tupik`: the derived package name is capped at npm's 214 characters, and the Bun template pins `@types/bun` to `^1.4.5` instead of `latest`.

## 1.4.1

No changes in this release.

## 1.4.0

## 1.3.0

## 1.2.1

## 1.2.0

## 1.1.0

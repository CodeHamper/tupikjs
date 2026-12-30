# @tupik/mobile-updates

## 0.1.3

### Patch Changes

- ccbc298: Trim leading and trailing slashes with linear index scans instead of regular expressions. Inputs with long runs of slashes (a lint directory pattern, an update server URL, the `tupik` CLI working directory, `llms.base`, image `variants`, the `cloudflareImages` origin and source, and the test app `baseUrl`) are now trimmed in linear time. Security hardening flagged by static analysis; no behavior change.
- @tupik/core@1.25.3
  - @tupik/schema@1.25.3

## 0.1.2

### Patch Changes

- f486305: - `tupik-updates publish` refuses an empty or blank `--assets`, `--export` or `--bundle`, with the code 2 and before any request. An empty
    `--assets`, such as an unset variable of a workflow, published every file of the working directory.
- e42e34a: - The time limit of the publisher covers the whole answer. One that stops in the middle is tried again, like a lost one, and the error of
    a timeout names the request and the limit. `publish` whose activation was tried again says that it published.
  - `PUT /releases/:releaseId` takes up to 4 MiB. With the default of 1 MiB, a release with 2000 assets and the longest paths got a 413.
  - When an authenticator fails and the grants of the others do not cover the operation, the answer is a 500, logged and tried again by the
    publisher. It was a 403.
  - `createTokenAuth` gives the grant of every entry with the same `sha256`, not only of the first.
  - `tupik-updates` refuses an empty `--release`, `--from` or `--to`.
- Updated dependencies [e42e34a]
  - @tupik/mobile@0.2.2

## 0.1.1

### Patch Changes

- 2746220: `tupik-updates` refuses an option that belongs to another command, with the exit code 2 and without changing anything. Before,
  `publish --percentage 10` published to every device: the option of `publish` is `--rollout`.
  
  `rollout` takes `--release` and `--from`, and refuses when that one is not the current update. `setRollout` of `createPublisher` takes
  the same two as options.
- 2746220: - `maxAssets` over 2000 is refused when the server is created: the apps refuse an update with more assets, so such a release reached
    nobody.
  - The publisher and the S3 store no longer wait forever for an answer: `timeoutMs` in `createPublisher` (2 minutes, and 10 for the
    upload of a file) and in `createS3AssetStore` (1 minute).
  - A failure to get the token, such as a 5xx of the issuer of `--oidc`, is tried again like a failed request.
- 2746220: A GitHub Actions run gets the grant of every `trust` rule that matches it, not only of the first. A repository with two apps can now
  have a rule for each. With several authenticators in `auth`, a caller has the grants of all of them. One grant still has to cover the
  app, the channel and the scope by itself.
  
  An `Authenticator` may answer a list of grants, and the one of `createGitHubOidcAuth` always does: code of yours that calls it
  directly has to read a list.
- Updated dependencies [2746220]
  - @tupik/mobile@0.2.1
  - @tupik/core@1.22.2
  - @tupik/schema@1.22.2

## 0.1.0

### Minor Changes

- 2a4dfc5: New package: an over-the-air update server for React Native apps that you run yourself, on Node.js, Bun or Cloudflare Workers.
  
  - `createUpdatesServer` publishes a bundle and its assets, answers the signed manifest, and has gradual rollout, rollback and
    adoption by release and channel. Every operation of the CI can be repeated.
  - Manifests are signed with Ed25519 by whoever publishes, and the server checks the signature and the SHA-256 of each file. The
    signing key does not have to be on the server, and a rollback signs only content that was signed when it was published.
  - The place of a device in a rollout comes from a hash, so it stays the same while the percentage grows. A rollback is one
    request over files that are already in the storage.
  - Releases live in PostgreSQL or D1, and files in any storage with the S3 API or in R2, behind the `ReleaseStore` and
    `AssetStore` ports. There is a version of each in memory for tests.
  - `createGitHubOidcAuth` and `createTokenAuth` limit each credential to one app, its scopes and its channels.
  - The `tupik-updates` CLI publishes the output of `expo export` from GitHub Actions, changes the rollout and rolls back.

### Patch Changes

- Updated dependencies [2a4dfc5]
  - @tupik/mobile@0.2.0
  - @tupik/core@1.22.1
  - @tupik/schema@1.22.1

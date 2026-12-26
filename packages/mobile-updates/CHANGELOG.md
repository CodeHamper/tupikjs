# @tupik/mobile-updates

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

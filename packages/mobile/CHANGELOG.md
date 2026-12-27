# @tupik/mobile

## 0.2.2

### Patch Changes

- e42e34a: - `createUpdateTransport` reads the manifest in an engine without `TextDecoder`, and takes memory for the manifest that arrives instead of
    4 MiB for each check.
  - `MAX_MANIFEST_BYTES` (4 MiB) is exported: the most bytes of a manifest.

## 0.2.1

### Patch Changes

- 2746220: Fixes in the session, the streams and the update hook.
  
  - `signIn` that cannot store the tokens leaves the session before it as it was. A refresh that was running is no longer dropped:
    its rotated tokens are kept, so the next refresh does not send one the server already replaced. Until the new tokens are stored,
    the session before goes on.
  - `createUpdateTransport` stops reading a manifest over 4 MiB, before its signature is checked.
  - `MAX_MANIFEST_ASSETS` (2000) is exported: the most assets an update may have.
  - The delay between two connection attempts is always a finite number. With `baseDelayMs: 0`, it was `NaN` after 1024 attempts in a
    row, and the next attempt had no wait.
- @tupik/client@1.22.2

## 0.2.0

### Minor Changes

- 2a4dfc5: Updates with assets, and a transport for the server of `@tupik/mobile-updates`.
  
  - `UpdateManifest.assets` lists the images and fonts of an update. They are part of the signature, their size and SHA-256 are
    checked, and `installer.install(manifest, bundle, assets)` runs only when every file is the signed one. The payload of a
    manifest without assets is the same as before. `maxBytes` now covers the bundle and the assets together.
  - `createUpdateTransport({ installationId })` asks for the manifest, downloads the files up to their signed size and reports the
    running update. A transport of your own needs `downloadAsset` for updates that have assets.
  - `UpdateRefusal` has two more values: `bad-asset` and `unsupported-assets`.

### Patch Changes

- @tupik/client@1.22.1

## 0.1.0

### Minor Changes

- d04dc26: New package: the layer between a React Native app and a Tupik backend, on top of `@tupik/client`.
  
  - `createSession` keeps the tokens in a `TokenStore`, sends the access token to the API only, and renews it once for any
    number of requests that need it. A refresh without an answer keeps the session and rejects the request; a refresh token that
    the server does not send again is kept. `createSessionClient<typeof app>(session)` is the typed client over it.
  - `@tupik/mobile/expo` has a `TokenStore` over `expo-secure-store`; the app passes the module.
  - `openEventStream` and `openSocket` reconnect under an exponential backoff with jitter, a refresh without an answer included,
    with a limit of time to connect and an optional one of silence, and `pauseInBackground` follows the state of the app.
  - `createDeepLinks` is an allow-list of links with typed params.
  - `createUpdates` is a hook for over-the-air updates that does nothing until a server, a verifier, an installer and the
    running version are given.

### Patch Changes

- @tupik/client@1.22.0

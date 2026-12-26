# @tupik/mobile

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

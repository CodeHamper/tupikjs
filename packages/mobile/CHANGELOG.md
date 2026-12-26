# @tupik/mobile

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

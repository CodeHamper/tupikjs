---
'@tupik/mobile': minor
---

New package: the layer between a React Native app and a Tupik backend, on top of `@tupik/client`.

- `createSession` keeps the tokens in a `TokenStore`, sends the access token to the API only, and renews it once for any
  number of requests that need it. `createSessionClient<typeof app>(session)` is the typed client over it.
- `@tupik/mobile/expo` has a `TokenStore` over `expo-secure-store`; the app passes the module.
- `openEventStream` and `openSocket` reconnect under an exponential backoff with jitter, and `pauseInBackground` follows the
  state of the app.
- `createDeepLinks` is an allow-list of links with typed params.
- `createUpdates` is a hook for over-the-air updates that does nothing until a server, a verifier and an installer are given.

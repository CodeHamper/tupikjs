# @tupik/mobile

The layer between a React Native app and a **Tupik** backend, on top of [`@tupik/client`](https://github.com/CodeHamper/tupikjs/tree/main/packages/client):
a session kept in the secure storage of the phone, streams that reconnect, deep links as an allow-list and a hook for
over-the-air updates.

- No dependencies outside `@tupik/*` and no native code. The platform comes in through small ports: you pass
  `expo-secure-store`, `Linking` and `AppState`, or your own objects of the same shape.
- No React either. Every subscription returns the function that ends it, ready for `useEffect` and `useSyncExternalStore`.

The package is in `0.x`: a minor release may change its API, and the changelog lists every change.

Documentation: [tupik.org/docs/mobile](https://tupik.org/docs/mobile/)

## Install

```bash
npx expo install @tupik/mobile @tupik/client expo-secure-store
```

Or start from an app that already has it: `npx create-tupik my-app --template mobile`.

## Session

```ts
import * as SecureStore from 'expo-secure-store';
import { createTypedClient } from '@tupik/client';
import { createSession, createSessionClient } from '@tupik/mobile';
import { createSecureTokenStore } from '@tupik/mobile/expo';
import type { app } from '../api/app'; // only the type

const baseUrl = 'https://api.acme.com';
const publicApi = createTypedClient<typeof app>({ baseUrl });

export const session = createSession({
  baseUrl,
  store: createSecureTokenStore(SecureStore),
  refresh: async ({ refreshToken = '' }, signal) => {
    const result = await publicApi.post('/sessions/refresh', { body: { refreshToken }, signal });
    if (result.ok) return result.data; // { accessToken, refreshToken?, expiresAt? }; without a refreshToken, the current one stays
    if (result.response?.status === 401) return null; // refused: the session ends
    throw result.error; // no answer: the session stays, to try again later
  },
});

export const api = createSessionClient<typeof app>(session);
```

`await session.signIn(tokens)` stores the tokens after a sign-in, and `await session.signOut()` forgets them. In a component:

```tsx
const status = useSyncExternalStore(session.subscribe, session.getStatus); // 'loading' | 'signed-out' | 'signed-in'
useEffect(() => void session.restore(), []);
```

What it takes care of:

- The access token goes only to the origin of `baseUrl`, never to another host.
- An answer 401 renews the token and repeats the request **once**. Any number of requests share one refresh. With `expiresAt`
  (epoch ms), the token is renewed 30 seconds before it expires.
- A renewal that gets no answer (`refresh` threw) keeps the session, and `session.fetch` rejects with that error, as it does when
  the network is down: try the request again later. The typed client gives it as a `network` failure. So a 401 that reaches you
  is final: the refresh was refused, or the new token was.
- `session.accessToken()` and `session.headers()` reject with that error too when the token has already expired, instead of
  handing it to a connection that `fetch` does not make.
- A server that does not rotate the refresh token may leave it out of the answer: the session keeps the one it has.
- A sign-out during a refresh is final: the tokens that arrive later are dropped, and a request of one user is
  never repeated as another. Writes to the store run one at a time.
- A sign-in that cannot be stored rejects and changes nothing: the session before it goes on, with the tokens of a refresh that was
  running.
- Without `refresh`, a 401 to a request that carried the token ends the session.
- The state has no token in it, so a token does not reach a render or a log of the state.

On iOS the Keychain outlives an uninstall: a reinstalled app may find its old session.

## Streams

```tsx
useEffect(() => {
  const stream = openEventStream(`${baseUrl}/events`, {
    fetch: session.fetch,
    onEvent: (event) => console.log(event.id, event.data),
    onStatus: (status) => setLive(status === 'open'),
  });
  const stopWatching = pauseInBackground(AppState, stream);
  return () => {
    stopWatching();
    stream.close();
  };
}, []);
```

`openSocket(url, { onMessage, headers: () => session.headers() })` is the same for a WebSocket, with `send(data)`, which answers
`false` when there is no open connection.

| | |
| --- | --- |
| Backoff | 1 s, doubled up to 30 s, half of each delay random. `backoff: { baseDelayMs, maxDelayMs, maxAttempts, stableAfterMs }`. The count starts over after 5 s of a stable connection |
| Server hints | `retry:` and `Retry-After` are the least it waits |
| Resume | The last event id goes in `Last-Event-ID` (SSE) |
| Token | With `session.fetch` or `session.headers()`, a refresh without an answer is tried again under the same backoff. With `session.fetch`, a refused one ends the stream with the session |
| Time limits | `connectTimeoutMs`: 1 minute for an attempt to connect, renewal of the token included. `idleTimeoutMs`: silence after which an open connection counts as lost; off by default |
| Ends for good | An error answer other than 408, 425, 429, 500, 502, 503, 504, 520 to 525, 527 and 530, an answer that is not an event stream, or the close codes 1003, 1008, 1009 and 1010 |
| Controls | `pause()`, `resume()` (also skips the current wait, for when the network comes back), `close()`, `status`, and a `signal` |

SSE needs a `fetch` that streams the body. The global one of Expo does; the one of React Native itself does not, and the stream
ends with an error that says so.

A phone that changes networks may keep a dead connection open for minutes. If the server sends something from time to time, set
`idleTimeoutMs` above that interval: a comment counts in SSE, but in a WebSocket only a message does, because the app does not see
the pings of the protocol. Or call `pause()` and `resume()` when your network library reports the change.

A refused WebSocket handshake does not tell its status to the app, so a 401 there cannot start a refresh: give the session an
`expiresAt`.

## Deep links

```ts
const links = createDeepLinks({
  prefixes: ['acme://', 'https://app.acme.com'],
  routes: {
    order: { path: '/orders/:id', query: ['tab'] },
    profile: '/profile',
  },
});

const stop = links.listen(Linking, (link) => navigate(link.name, link.params));

// or call a typed procedure
await links.dispatch(url, {
  order: ({ params }) => api.get('/orders/:id', { params }),
  profile: () => api.get('/me'),
});
```

Any app or web page can open a link, so it is input from a stranger. Only the prefixes and routes on the list pass; a param has 1 to
128 letters, digits, `_` and `-` unless the route gives its own `RegExp`; other query parameters are dropped. A handler that
changes data must ask the user first.

## Updates

```ts
const updates = createUpdates({
  endpoint,
  channel,
  platform: 'android',
  runtimeVersion: '1',
  current: { id: 'built-in', createdAt: BUILD_TIME }, // the bundle that is running, in epoch ms
  transport: createUpdateTransport({ installationId }), // a random id kept on the device
  verifier,
  installer,
});
const result = await updates.checkForUpdate();
if (result.status === 'available') await updates.applyUpdate(result.manifest);
```

The server is [`@tupik/mobile-updates`](https://github.com/CodeHamper/tupikjs/tree/main/packages/mobile-updates), which you run
yourself, and `createUpdateTransport` talks to it. There is no native installer: `installer` and `verifier` are yours. Until the
address, the channel, `current` and the three ports are given, both functions answer `{ status: 'disabled', missing }` and call nothing.
When they are, an update is installed only if its signature is good, it is for this channel, platform and `runtimeVersion`, it is newer
than the running one, and the size and SHA-256 of the bundle and of every asset match. `manifestPayload` gives the bytes to sign.

The installer gets `(manifest, bundle, assets)`. A `transport` of your own needs `downloadAsset` for updates that have assets; without it
they are refused as `unsupported-assets`.

`current` is the `id` and `createdAt` of the manifest of the running update, or the time of the build for the bundle built into the
app. An old update has a good signature too, so without `current` the hook stays off. `createUpdateTransport` stops a download that goes
over the signed size, and a manifest over 4 MiB; a `transport` of your own should do the same. It uses `TextDecoder` when the engine has it.
Without it, as in some versions of Hermes, `response.text()` reads the manifest, and the size is checked after the download. No call has a time limit: `checkForUpdate(signal)` and
`applyUpdate(manifest, signal)` stop with the `AbortSignal` you give.

## API

| Export | Purpose |
| --- | --- |
| `createSession(options)` | The session: `getStatus`, `subscribe`, `restore`, `signIn`, `signOut`, `accessToken`, `headers`, `fetch` |
| `createSessionClient<typeof app>(session, options?)` | Typed client over the session, with a timeout of 30 s |
| `TokenStore`, `createMemoryTokenStore()` | Port of the storage (`get`, `set`, `delete`), and one in memory for tests |
| `createSecureTokenStore(SecureStore, options?)` | From `@tupik/mobile/expo`: the port over `expo-secure-store` |
| `openEventStream(url, options)`, `openSocket(url, options)` | Reconnecting SSE and WebSocket |
| `pauseInBackground(AppState, ...streams)` | Pauses in the background, resumes when active |
| `createDeepLinks({ prefixes, routes })` | `parse`, `dispatch`, `listen` |
| `createUpdates(options)`, `manifestPayload(manifest)` | Update hook, and what the server signs |
| `MAX_MANIFEST_ASSETS` | Most assets of an update, 2000: one with more is refused |
| `MAX_MANIFEST_BYTES` | Most bytes of a manifest, 4 MiB: `createUpdateTransport` refuses a larger one |
| `createUpdateTransport({ installationId })` | Port of the update server: `check`, `download`, `downloadAsset`, `report` |

## License

MIT

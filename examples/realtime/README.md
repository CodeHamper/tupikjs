# Realtime: SSE and WebSocket

A chat feed on Node.js with both transports and the reconnecting clients from `@tupik/client`.

![Publishing a message and the first SSE frames](./docs/terminal.svg)

- `GET /events` (Server-Sent Events): replays the events after `Last-Event-ID` from a small backlog, then streams
  live ones. `connectSse(url, { reconnect: true })` reopens a dropped stream and sends the last id it saw.
- `GET /ws` (WebSocket): the route calls `upgradeWebSocket` from `@tupik/node`, which upgrades natively (no `ws`
  dependency). The upgrade request runs the route like any request, with the same rate limit, `access` and headers
  (bearer token or session cookie), so an anonymous client gets 401 before the handshake. Messages above 4 KiB close
  the socket (1009). `createWebSocket(url, { reconnect: true })` reconnects with backoff.
- `POST /messages`: publishes to both. Everything is rate limited per user.

`src/hub.ts` is an in-process pub/sub; with more than one instance, put Redis, a queue or a Durable Object behind
the same interface.

```bash
pnpm start
curl -N localhost:3000/events -H 'authorization: Bearer demo-ana'
curl localhost:3000/messages -H 'authorization: Bearer demo-bia' -H 'content-type: application/json' -d '{"text":"hi"}'
pnpm check
```

The tests run SSE through `app.fetch` and WebSocket on a loopback server (port 0): the server drops every
connection and the clients come back on their own. Browsers cannot set headers on a WebSocket, so they rely on
the session cookie; the tests use Node's built-in `WebSocket` with its non-standard `headers` option, like a mobile
or server client would. Audit: `3 routes: no
findings`.

---
'@tupik/client': patch
---

WebSocket reconnects back off for an accept-then-close server. The attempt count used to start over on every `open`, so a server that accepted and closed at once got a reconnect every `baseDelayMs` (500 ms by default) forever. Now the count starts over only after the connection has stayed open for 5 s; until then each attempt doubles the delay up to `maxDelayMs`, and `maxAttempts` counts those attempts too. Options and defaults are unchanged.

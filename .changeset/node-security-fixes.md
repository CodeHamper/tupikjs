---
'@tupik/node': patch
---

`bodyLimit` (in `serve`, `dispatch` and `toWebRequest`) and the WebSocket `maxPayload` no longer fail open on a bad value. `NaN` (for example `Number(process.env.LIMIT)` with the variable unset), a negative number or a string used to disable the limit silently, because every `size > NaN` is false; they now throw a `RangeError` (`serve` at startup, `toWebRequest` as a rejection, `upgradeWebSocket` as a 500 from the route). `Infinity` still turns a limit off on purpose.

Fragmented WebSocket messages are joined into one growing buffer instead of one object per frame. A client sending empty continuation frames could make the server hold about 35 times the bytes it sent, without bound, because empty frames never counted against `maxPayload`.

`ServeCluster.close()` now cancels every pending worker respawn. When several workers died at once, only the last respawn timer was cancelled, so a worker could be forked after shutdown and keep the primary alive.

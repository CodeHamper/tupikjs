---
'@tupik/node': patch
---

A response to a `HEAD` request on the Node driver no longer reads its body. A streaming body handed to the driver
by an app's `fetch` is cancelled instead, so its source stops, as it already did for responses built by `createApp`.
The request body of the driver is also read into one buffer that grows up to the limit, not kept chunk by chunk,
so a body sent in one-byte chunks costs about its size in memory.

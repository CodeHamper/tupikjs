---
'@tupik/node': patch
'@tupik/uws': patch
---

A client that leaves in the middle of an upload is no longer logged as a failure of the handler, nor sent to the `onError`
hooks of a Tupik app. The read of the body now fails with an `HttpError` (499, `CLIENT_DISCONNECTED`) on both drivers, so access
logs and traces show 499 instead of 500. It used to be a plain `Error`, with a different message on each driver. Any other error,
also one the handler throws after the client left, is still logged.

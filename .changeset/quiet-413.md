---
'@tupik/node': patch
'@tupik/uws': patch
---

A request body above `bodyLimit` no longer writes a stack trace to the log, nor calls the `onError` hooks of a Tupik app: it is
answered 413 like the other failures of the client. `@tupik/uws` logged every one of them, and `@tupik/node` the ones sent
without a `content-length`. `PayloadTooLargeError` of `@tupik/node` is now an `HttpError` with the code `PAYLOAD_TOO_LARGE`.
`@tupik/uws` refuses a `content-length` above the limit before the app runs, as `@tupik/node` does; before, the handler ran and
its answer was replaced by the 413. Failures of a handler are still logged.

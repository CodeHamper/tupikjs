---
'@tupik/client': minor
---

Add `retry.onRetry`, an observer called once before each scheduled retry (never after the final attempt) with a
`RetryInfo`: the 1-based `attempt`, the `delayMs` wait, the response `status` when one came back, or the `error` of a
network failure. An error thrown by the observer, or a rejected promise it returns, is ignored, so it cannot change the
request. Without `onRetry` the retry behavior is unchanged.

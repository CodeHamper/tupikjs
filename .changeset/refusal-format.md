---
'@tupik/core': minor
---

New `createApp({ onRefusal })`: a hook that answers the requests validation (400) and `access` (401, 403, 404) refuse, for
an app whose clients already expect another error format. It receives an `HttpError` with the `status`, `code` and
`message` of the refusal, and the validation issues in `details`. Without it, or when it returns nothing, the answer is
the same `application/problem+json` as before. Middleware sees the status of the translated answer after `await next()`,
and `onError` hooks still do not receive refusals.

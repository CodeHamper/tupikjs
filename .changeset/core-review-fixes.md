---
'@tupik/core': patch
'@tupik/schema': patch
---

Review fixes in the core. An `onSend` hook that throws now reaches `onError` and answers 500 (or the `onError` response) instead of rejecting `app.fetch`. An `onRequest` hook that answers early releases the unread body clone. A `HEAD` response cancels the streamed body it drops. Data-class walks follow schemas up to 256 levels (was 32, which silently skipped secret fields deeper down); a deeper schema is refused at registration. `pathnameOf` ignores a `/` inside the query. `isJsonContentType` matches the media type only, case-insensitively. Context `set-cookie` headers are not duplicated. `serializeCookie` refuses `partitioned` without `secure`. The schema serializer omits `undefined` under a `null` shape and does not encode arrays as objects.

---
'@tupik/mobile-updates': patch
---

- The time limit of the publisher covers the whole answer. One that stops in the middle is tried again, like a lost one, and the error of
  a timeout names the request and the limit. `publish` whose activation was tried again says that it published.
- `PUT /releases/:releaseId` takes up to 4 MiB. With the default of 1 MiB, a release with 2000 assets and the longest paths got a 413.
- When an authenticator fails and the grants of the others do not cover the operation, the answer is a 500, logged and tried again by the
  publisher. It was a 403.
- `createTokenAuth` gives the grant of every entry with the same `sha256`, not only of the first.
- `tupik-updates` refuses an empty `--release`, `--from` or `--to`.

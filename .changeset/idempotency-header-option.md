---
"@tupik/middleware": minor
---

`idempotency` takes a `header` option: the request header that carries the key (default `Idempotency-Key`).

- The name is matched case-insensitively and appears in the `IDEMPOTENCY_KEY_REQUIRED` and `IDEMPOTENCY_KEY_INVALID`
  messages. With a custom header, `Idempotency-Key` is an ordinary header: nothing is stored or replayed for it.
- A value that is not a header name (empty, with spaces, a colon or non-ASCII characters) throws a `TypeError` when
  the middleware is created.
- Without the option nothing changes.

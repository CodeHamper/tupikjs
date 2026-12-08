---
'@tupik/core': patch
'@tupik/mcp': patch
---

`@tupik/core`: `new HttpError` rejects a status that is not an integer from 200 to 599 (or is 204, 205 or 304) with a `RangeError`, and `readLimitedBytes` is now exported as public API (reads a body stream up to a byte limit, throwing `HttpError` 413 above it). `@tupik/mcp` reads its request body with the core helper instead of a private copy.

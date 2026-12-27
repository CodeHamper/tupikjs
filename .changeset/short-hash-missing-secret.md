---
'@tupik/password': patch
---

`shortHash(value, { secret: undefined })` throws `TypeError` instead of giving a plain SHA-256. A missing environment variable used to
remove the secret without any warning. Leave `secret` out for a hash without one.

---
'@tupik/password': patch
---

`hashPassword` and `verifyPassword` throw `TypeError` when `secret` is present but `undefined`, `null`, empty or not a string or
`Uint8Array`. A missing environment variable used to remove the pepper without any warning. Leave `secret` out for no pepper, also
to verify hashes that were made while the variable was missing.

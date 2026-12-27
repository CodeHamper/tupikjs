---
'@tupik/password': minor
---

`passwordFingerprint(phc)` gives the SHA-256 of a stored hash, to put in a session or token: a new password ends the ones issued before.
`shortHash(value, { secret?, bytes? })` gives a short key for an IP, an e-mail or a slug, so a rate limit does not store the value. Pass a
`secret`: without one, a value from a small set can be found by dictionary. The HMAC key is
derived from it for this function alone, so a short hash is never a valid signature of a token made with the same secret.

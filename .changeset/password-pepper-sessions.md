---
"@tupik/password": patch
---

Documentation: adding or replacing a pepper ends the sessions that carry a `passwordFingerprint`. The sign-in example now updates
`user.passwordHash` with the new hash, so a token issued right after it is valid, and the text says to pass the same `profile` to
`needsRehash` and `hashPassword`.

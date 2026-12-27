---
'@tupik/middleware': minor
---

Check outbound URLs at run time, and derive one HMAC key per use of a secret.

- `assertPublicHttpsUrl(input, { allowedHosts? })` and `isPublicHttpsUrl` accept only `https:` URLs without a user name or password, and
  refuse `localhost` and IP literals in private, link-local, CGNAT, documentation, multicast and reserved ranges, also in decimal,
  hexadecimal, octal or IPv4-mapped form. IPv6 is accepted only in public global unicast, without 6to4 and Teredo. They do no DNS lookup and do not follow redirects: see the README for what is left to the caller.
- `isBlockedIpAddress(ip)` checks one address, such as the answer of a DNS lookup.
- `keyContext` in `signJwt`, `verifyJwt`, `jwt` and `csrf` derives the HMAC key from the secret and a label (HKDF-SHA-256), so one secret in
  two places gives two keys. It is off by default, and tokens already issued keep working; turning it on refuses the ones signed before.
- `deriveHmacKey(secret, context, hash?)` gives the same kind of key for your own signatures.

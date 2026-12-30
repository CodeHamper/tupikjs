---
'@tupik/node': patch
---

The cache of known `Host` values evicts only its oldest entry when full, instead of clearing everything, so a burst
of spoofed `Host` headers no longer wipes the server's own names. It stays bounded at 64 entries.

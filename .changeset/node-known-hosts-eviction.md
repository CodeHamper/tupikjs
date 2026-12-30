---
'@tupik/node': patch
---

The cache of known `Host` values evicts only its oldest entry when full, so it no longer clears all entries at
once. A burst of distinct `Host` headers still evicts older names one at a time. It stays bounded at 64 entries.

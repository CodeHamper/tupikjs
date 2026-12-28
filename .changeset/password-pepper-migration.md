---
'@tupik/password': patch
---

The README explains how to add a pepper to existing hashes: a hash made without one does not verify once `secret` is set, and
`needsRehash` does not detect it.

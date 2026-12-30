---
'@tupik/password': patch
---

Document the Workers memory limit: the default `maxMemoryCost` (256 MiB) is above a Worker's 128 MB, so pass a lower
ceiling such as `{ maxMemoryCost: 65536 }` when verifying hashes you do not control. Defaults are unchanged.

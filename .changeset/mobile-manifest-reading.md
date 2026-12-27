---
'@tupik/mobile': patch
---

- `createUpdateTransport` reads the manifest in an engine without `TextDecoder`, and takes memory for the manifest that arrives instead of
  4 MiB for each check.
- `MAX_MANIFEST_BYTES` (4 MiB) is exported: the most bytes of a manifest.

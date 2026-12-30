---
'@tupik/lint': patch
'@tupik/mobile-updates': patch
'@tupik/openapi': patch
'@tupik/pages': patch
'@tupik/testing': patch
---

Trim leading and trailing slashes with linear index scans instead of regular expressions. Inputs with long runs of slashes (a lint directory pattern, an update server URL, the `tupik` CLI working directory, `llms.base`, image `variants`, the `cloudflareImages` origin and source, and the test app `baseUrl`) are now trimmed in linear time. Security hardening flagged by static analysis; no behavior change.

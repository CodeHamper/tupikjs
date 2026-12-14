---
"@tupik/pages": patch
---

README: the examples build their schemas with `@tupik/schema/builders` (`.secret()` and `.pii()` on the field) instead
of Zod. No code change: `props`, `input` and collection schemas still take any Standard Schema v1.

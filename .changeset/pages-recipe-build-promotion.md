---
"@tupik/pages": patch
---

Documentation: the README recipe "One build from staging to production" shows how to read per-environment values at runtime (`@tupik/env`, a `/config.json` route answered with `publicEnv`) instead of freezing them with `import.meta.env`, and what stays specific to a build (absolute URLs in prerendered pages, `base`).

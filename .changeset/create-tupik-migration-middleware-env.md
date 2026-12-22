---
'create-tupik': patch
---

`create-tupik --from astro` writes a `MIGRATION.md` section for middleware and environment variables. It maps
`src/middleware.ts` to `module.use(...)` with `@tupik/middleware`, and `import.meta.env` settings to `defineEnv` and
`publicEnv` from `@tupik/env`, each with a `TODO(migration)` item. The site migration guide gets the matching Astro row.

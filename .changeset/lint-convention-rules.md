---
"@tupik/lint": minor
---

Three rules that keep conventions of a Tupik project, all `warn` by default:

- `tupik/relative-import-extension`: a relative `import`, `export ... from` or `import()` without a file extension, or pointing at a folder. Native ESM adds no extension and looks up no index file, so the specifier must name the file (`./user.js`).
- `tupik/no-decorators`: a decorator, or an import of `reflect-metadata`. Routes, access and dependencies are declared with fluent builders and inferred types.
- `tupik/no-process-env-in-handler`: `process.env` or `Bun.env` read inside a route handler. Validate the environment once at startup (`@tupik/env`) and pass the value in.

Set a rule to `"off"` in the config to disable it. The `--help` rule list is aligned to the longest rule id.

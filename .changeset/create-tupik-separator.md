---
'create-tupik': patch
---

A literal `--` is ignored instead of failing with `Unknown option: --`. pnpm and bun pass it on to the CLI, so
`pnpm create tupik@latest my-site -- --template pages` now works like the npm form.

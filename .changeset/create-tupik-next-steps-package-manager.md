---
'create-tupik': patch
---

The next steps printed after a scaffold name the package manager that started the CLI: `pnpm create tupik` prints
`pnpm install` and `pnpm run dev`, `yarn` and `bun` likewise. The default is npm, also when the caller is unknown. The bun
template keeps its bun commands. The generated files still show npm commands.

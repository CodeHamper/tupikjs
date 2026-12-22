# Pages starters

The files in `pages/` are what `create-tupik --template pages --theme <name>` emits: `shared/` for every theme, then
the theme folder (`landing/`, `blog/`, `docs/` or `dashboard/`). Edit them directly as real `.tsx`, `.ts` and `.css` files; the CLI
reads them at run time. `__TUPIK_BRAND__` is replaced by the brand of the project name (for example `My Site`).
`package.json`, `tsconfig.json`, `README.md` and `.gitignore` are generated in `src/pages-starter/index.ts`, not kept here.
Run `pnpm templates:sync` to regenerate `templates/` after a change.

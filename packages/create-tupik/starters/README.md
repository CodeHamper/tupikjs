# Starters

## Pages

The files in `pages/` are what `create-tupik --template pages --theme <name>` emits: `shared/` for every theme, then
the theme folder (`landing/`, `blog/`, `docs/` or `dashboard/`). Edit them directly as real `.tsx`, `.ts` and `.css` files; the CLI
reads them at run time. `__TUPIK_BRAND__` is replaced by the brand of the project name (for example `My Site`).
`package.json`, `tsconfig.json`, `README.md` and `.gitignore` are generated in `src/pages-starter/index.ts`, not kept here.
Run `pnpm templates:sync` to regenerate `templates/` after a change.

## Mobile

`mobile/` is what `create-tupik --template mobile` emits. The tokens are `__TUPIK_BRAND__`, `__TUPIK_SLUG__`, `__TUPIK_SCHEME__` and
`__TUPIK_APP_ID__`; `package.json`, `tsconfig.json` and `.gitignore` are generated in `src/mobile-starter/index.ts`. The CI job
`mobile-template` generates the project, installs it, runs its checks and bundles both platforms.

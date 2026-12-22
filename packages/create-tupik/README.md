# create-tupik

Scaffold a new **Tupik** app for Node.js, Bun or Cloudflare Workers.

Documentation: [tupik.org/docs/quickstart](https://tupik.org/docs/quickstart/)

## Usage

```bash
pnpm create tupik my-api --template node
# or
npm create tupik@latest my-api -- --template bun
npx create-tupik edge-api -t workers
npx create-tupik site --template pages --theme blog
npx create-tupik site --from astro
```

```text
Usage: create-tupik [directory] [options]

  -t, --template <name>  node | bun | workers | pages
  --theme <name>         pages theme: landing | blog | docs | dashboard (default landing; implies --template pages)
  --from <name>          migration scaffold: astro (the pages starter plus MIGRATION.md; default theme blog)
  -f, --force            write into a non-empty directory
  -h, --help             show this help
  -v, --version          print the version
```

Missing directory, template (and theme, for `pages`) are asked interactively. The CLI only writes files; it never runs
`install`, so it works offline. Then:

```bash
cd my-api
npm install
npm run dev
```

The next steps name the package manager that started the CLI: `pnpm create tupik` prints `pnpm install` and
`pnpm run dev`, and npm is the default when the caller is unknown. The bun template always prints its bun commands.
The generated files (this README, `AGENTS.md`) show npm commands, so they do not change with the caller.

The `pages` template is a Preact SSR + islands site on [Tupik UI](https://tupik.org/ui/) with four themes:

| Theme | What it is |
| --- | --- |
| `landing` (default) | A product landing page. |
| `blog` | A blog from Markdown files, with an RSS feed and `llms.txt`. |
| `docs` | A documentation site: sidebar, article, previous/next links, a feedback island and one MDX page. |
| `dashboard` | An app dashboard: sidebar shell, stats, charts, tables, a board, an inbox and settings. |

### Migration scaffold (`--from astro`)

```bash
npx create-tupik site --from astro            # the blog theme
npx create-tupik site --from astro --theme docs
```

It writes the Pages starter and one more file, `MIGRATION.md`: a playbook that maps `src/content.config.ts` and its
collections to `defineCollection`, pages and `getStaticPaths` to `definePage` and `prerender`, `client:*` directives
to islands and `astro:assets` to `@tupik/pages/image`, with a `TODO(migration)` checkbox for each piece of work. The
generated README links it.

The flag does not read the source project and converts nothing: there is no transpiler, and no source file is
parsed. The starter runs as generated, and you replace its content and pages following the playbook. It implies
`--template pages`, takes `--theme`, conflicts with `--example` and with any other template, and refuses a non-empty
directory without `--force`, like every template. Run it in a new folder next to the source project, not inside it.

Requires Node.js 22.12 or later.

## License

MIT

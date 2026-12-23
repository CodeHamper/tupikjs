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

Options:
  -t, --template <name>  node | bun | workers | pages (pages: Preact SSR + islands on Tupik UI, a preview)
  --theme <name>         pages theme: landing | blog | docs | dashboard (default landing; implies --template pages)
  --example <name>       complete example app: minimal | webhooks | realtime | mcp-server (implies the Node.js
                         runtime; orthogonal to --template, which may only be node or omitted)
  --from <name>          migration scaffold: astro (the pages starter plus MIGRATION.md, a playbook
                         with TODO items; default theme blog; no source file is read or converted)
  -f, --force            write into a non-empty directory
  -h, --help             show this help
  -v, --version          print the version
```

Missing directory, template (and theme, for `pages`) are asked interactively. With `--example`, only the directory is
asked. The CLI only writes files; it never runs `install`, so it works offline. Then:

```bash
cd my-api
npm install
npm run dev
```

The next steps name the package manager that started the CLI: `pnpm create tupik` prints `pnpm install` and
`pnpm run dev`, and npm is the default when the caller is unknown. The bun template always prints its bun commands.
The generated files (this README, `AGENTS.md`) show npm commands, so they do not change with the caller.

How to pass flags depends on the package manager. `npm create` needs `--` before them, as in
`npm create tupik@latest my-api -- --template bun` above; without it npm reads `--template` as its own config and the
template is not applied. pnpm and bun do not need it: `pnpm create tupik my-site --template pages --theme docs`. They pass a
literal `--` on to the CLI, which ignores it, so the npm form works with them too.

The `pages` template is a Preact SSR + islands site on [Tupik UI](https://tupik.org/ui/) with four themes:

| Theme | What it is |
| --- | --- |
| `landing` (default) | A product landing page. |
| `blog` | A blog from Markdown files, with an RSS feed and `llms.txt`. |
| `docs` | A documentation site: sidebar, article, previous/next links, a feedback island and one MDX page. |
| `dashboard` | An app dashboard: sidebar shell, stats, charts, tables, a board, an inbox and settings. |

### Example apps (`--example`)

```bash
npx create-tupik chat --example realtime
```

| Example | What it is |
| --- | --- |
| `minimal` | The smallest useful API on Node.js: public routes, one authenticated route, typed errors. |
| `webhooks` | Signed GitHub and Stripe webhooks with delivery dedup, and an `Idempotency-Key` API route. |
| `realtime` | Server-Sent Events with `Last-Event-ID` resume and native WebSocket, with tests. |
| `mcp-server` | An MCP server built from the route contract: tagged routes become tools. |

An example is a complete Node.js app with tests. It runs on Node.js only, so `--template` may be omitted or `node`, and
it conflicts with `--theme` and `--from`.

### Migration scaffold (`--from astro`)

```bash
npx create-tupik site --from astro            # the blog theme
npx create-tupik site --from astro --theme docs
```

It writes the Pages starter and one more file, `MIGRATION.md`: a playbook that maps `src/content.config.ts` and its
collections to `defineCollection`, pages and `getStaticPaths` to `definePage` and `prerender`, `client:*` directives
to islands, `astro:assets` to `@tupik/pages/image`, and `src/middleware.ts` and `import.meta.env` to `module.use(...)`
and `defineEnv`, with a `TODO(migration)` checkbox for each piece of work. The generated README links it.

The flag does not read the source project and converts nothing: there is no transpiler, and no source file is
parsed. The starter runs as generated, and you replace its content and pages following the playbook. It implies
`--template pages`, takes `--theme`, conflicts with `--example` and with any other template, and refuses a non-empty
directory without `--force`, like every template. Run it in a new folder next to the source project, not inside it.

Requires Node.js 22.12 or later.

## License

MIT

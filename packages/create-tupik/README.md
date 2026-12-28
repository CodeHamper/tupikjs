# create-tupik

Scaffold a new **Tupik** app for Node.js, Bun or Cloudflare Workers, a Pages site or a mobile app.

Documentation: [tupik.org/docs/quickstart](https://tupik.org/docs/quickstart/)

## Usage

```bash
pnpm create tupik my-api --template node
# or
npm create tupik@latest my-api -- --template bun
npx create-tupik edge-api -t workers
npx create-tupik site --template pages --theme blog
npx create-tupik site --from astro
npx create-tupik my-app --template mobile
```

```text
Usage: create-tupik [directory] [options]

Options:
  -t, --template <name>  node | bun | workers | pages | mobile (pages: Preact SSR + islands on Tupik UI, a preview;
                         mobile: an Expo app with a Tupik backend)
  --theme <name>         pages theme: landing | blog | docs | dashboard (default landing; implies --template pages)
  --example <name>       complete example app: minimal | webhooks | realtime | mcp-server (implies the Node.js
                         runtime; orthogonal to --template, which may only be node or omitted)
  --from <name>          migration scaffold: astro | hugo | jekyll | next (the pages starter plus
                         MIGRATION.md, a playbook with TODO items; default theme blog; no source file is read
                         or converted)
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

### Mobile app (`--template mobile`)

```bash
npx create-tupik my-app --template mobile
```

An Expo and React Native app with an example Tupik API next to it: sign-in, a list with live events and a screen that opens by
link. The calls are typed from the API (`@tupik/client`), the session, streams and links come from
[`@tupik/mobile`](https://github.com/CodeHamper/tupikjs/tree/main/packages/mobile), and the screens use
[`@tupik/ui-native`](https://github.com/CodeHamper/tupikjs/tree/main/packages/ui-native).

- The project uses npm, whatever started the CLI: its workflow installs from `package-lock.json`.
- `npm run api` serves the example API, `npm run android` and `npm run ios` compile and open a development app.
- `.github/workflows/mobile.yml` checks each change and builds a signed `.aab` or `.apk` (Linux runner) or `.ipa` (macOS runner,
  optional) on request, **in your repository, with your GitHub Actions and your secrets**. The result is an artifact of the run.
  Tupik runs no build service and nothing is uploaded to a store.
- `docs/release.md` is the checklist: store accounts, keys, secrets, variants, `versionCode` and `buildNumber`.
- `src/updates.ts` is a hook for over-the-air updates. It does nothing until you give it a server, a verifier, an
  installer and the version that is running.

Replace `com.example` in `app.config.ts` before the first release.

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

### Migration scaffold (`--from`)

```bash
npx create-tupik site --from astro            # the blog theme
npx create-tupik docs --from hugo --theme docs
npx create-tupik blog --from jekyll
npx create-tupik www --from next
```

It writes the Pages starter and one more file, `MIGRATION.md`: a playbook for that source, with mapping tables and a
`TODO(migration)` checkbox for each piece of work. The generated README links it. One project takes one source: a second
`--from` is refused.

| Source | What the playbook maps |
| --- | --- |
| `astro` | `src/content.config.ts` and its collections to `defineCollection`, pages and `getStaticPaths` to `definePage` and `prerender`, `client:*` directives to islands, `astro:assets` to `@tupik/pages/image`, `src/middleware.ts` and `import.meta.env` to `module.use(...)` and `defineEnv`. |
| `hugo` | Sections, page bundles and front matter to collections, `layouts/` and partials to pages and components, taxonomies and pagination to `prerender`, shortcodes to Markdown or MDX, `hugo.toml`, `aliases` and `/index.xml` to `createPages` and `rssFeed`. |
| `jekyll` | `_posts`, `_drafts`, collections and `_data` to `defineCollection` and `defineData`, each `permalink` style to a route, `_layouts`, `_includes` and Liquid to components, and the SEO, sitemap, feed and redirect plugins to `createPages`. |
| `next` | App Router and Pages Router files to `src/pages`, static, ISR and dynamic rendering to `prerender` or `cache`, `'use client'` to islands, the metadata API to `head`, `next/image`, route handlers, middleware and `next.config`. |

The flag does not read the source project and converts nothing: there is no transpiler, and no source file is
parsed. The starter runs as generated, and you replace its content and pages following the playbook. It implies
`--template pages`, takes `--theme`, conflicts with `--example` and with any other template, and refuses a non-empty
directory without `--force`, like every template. Run it in a new folder next to the source project, not inside it.

Requires Node.js 22.12 or later.

## License

MIT

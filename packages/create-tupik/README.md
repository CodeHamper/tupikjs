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
```

```text
Usage: create-tupik [directory] [options]

  -t, --template <name>  node | bun | workers | pages
  --theme <name>         pages theme: landing | blog | docs | dashboard (default landing; implies --template pages)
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

The `pages` template is a Preact SSR + islands site on [Tupik UI](https://tupik.org/ui/) with four themes:

| Theme | What it is |
| --- | --- |
| `landing` (default) | A product landing page. |
| `blog` | A blog from Markdown files, with an RSS feed and `llms.txt`. |
| `docs` | A documentation site: sidebar, article, previous/next links and a feedback island. |
| `dashboard` | An app dashboard: sidebar shell, stats, charts, tables, a board, an inbox and settings. |

Requires Node.js 22.12 or later.

## License

MIT

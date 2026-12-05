# create-tupik

Scaffold a new **Tupik** app for Node.js, Bun or Cloudflare Workers.

Documentation: [tupik.org/docs/quickstart](https://tupik.org/docs/quickstart/)

## Usage

```bash
pnpm create tupik my-api --template node
# or
npm create tupik@latest my-api -- --template bun
npx create-tupik edge-api -t workers
```

```text
Usage: create-tupik [directory] [options]

  -t, --template <name>  node | bun | workers
  -f, --force            write into a non-empty directory
  -h, --help             show this help
  -v, --version          print the version
```

Missing directory or template are asked interactively. The CLI only writes files; it never runs
`install`, so it works offline. Then:

```bash
cd my-api
npm install
npm run dev
```

Requires Node.js 22.12 or later.

## License

MIT

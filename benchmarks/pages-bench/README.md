# Pages build benchmark

Builds the same small static site with three frameworks and reports how long each build takes and what it writes.

| Fixture | Framework | Build command |
| --- | --- | --- |
| [`fixtures/tupik`](fixtures/tupik) | Tupik Pages (`@tupik/pages`, Vite plugin, `target: 'static'`) | `vite build` |
| [`fixtures/astro`](fixtures/astro) | Astro (content collections, static output) | `astro build` |
| [`fixtures/next`](fixtures/next) | Next.js (app router, `output: 'export'`) | `next build` |

## Run it

```bash
pnpm install                         # the workspace, once
node benchmarks/pages-bench/run.mjs  # or: pnpm bench:pages
```

It prints a table and writes `results.json` next to `run.mjs` (not committed). Both name the Tupik that was measured:
the versions of `@tupik/pages`, `@tupik/core` and `@tupik/schema` and the commit of the repository (`-dirty` when
`packages/` has uncommitted changes, `unknown` outside git). `--only tupik,astro` limits the
fixtures. A full run takes under a minute after the first install.

## The site

52 pages: a home page that lists 50 posts, one page per post at `/posts/<slug>` and `/sobre`. Every page has the
same header, navigation, `<main>` and footer, and one shared stylesheet.

The content is 52 Markdown files with frontmatter (`title`, `date`, `excerpt`; four paragraphs per post), written by
[`corpus/gerar.mjs`](corpus/gerar.mjs) from fixed lists of sentences picked by post index. There is no randomness
and no clock in it. The generated files and the stylesheet ([`corpus/site.css`](corpus/site.css)) are committed in
each fixture, byte for byte the same, so the equivalence can be checked by reading the repository:

```bash
node benchmarks/pages-bench/corpus/gerar.mjs --check   # the committed files are what the generator writes
diff -r benchmarks/pages-bench/fixtures/tupik/src/content benchmarks/pages-bench/fixtures/next/content
```

## Method

- **Same input, same machine.** One run of `run.mjs` builds the three fixtures one after the other. It first checks
  the corpus against the generator and stops if a file differs.
- **Not timed:** installing dependencies (`pnpm install --ignore-workspace --frozen-lockfile` inside a fixture, only
  when it has no `node_modules`) and building the workspace packages the Tupik fixture links to
  (`turbo run build --filter=@tupik/pages --filter=@tupik/schema`).
- **Timed:** the framework's own CLI from `node_modules/.bin`, as a child process, from start to exit. No package
  manager start-up is inside the number. The time is wall clock in milliseconds.
- **Two builds per fixture.** Build 1 is cold: the output folder and the framework's caches are removed first
  (`node_modules/.vite`; `.astro` and `node_modules/.astro`; `.next`). Build 2 removes only the output folder, so it
  shows what the framework's own cache saves.
- **Output:** bytes of the folder a static host would serve (`dist/client`, `dist`, `out`), not compressed, split
  into `.html`, `.css`, `.js` and everything else, plus the number of HTML files and the largest `.js` file.
- **Checked on every build:** each of the 52 routes has an HTML file that contains the `<h1>` title and every
  paragraph of its corpus file. A missing page or paragraph stops the run.
- Telemetry is turned off for the builds (`ASTRO_TELEMETRY_DISABLED`, `NEXT_TELEMETRY_DISABLED`).

The fixtures install outside the pnpm workspace, each with its own `package.json` and lockfile, and every dependency
is pinned to an exact version. The Tupik fixture is the exception for `@tupik/core`, `@tupik/pages` and
`@tupik/schema`, which are linked from `packages/` so the benchmark measures the code in this repository.

### Notes on equivalence

Each fixture is the smallest idiomatic version of the site with the framework's defaults. Where the frameworks
differ, the difference is left in and listed here:

- **Markdown.** Tupik Pages and Astro read the files through their content collections and built-in Markdown
  renderers. Next.js has no content layer, so its fixture reads the files from disk with `gray-matter` and `marked`.
  The corpus avoids quotes, dashes and ellipses, which the renderers treat differently.
- **Type checking.** `next build` type-checks the project as part of the build; `vite build` and `astro build` do
  not. The default is kept in all three.
- **Stylesheet.** The source file is the same. Astro inlines a stylesheet this small into every page (its default),
  which is why it reports 0 kB of CSS and more HTML; the other two write one `.css` file.
- **Client JavaScript.** No page has interactive components. Tupik Pages and Astro ship no script for such a page
  (Tupik writes an empty client entry file, 0 bytes); Next.js ships its runtime and one RSC payload (`.txt`, counted
  under "other") per page.
- **Extra pages.** Next.js also writes `404.html` and `_not-found.html`, so it has 54 HTML files for 52 pages. The
  other fixtures define no 404 page.
- **Links** are plain `<a href>` in the three fixtures, so the HTML matches; `next/link` and prefetching are not
  used.
- **Head.** Each page sets `<title>` and `<meta name="description">` through the framework's own mechanism
  (`definePage` `title`/`head`, layout props, `metadata`/`generateMetadata`). The tags each framework adds on its
  own are left as they are.
- **File layout.** Tupik Pages and Astro write `sobre/index.html`; the Next.js export writes `sobre.html`.

What this does not measure: images, islands or client components, data fetching, incremental rebuilds in dev, or
sites of another size. One small site says little about a site with thousands of pages.

## Reference results

2026-12-23, Node v24.21.0, Linux x86_64 (Intel Core i7-6700, 8 threads), pnpm 10.34.9. Tupik Pages at `@tupik/pages` 0.12.0 with
`@tupik/core` 1.15.0 and `@tupik/schema` 1.15.0, from this repository (commit `7a0ed57`), `vite` 8.4.1 and `preact`
10.29.8; `astro` 7.5.1; `next` 16.5.1 (Turbopack, its default) with `react` 19.3.1, `gray-matter` 4.0.3 and `marked`
18.4.1; `typescript` 5.9.3 in all three.

| Fixture | Build 1, cold (ms) | Build 2, cached (ms) | Pages | HTML files | HTML (kB) | CSS (kB) | JS (kB) | Other (kB) | Total (kB) | Largest JS (kB) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Tupik Pages | 783 | 747 | 52 | 52 | 129.7 | 0.8 | 0.0 | 0.2 | 130.6 | 0.0 |
| Astro | 2849 | 2607 | 52 | 52 | 165.2 | 0.0 | 0.0 | 0.0 | 165.2 | 0.0 |
| Next.js | 6819 | 4984 | 52 | 54 | 604.2 | 0.8 | 572.3 | 672.7 | 1850.0 | 229.5 |

The table is one run of `run.mjs`, and `apps/docs/src/data/benchmark-results.ts` publishes the same run. The machine
was busy with other work (load average between 4.4 and 9.4 on 8 threads), and build times moved between runs; the sizes did
not. Over three consecutive runs, the one above being the last, the range was:

| Fixture | Build 1, cold (ms) | Build 2, cached (ms) |
| --- | ---: | ---: |
| Tupik Pages | 667 to 1326 | 681 to 875 |
| Astro | 2839 to 3620 | 2403 to 3140 |
| Next.js | 6819 to 7814 | 4523 to 5286 |

The repository was on an NVMe disk. "Cold" is about the framework's caches, not the file cache of the operating
system: from a mechanical disk on the same machine, build 1 of Astro took 18 to 22 seconds and the builds of Next.js
20 to 58 seconds, most of it reading `node_modules`. Run the benchmark from a fast disk.

Read the times as an order of magnitude for this site on this machine, and run the benchmark on yours before
quoting a number.

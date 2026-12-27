# site-dashboard

A [Tupik Pages](https://tupik.org/docs/pages/) site with the `dashboard` theme: an app dashboard: sidebar shell, stats, charts, tables, filters by date, a command palette, a board, an inbox and settings, built with Tupik UI.
Preact renders on the server, islands hydrate only where a page uses one, and the styles are [Tupik UI](https://tupik.org/ui/).

```sh
npm install
npm run dev     # Vite dev server
npm run build   # dist/client + dist/server/server.mjs
npm start       # serve the build on Node.js (PORT, default 3000)
npm test
```

## Layout

- `src/pages`: every file is a GET route. Each page declares `access` (a page without it does not compile); a data page
  also declares `props` and a `load`, and fields marked `secret` in `props` never reach the HTML.
- `src/islands`: interactive components wrapped in `island(...)`; their props are public JSON.
- `src/components`, `src/data`, `src/config.ts`: the layout, the content in typed arrays and the site settings.
- `src/theme.ts`: light, dark or the system theme, saved under `tupik-theme` (the key `@tupik/ui` uses).
- `src/app.ts` (the app), `src/server.ts` (Vite and Workers entry), `src/client.ts` (hydration), `src/node.ts` (Node entry).

`authenticate` in `src/site.ts` is a demo: a `session=demo` cookie is "Ana". Replace it with a real session lookup.

## Deploy

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/CodeHamper/tupikjs/tree/main/templates/site-dashboard)

### Docker

```sh
docker build -t site-dashboard .
docker run --rm -p 3000:3000 site-dashboard
```

### Railway

Create a project from this repository and set the Root Directory to `templates/site-dashboard`. Railway uses the Dockerfile; no extra file is needed.

### Render

Create a Web Service from this repository, set the Root Directory to `templates/site-dashboard` and the runtime to Docker. `render.yaml` carries the service definition.

### Fly

Run `fly launch` inside `templates/site-dashboard`, then `fly deploy`. The generated `fly.toml` uses port 3000.

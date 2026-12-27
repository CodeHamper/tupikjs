# site-docs

A [Tupik Pages](https://tupik.org/docs/pages/) site with the `docs` theme: a documentation site: sidebar, article, previous/next links and a feedback island.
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

Live preview: https://tupik-site-docs.codehamper.workers.dev

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/CodeHamper/tupikjs/tree/main/templates/site-docs)

### Docker

```sh
docker build -t site-docs .
docker run --rm -p 3000:3000 site-docs
```

### Railway

Create a project from this repository and set the Root Directory to `templates/site-docs`. Railway uses the Dockerfile; no extra file is needed.

### Render

Create a Web Service from this repository, set the Root Directory to `templates/site-docs` and the runtime to Docker. `render.yaml` carries the service definition.

### Fly

Run `fly launch` inside `templates/site-docs`, then `fly deploy`. The generated `fly.toml` uses port 3000.

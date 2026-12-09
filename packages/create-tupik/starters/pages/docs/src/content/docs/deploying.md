---
title: Deploying
description: Serve the build with Node, deploy it to Cloudflare Workers, and keep the headers in step with the static files.
section: Guides
order: 4
updated: 2026-12-09
internalNotes: "INTERNAL_NOTE_NOT_PUBLIC: test the Workers path again after the next Wrangler major release."
---

The build produces two things: the browser files in `dist/client`, and the server bundle in `dist/server/server.mjs`.
Any host that runs the server bundle, or serves the static files and a Worker, can run the site.

## Node

The Node entry serves the browser files first and falls back to the app for everything else.

```ts file=src/node.ts
import { serve } from '@tupik/node';
import { withStatic } from '@tupik/pages/node';
import app from '../dist/server/server.mjs';

serve(withStatic(app, { dir: 'dist/client' }), { port: 3000 });
```

Run it with `npm start` after `npm run build`. Put a reverse proxy with TLS in front for a public site.

## Cloudflare Workers

Build with the Workers target, then point Wrangler at the server bundle and the browser files.

```jsonc file=wrangler.jsonc
{
  "main": "dist/server/server.mjs",
  "assets": { "directory": "dist/client", "html_handling": "drop-trailing-slash" }
}
```

The default `trailingSlash: 'never'` matches `drop-trailing-slash`. Keep the two settings together, or `/docs/x` will
redirect to `/docs/x/` against the canonical address.

> [!NOTE]
> Workers Assets applies `_headers` to the static files only. Headers set by `createPages({ headers })` cover the pages
> the app renders, so use both.

## Headers

This starter sets `X-Content-Type-Options`, `Referrer-Policy` and `Permissions-Policy`. It does not set a
Content-Security-Policy, because the theme script is inline. If you add a strict policy, allow that script by hash or move
it into a file.

For the options of the page and collection functions, read [definePage](/docs/define-page).

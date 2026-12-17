---
"@tupik/pages": minor
---

The audit manifest `tupik-pages.json` is now a route report. Each route also says how it is served and what the build measured:

- `mode`: `static` for a page that declares `prerender`, `dynamic` for a page rendered per request.
- `cache`: the `cache` of the page (`maxAge`, `staleWhileRevalidate`), listed only when the page sends it (`access: 'public'`).
- `bytes`: for each of `html`, `css` and `js`, the largest page of the route the build rendered, the same numbers as the bytes table and `budgets`. A route the build did not render has no `bytes`.

The manifest stays `version: 1`: the fields are additive. New exported types: `RouteBytes` and `RouteCache` (`@tupik/pages/vite`).

---
"@tupik/pages": minor
---

Named actions, a declarative page cache and typed links.

- `definePage({ actions: { save, remove } })`: several forms on one page. A form POST to the page URL with
  `?action=<name>` runs that action, with the same checks and results as `action`. A rejected post renders the page
  with `form.action` set to the name, a handled one redirects to the page URL without the parameter, and a name the
  page does not declare answers 404 `UNKNOWN_ACTION`. Every action of a page shares one `access` rule. A page with
  only `action` behaves as before and never reads the parameter.
- `definePage({ cache: { maxAge, staleWhileRevalidate? } })`: sends `Cache-Control: public, max-age=...` on the
  rendered page. Only a page with `access: 'public'` sends it; any other access rule ignores the option. Without the
  option no header is added.
- `href(pattern, params)`: the address of a route with its parameters checked at compile time, and
  `tupikPages({ routeTypes: true })`, which writes `src/tupik-routes.d.ts` with the routes of the page files so `href`
  only takes a route that exists. Routing and `ctx.params` do not change.
- README: a recipe for running a Tupik app in front of a legacy server (Astro, Next) during a migration.

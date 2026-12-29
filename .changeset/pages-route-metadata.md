---
'@tupik/pages': minor
---

Route metadata for the document head in the client-side router.

- **`meta` on a route.** A route of `@tupik/pages/router` takes `meta: { description, robots, canonical }` (or a function
  of `RouteProps`). The Router applies `<meta name="description">`, `<meta name="robots">` and `<link rel="canonical">` on
  every navigation, including back and forward, creating or updating each element through DOM attributes. A field a route
  leaves out, a route without `meta` and the unmount restore the values from before the Router (or remove elements the
  Router created), so metadata never leaks between routes. An empty string is a value, and `canonical` is kept as written,
  relative or absolute.
- **Errors and types.** `RouteMeta` is exported from `@tupik/pages/router`. A `meta` function that throws follows the same
  render error path as `title` (`error`, `onError`, the boundary above the Router and `tk:navigation-end` with `error`),
  without applying metadata halfway. `document.title` stays on `title`.
- **Limits.** Only `description`, `robots` and `canonical`; no Open Graph or Twitter cards, `<html lang>`, JSON-LD or
  dates; no automatic canonical from the URL. `notFound` has no `RouteDefinition` and therefore no `meta`; layouts do not
  define it. The Router has no SSR head, and one Router per page manages the head.

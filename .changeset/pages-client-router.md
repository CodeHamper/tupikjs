---
'@tupik/pages': minor
---

New subpath `@tupik/pages/router`, a minimal client-side router. `<Router routes={[{ pattern, component, title }]}>` renders every
screen of an application as one Preact tree, so the context around it is shared, and follows `navigate`, `<Link>` and the back and
forward buttons without loading a page. `useRouter()` gives the decoded `params` and `query`, `searchParams`, `pathname`, `hash` and
`navigate(to, { replace, scroll, focus })`. A change of path moves the focus to the title of the screen (`focusTitle={false}` turns it
off), and the `title` of a route sets `document.title`.

Patterns are those of `href`, ranked as on the server. `matchPath`, `matchRoutes` and `parseRouteUrl` are pure and work in Node. The
Router itself runs in the browser only, as in an island with `hydrate: 'only'`: it does not render on the server, run loaders, load
routes on demand or nest layouts.

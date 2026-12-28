---
'@tupik/pages': minor
---

Persistent nested layouts in the client-side router. A route of `@tupik/pages/router` takes `layouts`, the components around its
screen from the outermost to the innermost: `{ pattern: '/app/docs', component: Docs, layouts: [AppShell, DocsLayout] }`. The layouts
two routes have in common, counted from the first, stay mounted when the app moves between them with `navigate`, `<Link>`, back or
forward, so their state, fields and effects survive; the ones that differ are swapped.

A layout receives the props of the current route plus `children` (`LayoutProps`, `LayoutComponent`) and can use `useRouter()` and
`<Link>`. `notFound` has no layouts: a wildcard route with `layouts` shows a not found screen inside the shell. Routes without
`layouts` work as before, and the `_layout.tsx` files, rendered on the server, are separate.

---
'@tupik/pages': minor
---

Lazy routes, navigation events and error boundaries in the client-side router, and source maps in the build.

- **Lazy routes.** A route of `@tupik/pages/router` takes `lazy: () => import('./Reports.js')` instead of `component`. The screen is
  loaded once, on the first visit, while `loading` (of the route or of the Router) is shown inside the layouts. Only the last
  navigation decides what is on screen.
- **Prefetch.** `Link` loads the screen of a lazy route when the pointer or the focus reaches it (`prefetch={false}` turns it off),
  and `useRouter().prefetch(to)` does it from code.
- **Errors.** `error`, of a route or of the Router, is shown inside the layouts when a screen throws or fails to load, with `reset` to try
  again. `onError` is the hook for a collector. `ErrorBoundary` does the same for any part of a tree. Without `error` and `onError`, an
  error of a screen goes up as before.
- **Events.** `tk:navigation-start` and `tk:navigation-end` on `window`, one end for every start, for a progress bar.
- **Source maps.** `tupikPages({ sourcemap: true | 'hidden' })` writes the maps of the client build; `'hidden'` leaves out the
  `sourceMappingURL` comment. A map contains the source code, so delete it before publishing `dist/client`. Without the option, builds do not change.
- **Bytes per route.** What islands load later with `import()` is printed as `js on demand` and written as `bytes.jsOnDemand` in
  `tupik-pages.json`. It is not in `js`, and `budgets` works as before.

`RouteDefinition` is now a union type, `component` or `lazy`: an `interface` that extended it has to become a `type` with `&`.

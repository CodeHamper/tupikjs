---
'@tupik/pages': minor
---

New subpath `@tupik/pages/testing`, to test a Preact component that reads `location` in jsdom. `mountRoute(Component, options)` sets
the address of a route (`route`, `params`, `query`, `hash`), renders the component and returns `container`, `url`, `rerender` and
`unmount`; `unmount` removes the container and restores the previous address, and so does a render that throws.
`setTestRoute(options)` sets only the address and returns `restore`. `routeUrl(options)` is pure and returns the address as text, with
parameters encoded as in `href`.

It is not a client router: no route is matched and no loader runs. The subpath can be imported in Node without a DOM, and `jsdom` is
installed by the app.

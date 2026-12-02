---
'@tupik/core': minor
'@tupik/middleware': minor
'@tupik/edge': patch
---

New `edgeCache` middleware: the Workers Cache API (`caches.default`) for public reads, decided by what each route
declares. Only `GET`s of `access: 'public'` routes without authentication and without `pii`, `health` or `secret`
response fields, from requests without `authorization` or `cookie`, are served from or stored in the cache; 200s are
stored with `s-maxage` through `waitUntil` and a hit answers with the app's own `cache-control`.
`@tupik/core` exports `getRouteMeta(ctx)`, the matched route's meta for middleware.
`@tupik/edge` documents D1 read replicas (Sessions API) and Smart Placement.

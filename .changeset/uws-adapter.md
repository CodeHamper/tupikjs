---
'@tupik/uws': minor
'@tupik/node': minor
---

New `@tupik/uws`: serve a Tupik app on uWebSockets.js (`serveUws`, `createUwsHandler`), with the same request
handling as `@tupik/node` and about 35% more requests per second in the measured JSON routes.
`@tupik/node` now exports `requestUrl`, the safe request URL builder both adapters use.

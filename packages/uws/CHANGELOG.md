# @tupik/uws

## 1.3.0

### Minor Changes

- 83882d9: New `@tupik/uws`: serve a Tupik app on uWebSockets.js (`serveUws`, `createUwsHandler`), with the same request
  handling as `@tupik/node` and about 35% more requests per second in the measured JSON routes.
  `@tupik/node` now exports `requestUrl`, the safe request URL builder both adapters use.

### Patch Changes

- Updated dependencies [83882d9]
- Updated dependencies [83882d9]
  - @tupik/core@1.3.0
  - @tupik/node@1.3.0

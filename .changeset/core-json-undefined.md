---
'@tupik/core': patch
---

`ctx.json(undefined)` (and any value `JSON.stringify` leaves undefined, such as a symbol or a function) now sends an empty body with `content-type: application/json; charset=utf-8`, through the same path as other JSON bodies: an explicit content type and the headers set on the context still apply, and drivers that accept light responses get one. Before, the response went out without a content type. 204, 205 and 304 still carry no body and no content type.

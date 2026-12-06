---
'@tupik/core': minor
'@tupik/lint': minor
---

`parseCookies` returns a record without a prototype: `cookies.constructor` and other inherited names are `undefined`, and `__proto__` is an ordinary cookie name.

New `@tupik/lint` rule `tupik/no-dynamic-key-write` (warn): flags `obj[key] = value` with a key taken from the request (body, query, params, headers, cookies, their copies and loops over them) and `Object.assign` or deep merge helpers with request data as a source, which allow prototype pollution through `__proto__`.

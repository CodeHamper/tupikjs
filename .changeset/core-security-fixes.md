---
'@tupik/core': patch
---

An `HttpError` whose status a JSON response cannot carry (outside 200 to 599, or 204, 205, 304) now answers a logged 500 through the `onError` hooks instead of rejecting `app.fetch`.

Path params keep `%2F`, `%5C` and `%00` encoded in single params as well as in the wildcard, so an encoded slash, backslash or NUL can no longer turn a param into a path traversal.

After validation, `ctx.headers` and `ctx.query` hold the validated values merged over the raw record, so middleware and hooks still read undeclared keys such as `authorization`.

A Standard Schema result with an empty `issues` array is a validation failure (400), never a success with the raw value.

A response status without a schema no longer leaks `secret` fields: the secret fields of every schema of the route are removed from it.

An `onError` hook that throws is now logged (it used to be swallowed). A registered hook still owns the error log, as `@tupik/pages` relies on to log only the error name and message.

A non-numeric `content-length` is treated as absent, so the JSON body is read with the streaming size cap.

Failure responses no longer inherit `set-cookie` or the headers that describe a body (`content-encoding`, `content-length`...) set on the context before the error.

`__Host-` and `__Secure-` cookie prefix rules are checked case-insensitively, like browsers do.

Documented: `bodyLimit` covers JSON bodies only, `ctx.redirect` accepts any external http(s) URL (open redirect risk with user input), and the default error log prints the concrete path.

---
'@tupik/core': patch
'@tupik/schema': patch
---

The documentation says where response shaping applies: objects a handler returns and `ctx.json`. `new Response`,
`Response.json`, `ctx.text`, `ctx.html`, `ctx.stream`, a returned string and the `details` of an `HttpError` are sent
as they are, `secret` fields included, and `pii` and `health` fields are never cut. The behaviour is the same as
before; the message of the `dev` error for a returned secret field is shorter.

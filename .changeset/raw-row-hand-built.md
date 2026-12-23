---
'@tupik/lint': minor
---

`tupik/no-raw-row-response` also warns about a database row in a hand-built response: `Response.json(row)`,
`new Response(JSON.stringify(row))`, `ctx.text(JSON.stringify(row))` and `ctx.html(JSON.stringify(row))`. These are
reported with a response schema too, because response shaping does not run on them. `(ctx) => ctx.json(<query>)`
without a block body is now reported like the block form.

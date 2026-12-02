---
'@tupik/core': patch
---

JSON bodies of native requests (Cloudflare Workers, Deno, Bun) are read once instead of through a tee, with the
runtime's own reader when the length is declared, and `ctx.req` stays readable from the same bytes (`text`,
`json`, `arrayBuffer`, `bytes`, `blob`, `body`, `clone`). Measured on local workerd: a validated JSON POST went
from about 93 to 62 µs per request.

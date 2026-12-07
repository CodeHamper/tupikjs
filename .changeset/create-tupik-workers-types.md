---
'create-tupik': patch
---

The workers template installs `@cloudflare/workers-types@^5.0.0`, the major that `wrangler@4` expects, so `npm install` resolves in a fresh project.

The pages starter wraps its narrow sections in `container container-narrow`: `container-narrow` only sets the width, so the blog list, the docs index and the landing closing section were touching the left edge.

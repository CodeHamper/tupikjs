---
'create-tupik': patch
---

Corrections to the `MIGRATION.md` of `--from hugo` and `--from jekyll`.

- The redirects of an address whose last segment has a dot, such as `/posts/v1.2/`, also list the form without the final `/`. That
  form answered 404.
- Hugo: a taxonomy term with a dot (`node.js`, at `/tags/node.js/`) follows the same rule and moves to `/tags/node-js/`.

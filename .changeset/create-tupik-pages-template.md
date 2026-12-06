---
'create-tupik': minor
---

`create-tupik --template pages --theme <landing|blog|docs>` scaffolds a Tupik Pages site (Preact SSR and islands) styled with Tupik UI: a landing page with pricing, a blog with posts or a docs site with a sidebar. Each theme has one data page whose loader returns a `secret` field the props schema cuts, and one island. `--theme` alone implies `--template pages`. `@tupik/pages`, `@tupik/ui` and `@tupik/ui-blocks` are still previews, so the generated project prints a notice until they are on npm.

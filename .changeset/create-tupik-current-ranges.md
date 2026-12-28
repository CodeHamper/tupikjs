---
'create-tupik': patch
---

Publish the current starter dependency ranges: the Pages starter already resolves `@tupik/pages` at `^0.18.0` and `@tupik/ui` (with its UI packages) at `^0.10.0`, but the published `create-tupik` package still shipped older ranges. A patch release brings the npm package in line with the source so new projects receive the current router and testing helpers.
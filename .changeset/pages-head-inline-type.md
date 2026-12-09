---
'@tupik/pages': patch
---

`PageHead.scripts` takes inline scripts in its type again, as before 0.2.2: a global head declared as `PageHead` with `{ inline }` compiles again. The rule is unchanged and still checked at startup: page and layout heads take only script files at a path on the site. `GlobalHead` stays as a name for the same shape, and `InlineScript` is exported.

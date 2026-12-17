---
'create-tupik': patch
---

`create-tupik --template pages`: the four themes have a new look. Each one ships its own stylesheets in
`src/design/*.css`, built only on the Tupik UI tokens (light and dark, any `data-brand`) and kept in the components
layer, so the utility classes still win. Landing: hero stage with a framed product preview, customer rail, numbered
bento, steps on a rail, featured plan and a FAQ panel. Blog: serif headlines, a masthead over a double rule, a framed
lead story and numbered post cards. Docs: hero on a grid, quick start on a rail, section cards with a page index, ruled
sidebar and table of contents, and wide tables that scroll inside their frame. Dashboard: tinted sidebar with a marked
current page, ruled page header, indicators in one panel and a framed sign-in. Routes, copy, data and forms are the same.

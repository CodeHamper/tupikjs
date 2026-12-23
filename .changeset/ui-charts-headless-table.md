---
'@tupik/ui': patch
'@tupik/ui-charts': patch
---

`@tupik/ui-charts`: a table without `<thead>` keeps its first row of data, which was read as a header and lost. A first row made
only of `<th>`, or only of text, is still the header. Without a header the series have no names, or are numbered when there is
more than one, and rows in `<tfoot>` are left out as in a table with `<thead>`.

`@tupik/ui`: the page skeleton in `AGENTS.md` uses only classes of this package.

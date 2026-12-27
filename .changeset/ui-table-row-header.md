---
'@tupik/ui': patch
---

A row header stays visible in a `data-responsive` table on a phone. Below 40rem the CSS hid every `th` without a button or a
checkbox, and that included a `<th scope="row">` in the `tbody`: the name of the row disappeared. Now only the headers in the
`thead` are hidden, and a row header is a line of the block of its row, with the spacing of the other cells, and it wraps.

The gzip budget of the `data` CSS group goes from 3700 to 3800 bytes (3709 measured, 3696 before). The group had 4 bytes left, and
the selectors that tell a row header from a column header take 13. No other budget changes.

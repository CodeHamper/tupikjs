---
'@tupik/ui': minor
---

A data table with a script of its own, `@tupik/ui/js/data` (`dist/data.min.js`, 1.5 kB gzip; readable source at
`@tupik/ui/js/data/readable`). It works with or without `ui.js`, which does not change.

- Put `data-tk-table` on a table. A `<button class="th-sort" data-sort="...">` in a `th` goes through ascending, descending and the
  original order, keeps `aria-sort` on the `th` and announces the change in a live region (`data-live-ascending`,
  `data-live-descending` and `data-live-none` change the text). Rows sort by `data-sort-value`, `data-value` or the text, as numbers
  when they are numbers in the language of the page.
- Checkboxes with `data-tk-select`, one per `tr[data-key]` and one in the header, keep `aria-selected` and the mixed state, and
  show a `.table-bulk-bar` with the count.
- A `.pagination` with `data-tk-for="<table id>"` moves `aria-current` and respects `aria-disabled` in the remote mode. Elsewhere its
  links are plain links. The current page stays in `data-page` on the `.pagination`, so previous and next work in a shortened list.
- Events on the table: `tupik:sort` (`{ column, direction }`), `tupik:selection` (`{ keys }`) and `tupik:page` (`{ page }`). With
  `data-tk-table="remote"` the script does not move the rows and page links do not navigate: your code answers the events.
- `th[data-sortable]` still belongs to `ui.js`. Each script ignores the headers of the other.
- New attributes for any `.table`, in CSS only: `data-density="compact"`, `data-align`, `data-sticky-header`, `data-sticky-col` and
  `data-responsive`, which turns each row into a block on a phone with the names from `data-label`.
- The highlight of a selected row now also shows on the even rows of `table-striped`.

The gzip budget of the `data` CSS group goes from 3500 to 3700 bytes (3696 measured). The group had 152 bytes left, and the rules
above need about 340 after sharing what they could with `.toolbar`, `table-compact`, `table-sticky` and the sort arrows. No other
budget changes. The new script has its own, 1540 bytes (1524 measured): it first had 1500, and keeping the page of a shortened list,
accepting a `lang` that `Intl` refuses, telling a row header from the header row and running once when loaded twice did not fit.

---
'@tupik/middleware': minor
---

`D1TtlStore` and `D1SessionStore`: cheaper writes on request, and a purge that stays inside the limits of D1.

- `D1TtlStore.schema(table, { compact: true })` returns a table without rowid and without the index on `expires_at`. An
  idempotent request writes 3 rows in it (claim, response, purge) instead of 6. Use it for values of a few kilobytes at
  most: larger ones are slower to read and write there. The default schema does not change, the store works the same on
  both tables, and the README has the steps to move.
- `purgeExpired(context?, { batch })` deletes at most `batch` rows per statement (default 1000) and repeats until no
  expired row is left. It was one statement without a limit, which D1 stops after 30 seconds on a large table.

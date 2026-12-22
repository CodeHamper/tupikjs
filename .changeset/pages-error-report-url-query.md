---
'@tupik/pages': patch
---

`reportErrors` no longer sends the query string or the fragment of any address in an error event. Before, the page
address was sent whole, so a `?token=` or `#access_token=` in the URL reached the collector. Now the page address
(`request.url`) and the URLs inside `message` and `extra.stacktrace` lose their query and their fragment. Line and
column numbers of stack frames are kept.

The new `includeQuery: true` option keeps the query string in those addresses; the fragment is still never sent. Paths
are not changed, so a path that carries data is still sent as written.

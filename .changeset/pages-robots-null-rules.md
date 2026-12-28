---
"@tupik/pages": patch
---

`robotsFile` and `createPages({ robots })` refuse `rules: null` with the `TypeError` of `rules` that is not a list. It was taken for a
missing value, so the file allowed every crawler. Leave `rules` out for that default. A `userAgent`, `allow` or `disallow` that is not a
string now throws a `TypeError` too, with the same message, and a BigInt is named in it.

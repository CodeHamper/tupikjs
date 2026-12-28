---
"@tupik/pages": patch
---

`robotsFile` and `createPages({ robots })` say what is wrong with `rules` of the wrong type. A list with `null` or a string in it throws a
`TypeError` that names the item (`rules[0]`), `rules` that is not a list throws one too, and a `userAgent`, `allow` or `disallow` that is
`null` or a number gets the error of an invalid value. They used to fail with an error of the JavaScript engine. Valid rules give the same file.

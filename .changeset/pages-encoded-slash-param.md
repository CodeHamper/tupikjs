---
'@tupik/pages': patch
---

Affixed route parameters (`[slug].md`) also refuse a percent-encoded slash or backslash (`%2F`, `%5C`), now that the core keeps those encoded inside parameters.

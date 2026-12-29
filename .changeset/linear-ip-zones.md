---
'@tupik/middleware': patch
---

Strip IPv6 zone identifiers at the first `%` with a linear scan instead of a backtracking regular expression, so long hostile header values cannot stall parsing.

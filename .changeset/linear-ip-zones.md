---
'@tupik/middleware': patch
---

Strip IPv6 zone identifiers at the first `%` with a linear scan instead of a backtracking regular expression, so long hostile header values cannot stall parsing. The zone is now everything from the first `%` to the end of the value, including a suffix with line breaks; the previous regular expression did not match across line terminators.

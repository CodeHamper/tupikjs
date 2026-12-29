---
'@tupik/pages': patch
---

Log the request path as a separate argument to `console.error` so a pathname containing printf specifiers (`%d`, `%c`, `%s`, `%o`) is no longer interpreted as a format string and cannot corrupt or drop the error message and stack.

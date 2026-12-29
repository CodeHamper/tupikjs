---
'@tupik/pages': patch
---

Harden the Markdown scanners so hostile input stays linear: fenced code, headings, list items, table delimiter rows, HTML tags and trailing-space line breaks are now scanned without polynomial regex backtracking, preserving output for every input (including tabs, CRLF, U+2028 and U+2029).

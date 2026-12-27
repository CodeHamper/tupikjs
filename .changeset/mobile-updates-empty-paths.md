---
'@tupik/mobile-updates': patch
---

- `tupik-updates publish` refuses an empty or blank `--assets`, `--export` or `--bundle`, with the code 2 and before any request. An empty
  `--assets`, such as an unset variable of a workflow, published every file of the working directory.

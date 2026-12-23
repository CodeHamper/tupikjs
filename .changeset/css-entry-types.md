---
'@tupik/ui': patch
'@tupik/ui-blocks': patch
'@tupik/ui-charts': patch
'@tupik/ui-motion': patch
---

`import '@tupik/ui/css'` compiles with TypeScript 6 and 7, which refuse a side-effect import of a file without types (TS2882).
Every CSS entry of these packages now has a type. The CSS files and their paths are the same.

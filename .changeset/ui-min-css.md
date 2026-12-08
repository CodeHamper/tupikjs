---
'@tupik/ui': patch
'@tupik/ui-motion': patch
'@tupik/ui-blocks': patch
'@tupik/ui-charts': patch
---

`@tupik/ui-blocks` and `@tupik/ui-charts` now publish minified CSS (`dist/blocks.min.css` and `dist/charts.min.css`, exported as `./min`), with a licence banner. The four UI packages share one CSS minifier that keeps quoted strings and licence comments intact.

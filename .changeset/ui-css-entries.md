---
'@tupik/ui': minor
---

New CSS entries per group: `@tupik/ui/css/base`, `actions`, `forms`, `navigation`, `overlays`, `data`, `chat`, `effects` and `utilities`, each also as `/min`. A page loads only the groups it uses; every entry declares the same cascade layers, and together the groups hold the same rules as `@tupik/ui/css`. Only `base` carries the tokens, so import it first. The current entries (`./css`, `./min`, `./tokens`, `./classes`, `./manifest`) are unchanged.

The behaviour script is minified: `@tupik/ui/js` now loads `dist/ui.min.js` (8.6 kB gzip, down from 13.9 kB), and the readable source is `@tupik/ui/js/readable`. Names and behaviour are unchanged; the licence comment is kept.

---
"@tupik/ui": patch
"@tupik/ui-react": patch
---

`ui.js` ignores a saved theme that it does not know. Any value under `tupik-theme` in `localStorage` used to go to `<html data-theme>`,
so `purple` left a page with `data-theme="auto"` light on a dark system. Now only `light`, `dark` and `auto` are applied; with
anything else the page keeps the theme of its HTML, and the next click on `data-theme-toggle` saves a valid value. The inline script in
the README of `@tupik/ui-react` does the same.

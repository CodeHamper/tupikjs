---
'@tupik/ui': patch
---

Fixes in the behaviours of `ui.js`:

- Selecting the text of a field and releasing the pointer outside a modal no longer closes it. Only a click that starts and ends on the backdrop does.
- Escape in an open dropdown closes the dropdown and not also the modal around it, and it no longer takes the focus away from another field.
- The arrow keys work in tabs added to the page after `ui.js` loads, and follow `aria-orientation="vertical"`.
- The combobox scrolls its list to the option the arrow keys reach, and that option has an outline that survives forced colors.
- `data-open` on a link opens the dialog without following the `href`, which stays as the way without JavaScript.

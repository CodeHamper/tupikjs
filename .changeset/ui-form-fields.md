---
"@tupik/ui": patch
---

New form fields and choices: one-time code (`.otp`), number stepper (`.stepper`), dual range (`.range-dual`, with `<output for>` values), password show/hide (`.password`), star rating (`.rating`, `.rating-display`), progress ring (`.progress-ring`), chips (`.chip`), tag input (`.tag-input`) and file upload (`.dropzone`, `.file-list`). Every field works without JS; `dist/ui.js` now also carries the field behaviors.

Fix: the selected option of `.segmented` gets rounded corners again (its label now carries the radius its `::before` inherits).

---
"@tupik/ui": patch
---

New form fields and choices: one-time code (`.otp`), number stepper (`.stepper`), dual range (`.range-dual`, with `<output for>` values), password show/hide (`.password`), star rating (`.rating`, `.rating-display`), progress ring (`.progress-ring`), chips (`.chip`), tag input (`.tag-input`) and file upload (`.dropzone`, `.file-list`). Every field works without JS; `dist/ui.js` now also carries the field behaviors.

Fix: the selected option of `.segmented` gets rounded corners again (its label now carries the radius its `::before` inherits).

Fixes from review: field buttons no longer submit forms, the stepper works with `step="any"` and keeps focus at its limits, fields added later are set up on first use (or with `tk:init`), and rejected drops emit `tk:files-rejected`. In `ui.js`: picking a combobox option fires `input` and `change`, Escape restores the selection and Tab closes the list; toasts are announced once, pause on hover or focus and accept long timeouts; disabled menu items do nothing; the theme toggle shows `aria-pressed`; sorting follows `<html lang>`, keeps empty numbers last and ignores nested tables.

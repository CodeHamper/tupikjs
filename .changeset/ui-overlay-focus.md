---
'@tupik/ui': minor
---

`ui.js` manages the focus of the modals and shows the errors of a form.

- A `dialog.modal` opened by `data-open` or by your own `showModal()` starts with the focus on `[data-autofocus]`, or on the first
  control that does not close it (in a group of radios, the checked one), or on the dialog itself. With `data-confirm` on the
  dialog or on the destructive button (or `data-danger` on the form), it starts on Cancel: the first `data-close` button that is
  not `btn-primary`, `btn-danger` or marked. A modal already open when the script loads keeps its focus.
- Closing it in any way (Escape, backdrop, `data-close`, `close()`) returns the focus to the element that opened it, unless the app
  already moved the focus.
- A modal without `aria-labelledby` or `aria-label` is named by its `.modal-title`, and `.modal-description` goes to
  `aria-describedby`. Attributes already there are kept.
- Escape closes one layer at a time: a menu open inside the modal first, then the modal. A dropdown left open behind the modal no
  longer takes the key.
- New `window.TupikUI.setErrors(form, errors)` and `clearErrors(form)`: they mark each field, link its message, fill an optional
  `[data-error-summary]` and move the focus, then put everything back. `errors` is an object, a `Map` or pairs, with
  one message or a list per field. They run only when your code calls them.

The script stays under the same size budget.

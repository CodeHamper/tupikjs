# @tupik/ui-react

## 0.2.3

### Patch Changes

- Updated dependencies [483afae]
  - @tupik/ui@0.14.0

## 0.2.2

### Patch Changes

- @tupik/ui@0.13.0

## 0.2.1

### Patch Changes

- df99c2d: Keep `DateField` and `MaskedInput` aligned with their controlled values when a form is reset, and let `MaskedInput` wait for an IME composition to end before formatting and reporting the value. `DateField` also returns focus to the calendar button when the calendar closes with focus inside it.

## 0.2.0

### Minor Changes

- a804f3b: Tabs, menu, combobox, date field and masked input, with the state in the component tree, for React and Preact.
  
  - `Tabs`, `Menu`, `Combobox` and `DateField` have the look and the keyboard of the ones of `@tupik/ui`, without its script writing on elements that
    React or Preact renders. `Tabs`, `Combobox` and `DateField` work with `value` and `onValueChange`, or with `defaultValue`.
  - `MaskedInput` writes the punctuation of `phone`, `cpf`, `cnpj` (with the letters of the new numbers), `cep` and `currency` as the person types, and
    keeps the caret in its place. `onValueChange(value, formatted)` gives both texts. `masks`, `patternMask` and `currencyMask` are exported.
  - The package is tested on Preact, with `react` pointing to `preact/compat`. The components that existed did not change.

### Patch Changes

- Updated dependencies [a804f3b]
  - @tupik/ui@0.12.0

## 0.1.3

### Patch Changes

- Updated dependencies [30bd597]
  - @tupik/ui@0.11.0

## 0.1.2

### Patch Changes

- Updated dependencies [519a5c8]
  - @tupik/ui@0.10.0

## 0.1.1

### Patch Changes

- 70b7721: `ui.js` ignores a saved theme that it does not know. Any value under `tupik-theme` in `localStorage` used to go to `<html data-theme>`,
  so `purple` left a page with `data-theme="auto"` light on a dark system. Now only `light`, `dark` and `auto` are applied; with
  anything else the page keeps the theme of its HTML, and the next click on `data-theme-toggle` saves a valid value. The inline script in
  the README of `@tupik/ui-react` does the same.
- Updated dependencies [70b7721]
  - @tupik/ui@0.9.2

## 0.1.0

### Minor Changes

- 4982af9: New package: the React layer of `@tupik/ui`, for React 18.2 or later and the Next.js App Router. It uses the CSS and the scripts of
  `@tupik/ui` as they are.
  
  - `TupikUiProvider`, `useTupikUI`, `useTupikUiStatus` and `useTupikUiScripts` load `@tupik/ui/js` once per page, after hydration and
    under `StrictMode`. The script of the data table is loaded only where there is a table, and scripts already on the page are not loaded again.
  - `Modal` and `ConfirmDialog` control a `<dialog class="modal">` with `open` and `onClose`. Their buttons close it even if the script did not load.
  - `toast(message, { tone, timeoutMs })`, and `useTupikEvent` for the custom events, with a typed `detail`.
  - `useFormErrors` shows validation errors in a form, and `formErrorsFrom` reads them from the body of a 400 or 422.
  - `DataTable` is a typed `table[data-tk-table]` with sort, selection and pages, for rows in the browser or on the server (`remote`).
    New rows keep the sort of the person and the focus of a field in a cell, also with `pageSize`; a field whose row goes to another page
    gets its `blur`. A column of dates, lists or objects has to say how to show them.
  - The module starts with `'use client'`, and the server renders the complete markup.

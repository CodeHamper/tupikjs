# @tupik/ui-react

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

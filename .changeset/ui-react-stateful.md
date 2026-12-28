---
'@tupik/ui-react': minor
---

Tabs, menu, combobox, date field and masked input, with the state in the component tree, for React and Preact.

- `Tabs`, `Menu`, `Combobox` and `DateField` have the look and the keyboard of the ones of `@tupik/ui`, without its script writing on elements that
  React or Preact renders. `Tabs`, `Combobox` and `DateField` work with `value` and `onValueChange`, or with `defaultValue`.
- `MaskedInput` writes the punctuation of `phone`, `cpf`, `cnpj` (with the letters of the new numbers), `cep` and `currency` as the person types, and
  keeps the caret in its place. `onValueChange(value, formatted)` gives both texts. `masks`, `patternMask` and `currencyMask` are exported.
- The package is tested on Preact, with `react` pointing to `preact/compat`. The components that existed did not change.

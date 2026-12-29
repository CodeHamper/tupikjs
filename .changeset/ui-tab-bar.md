---
'@tupik/ui': minor
---

Bottom tab bar, and markup that a component tree can control.

- `.tab-bar`, with `.tab-bar-item` and `.tab-bar-label`: the main destinations of an application at the bottom of a phone screen. It stays in
  the flow, leaves room for the safe area, and inside `.app-shell` gives way to the sidebar from 64rem up.
- `ui.js` leaves a `[role="tablist"]` with `data-controlled` alone. `.combobox` has the look of `[data-combobox]` without the behavior,
  and `.dropdown` opens with `data-state="open"` when it is not a `<details>`. `Tabs`, `Combobox` and `Menu` of `@tupik/ui-react` use them.
- `.tab:disabled` is dimmed. Under `pointer: coarse`, tabs, menu items and combobox options are at least 44px tall.

The gzip budget of the `navigation` CSS group goes from 3700 to 4000 bytes (3890 measured, 3608 before): the group had 92 bytes left, and the tab bar
and the second selector of the combobox rules take 282. No other budget changes.

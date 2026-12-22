---
'@tupik/ui-blocks': minor
---

App templates that work on phones, and three new blocks with the components of Tupik UI 0.6.

- **Templates** (`dashboard`, `inbox`, `account`, `settings`, in English and Portuguese): the "Open menu" button did nothing, and `settings` had none. It now opens a drawer from the start side with the same links as the sidebar. `dashboard` gets a command palette (Ctrl K) in place of a search box with a `/` shortcut that did not exist, and "New invoice" opens a form with a customer combobox and a date field. In `inbox`, the list and the conversation are resizable panes and Enter sends the message.
- **New blocks**: `testimonials-carousel`, `file-browser` (a tree beside the detail, with a divider) and `refreshing` (a list covered by `loading-overlay` while new data arrives). There are now 50 blocks.
- **Changed blocks**: `navbar-search` opens a command palette, `table-filters` has a bottom sheet with dates and city, `chat-thread` uses `composer`.
- **Accessibility**: tables that scroll sideways take the focus and have a name, the sidebar sections and the announcement bar have names, and the names in `logo-cloud` reach 4.5:1 (the class loses its `opacity`).

Pages that copied `navbar-search` or an app template keep working. To update one, copy the new markup, including the `<dialog>` elements at the end.

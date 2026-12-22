---
'create-tupik': minor
---

`create-tupik --template pages`: the themes use the application components of Tupik UI 0.6 and lose the parts that only looked real.

- **Dashboard**: a command palette (Ctrl K) with pages, actions and customers in place of a search box that did not filter; a due date filter in the address, as a form on wide screens and a bottom sheet on phones; a new invoice page with a typed action, a customer combobox and a date field; a Refresh that reads a typed `/api/invoices` route, with a loading state and an error state; and an inbox with resizable panes that sends on Enter. The phone menu opens from the start side. The sample invoices, customers and totals now agree with each other.
- **Landing**: the sign-in is a real form. Before, its button opened the account without a session and got a JSON 401. The account has a sign-out and, on phones, a menu. The customer quotes are a carousel.
- **Docs**: the search is a command palette with loading, error and retry states, ignores accents and keeps the active result in view. Code blocks have a copy button.
- **All themes**: a favicon, and tables and code that scroll sideways can be reached with the keyboard.

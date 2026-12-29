---
"@tupik/ui-react": patch
---

Keep `DateField` and `MaskedInput` aligned with their controlled values when a form is reset, and let `MaskedInput` wait for an IME composition to end before formatting and reporting the value. `DateField` also returns focus to the calendar button when the calendar closes with focus inside it.

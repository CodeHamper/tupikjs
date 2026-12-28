---
'@tupik/ui': minor
---

Add the danger text action combo (`btn btn-link btn-danger`), disabled states and 44px touch targets for chips, and the CSS-only `.period-nav` period navigation component with its live label.

Chips marked `aria-disabled="true"` (or native disabled toggle buttons) keep the remove button dimmed and inert; `ui.js` ignores clicks and Backspace on disabled chips. ARIA state is read through `getAttribute`/`setAttribute` rather than `Element.aria*` properties so it also works in browsers without ARIAMixin (Firefox < 119). The `js.min` gzip budget rises from 12600 to 13000 bytes to keep that compatibility and the disabled-chip guards without relaxing the minifier or dropping behavior.
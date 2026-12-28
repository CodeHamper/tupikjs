---
'@tupik/pages': patch
---

`consentScript` checks the type of every option. A value of the wrong type, such as `integrity: null` or `crossOrigin: true` from
plain JavaScript, throws a `TypeError` that names the option (`consentScript integrity must be a string`) instead of an internal
error. `undefined` still means absent. A non-boolean `async` or `defer`, which was ignored, throws too.

The banner in the README reloads the page when a consent script already ran in it, not by the choice stored before. The old
condition missed a choice changed in another tab and a storage that was cleared. The Content-Security-Policy note names the inline gate.

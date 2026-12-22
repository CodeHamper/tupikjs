---
'@tupik/lint': patch
---

A suppression comment whose id is not a rule id with the `tupik/` prefix no longer silences every rule. Such an id (`tupik-lint-disable no-dynamic-code`, `tupik/no-such-rule`) silences nothing and is reported as `tupik/invalid-suppression`, an error, in the text, JSON and SARIF outputs. A bare `tupik-lint-disable` with no ids still silences every rule on its line or in its file.

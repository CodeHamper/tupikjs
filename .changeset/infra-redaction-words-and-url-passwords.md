---
'@tupik/infra': patch
---

The logger redacts keys that have `pwd`, `pin`, `cvv` or `otp` as a whole word (`userPin`, `otp_code`, `cardCvv`); keys that only contain those letters (`shipping`, `pinned`, `spinner`, `opinion`) are kept. The password of a `scheme://user:password@host` URL is replaced by `[redacted]` in every string the logger writes, including messages, error messages and stacks. The `createRedactor` function used by `@tupik/middleware` gets the same rules when that package is rebuilt.

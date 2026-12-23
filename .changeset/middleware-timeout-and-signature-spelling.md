---
'@tupik/middleware': patch
---

Signatures are accepted only in the one spelling the signer produces. A JWT or CSRF token whose base64url signature
has unused bits set in its last character, and a webhook signature or other base64 value with the same kind of
non-canonical spelling, is refused, so one signature no longer has several accepted forms. A valid token is unchanged.
The `timeout()` middleware also cancels the body of a response that arrives after its deadline, instead of leaving
its stream open.

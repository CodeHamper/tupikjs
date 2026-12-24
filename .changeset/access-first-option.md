---
'@tupik/core': minor
---

`createApp({ accessFirst: true })` decides the 401 of a route that needs a principal before its body is read and its input validated. An anonymous request with an invalid body gets 401 instead of 400, and the body is not parsed. `check` and `owner` still run after validation. The default is unchanged.

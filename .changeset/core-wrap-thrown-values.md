---
'@tupik/core': patch
---

`onError` hooks always receive an `Error`: a thrown string, object or `null` arrives wrapped, with the value in `error.cause` and a message that names only its `typeof` (`thrown string`), so logging the message never prints the value.

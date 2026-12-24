---
'@tupik/client': patch
---

`timeout` and `signal` of the client, and `signal` of `connectSse`, always end the call. Before, a garbage collection
while the call was waiting for the response, or reading its body, could drop the link between the signal and the request:
the timeout or the abort was then lost and the call stayed pending for as long as the server kept the connection open.

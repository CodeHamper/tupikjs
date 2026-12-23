---
'@tupik/middleware': patch
---

`idempotency` and `webhookSignature`: an attempt only finishes the store entry it created. Before, an attempt that
outlived its entry (a handler longer than the TTL) could delete or replace the entry of the attempt that had taken the
key over: a third request then ran the handler again, or got the response of another request body. Each pending entry
now carries a random attempt id, and the entry is written or released only while it still has that id. A late success
is stored when nobody else took the key. Entries written by earlier versions are still read.

The check is atomic in `MemoryTtlStore` and `D1TtlStore`. `KVTtlStore` and custom stores without the new optional
methods work unchanged: there the middleware reads and compares before it writes. The README describes what a 409 means
after a crash and for how long it is answered.

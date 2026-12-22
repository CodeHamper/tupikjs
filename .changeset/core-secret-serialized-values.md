---
'@tupik/core': patch
---

Secret fields are removed from what is serialized, not only from the object the handler returned. A value with `toJSON` (an ORM entity, a class) or whose secret field is a getter over data stored under another name (`_doc.passwordHash`, `_hash`) could send the field, and in some cases the log said it had been removed. Now `toJSON` is resolved first and the data behind a getter is removed by name and by value, in `strip`, `validate` and `off`, for statuses with or without a schema, and inside lists and records. If a route of yours returned such an object with a `secret` field, consider the values exposed.

After the engine read a JSON body, a stream taken from `ctx.req.body` before `ctx.req.text()` now throws when read, like a native `Request`, instead of ending empty.

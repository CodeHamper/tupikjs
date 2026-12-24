---
'@tupik/redis': minor
---

`RedisSessionStore`: sessions in Redis, shared by every instance of the app.

- `revokeAll()` and `revokeUser()` use an index per user, never a scan, and every write is one script: an update, a
  renewal or a rotation cannot bring back a session that another request deleted.
- It needs a server with `noeviction`. In a Redis Cluster the prefix needs a hash tag; the default one,
  `tupik:{sess}:`, has it.

---
'@tupik/mobile': patch
---

Fixes in the session, the streams and the update hook.

- `signIn` that cannot store the tokens leaves the session before it as it was. A refresh that was running is no longer dropped:
  its rotated tokens are kept, so the next refresh does not send one the server already replaced. Until the new tokens are stored,
  the session before goes on.
- `createUpdateTransport` stops reading a manifest over 4 MiB, before its signature is checked.
- `MAX_MANIFEST_ASSETS` (2000) is exported: the most assets an update may have.
- The delay between two connection attempts is always a finite number. With `baseDelayMs: 0`, it was `NaN` after 1024 attempts in a
  row, and the next attempt had no wait.

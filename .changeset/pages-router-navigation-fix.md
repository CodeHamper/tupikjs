---
'@tupik/pages': patch
---

Fix the client-side router navigation lifecycle and focus. An error thrown by a route `title`, the `loading` fallback or a layout now ends its `tk:navigation-end` with `error` before the error leaves the Router, calls `onError` once, shows the error fallback (outside the failed layouts when a layout throws) and a ready screen replaces a failed loading fallback. Returning from a lazy route that was still loading, and a `reset` that makes the screen render again, move the focus to the route title again when `focusTitle` allows it; the loading fallback never takes focus.
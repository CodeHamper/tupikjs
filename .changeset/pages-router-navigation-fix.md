---
'@tupik/pages': patch
---

Fix the client-side router navigation lifecycle and focus. An error thrown by a route `title`, the `loading` fallback or a layout now ends its `tk:navigation-end` with `error` before the error leaves the Router, calls `onError` once, shows the error fallback (outside the route layouts when a layout throws) and a ready screen replaces a failed loading fallback. Focus is kept for a lazy navigation whose hash or query changes while loading, and a successful retry of a failed load now focuses the title at mount and on a query-only navigation too, as does a successful `reset` whenever `focusTitle` allows it; the loading fallback never takes focus.

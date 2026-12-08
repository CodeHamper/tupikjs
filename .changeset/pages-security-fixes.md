---
'@tupik/pages': patch
---

A rejected form post no longer renders the page for a caller the page `access` would refuse. When `action.access` is looser than the page `access` (for example a `'public'` action on an `'authenticated'` page), a validation failure or `actionError` now answers `{ code: 'INVALID_FORM', errors }` as JSON with its status, without running the loader.

The Markdown renderer is safe on hostile input: blockquotes nest at most 32 levels (deeper `>` stay as text) instead of overflowing the stack, and link, image and emphasis parsing no longer backtracks quadratically. A link label can no longer contain `[`, so `[a [b](/c)` links only `b`.

An island rendered inside another island now throws on the server with a clear error, since nested islands cannot hydrate.

`hydrateIslands` marks an element as pending before loading its module, so overlapping calls hydrate it once. A lazy island module that fails to load is logged with `console.warn` and leaves its island static instead of rejecting the call or raising an unhandled rejection.

Form fields named `constructor`, `toString` or `__proto__` are read as plain values and no longer meet `Object.prototype`.

`DocumentParts.title` and `lang` are documented as raw text to escape in a custom `document`.

Inline global scripts also escape `<!--`, so they cannot swallow the rest of the page.

Content collections refuse a duplicate slug whatever the order of the files, drafts included.

A failing page is logged as `name: message` (with the stack only in `dev`), never as the whole error object.

New tests check that hostile island props stay escaped in `data-props` and round-trip through `JSON.parse`.

---
'@tupik/pages': minor
---

Support literal affixes around a parameter in a file name (`[slug].md`, `[slug].pt-BR.md`, `og-[id].png`), dispatching between files that share a router pattern and filling the suffix during prerender. Layouts can now contribute `<head>` tags with `defineLayout(Component, { head })`, merged global → outer layouts → inner layouts → page.

Heads are stricter and merge predictably: `<html>` attribute names starting with `on` are refused everywhere (they would run as inline script), links are deduplicated by `rel` and `href` with the later one replacing in place, and prerendering refuses `.`/`..`/empty parameter values and validates paths before fetching.

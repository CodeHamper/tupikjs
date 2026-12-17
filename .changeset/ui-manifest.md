---
"@tupik/ui": minor
---

New export `@tupik/ui/manifest` (`dist/manifest.json`): one JSON file that describes the package for tools and agents.

- `tokens`: every custom property of the tokens layer, with its light value and the dark one where the theme changes it.
- `components`: one entry per component and layout primitive, sorted by `id`, with its public classes and their role (`base`, `variant`, `size`, `modifier`, `part`, `state`), the states its selectors style, its attributes, the custom properties and tokens its rules read, accessibility notes (or `applicable: false` with the reason), usage rules and links to the docs page and its Markdown twins. Texts come in English and Portuguese.
- `format` (`1`), `package`, `links`, `layers`, `breakpoints`, `brandPresets` and `themes`.

Classes, states, tokens and custom properties are read from the CSS; the written part lives in `specs/*.mjs` and the build checks it against the code, so a class without a spec or a spec that names a class or attribute the code does not have stops the build.

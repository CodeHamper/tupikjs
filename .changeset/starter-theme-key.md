---
'create-tupik': patch
---

The four Pages starters handle the color theme the same way. They save the choice under `tupik-theme`, the key `@tupik/ui` uses, accept
`light`, `dark` and `auto`, and follow the system when nothing is saved. The dashboard used its own `theme` key and always started light.
The code is in `src/theme.ts` of the new project, with its tests in `test/theme.test.ts`.

---
'@tupik/pages': patch
---

`virtual:tupik-pages/assets` and `virtual:tupik-pages/images` are typed as `PageAssets` and `ImageManifest`. The declarations
used relative imports, which TypeScript refuses there, and with `skipLibCheck` both modules became `any`. The optional fields
of `rssFeed` (`language`, `description`, `date`, `guid`) accept `undefined`, so the optional fields of a collection can be passed
as they are under `exactOptionalPropertyTypes`.

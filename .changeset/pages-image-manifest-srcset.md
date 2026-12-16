---
"@tupik/pages": minor
---

`Image` takes a ready `srcset`, and `fromManifest(images)` reads one image of the images manifest for it.

- `fromManifest(manifest)` from `@tupik/pages/image` returns a lookup: `image('/img/hero.png')` gives `src`, `width`,
  `height` and, when the build wrote narrower copies, the manifest's `srcset`, to spread into `Image`
  (`<Image {...image('/img/hero.png')} alt="…" sizes="100vw" />`). A key the manifest does not have throws, naming the
  key and a few keys it does have.
- `srcset` on `Image` writes a ready candidate list as it is, after each candidate URL passes the same check as `src`
  (an empty candidate throws). It cannot be combined with `widths`, which still builds the `srcset` from a `loader`.
- `sizes` is written whenever there is a `srcset`, from `srcset` or from `widths`. Without either, the output is the
  same as before.
- `ImageSize` and `ImageManifest` are also exported from `@tupik/pages/image`; `@tupik/pages/images` keeps exporting
  them.

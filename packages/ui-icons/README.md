# @tupik/ui-icons

277 stroke icons for [Tupik UI](https://tupik.org/ui/), on a 24 by 24 grid, with round caps and joins. The icons are plain SVG shapes: no font, no JavaScript, no runtime dependency.

Icons take their stroke and color from the `icon` class of `@tupik/ui`, so they follow the surrounding text and both themes.

## Install

```bash
pnpm add @tupik/ui-icons
```

## Use inline

Copy the shapes you need into the page. Nothing to load.

```html
<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
  <path d="M20 6 9 17l-5-5"/>
</svg>
```

Use `aria-hidden="true"` when the icon sits next to text. An icon-only button needs an `aria-label` on the button.

## Use the sprite

`dist/sprite.svg` holds one `<symbol>` per icon, named `i-<name>`. Serve the file once, then reference it with `<use>`:

```html
<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
  <use href="/ui/assets/icons.svg#i-check"/>
</svg>
```

On tupik.org the sprite lives at `/ui/assets/icons.svg`. In your own project, copy `node_modules/@tupik/ui-icons/dist/sprite.svg` to a public folder and point `href` to it.

## Sizes

| Class | Size |
| --- | --- |
| (none) | `1.25em`, follows the font size |
| `icon-sm` | 1rem |
| `icon-lg` | 1.5rem |
| `icon-fill` | fills the shape with the current color (stars, dots) |

## Files

| Path | Content |
| --- | --- |
| `dist/sprite.svg` | One `<symbol id="i-<name>">` per icon. |
| `dist/svg/<name>.svg` | One standalone SVG per icon, with its own stroke attributes, for images, email or any place without CSS. |
| `dist/icons.json` | `[{ name, category, tags, path }]`, for search and tooling. `path` is the inner SVG markup. |
| `src/icons/<category>.mjs` | The source of truth, one file per category, typed with JSDoc. Edit icons here. |
| `src/icons.mjs` | Collects the category files into the list the build reads (also the `./source` export). |

Icon names are English kebab-case words. Categories: `arrows`, `interface`, `security`, `files`, `communication`, `commerce`, `data`, `devices`, `media`, `people`, `status`, `places`, `tools`, `nature`, `development`. Each icon also has search tags, for example `wallet` is tagged `money`.

## Build and test

```bash
pnpm --filter @tupik/ui-icons build      # generates dist/ and checks every icon
pnpm --filter @tupik/ui-icons test       # unique names, valid shapes, sprite coverage
pnpm --filter @tupik/ui-icons typecheck
```

The build fails when an icon has a fixed color, a stroke or fill inside its markup, an element that is not a basic shape, an attribute that is not geometry, or a name that is not kebab-case. Allowed attributes: `d`, `cx`, `cy`, `r`, `rx`, `ry`, `x`, `y`, `x1`, `y1`, `x2`, `y2`, `width`, `height`, `points` and `pathLength`. Event handlers, `style`, `href`, `filter`, `mask`, `clip-path` and any `url()` are rejected, so the sprite, the single SVGs and `icons.json` are safe to inline.

## License

MIT

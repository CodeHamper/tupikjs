# @tupik/ui-blocks

Ready-made pages and sections for [Tupik UI](https://tupik.org/ui/), in plain HTML. There are five complete templates, in English and Portuguese, and 32 blocks (heroes, pricing, footers, auth forms, dashboard widgets and more) that you copy into your own page.

Everything here uses only classes from `@tupik/ui`, `@tupik/ui-motion`, `@tupik/ui-charts` and this package's own marketing patterns (`blocks.css`: hero, pricing, footer and friends, generated into `dist/blocks.css`). Load `blocks.css` after `ui.css`. Colors come from design tokens, so each page follows the light and dark themes with no changes.

## Contents

| Folder | What is inside |
| --- | --- |
| `templates/` | Five full pages in English: `landing.html`, `dashboard.html`, `login.html`, `settings.html`, `blog-post.html`. |
| `templates/pt-BR/` | The same five pages in Portuguese, with the same file names. |
| `blocks/<category>/` | One HTML file per block, a section with no `<html>` shell. |
| `blocks/index.json` | The list of blocks: `{ id, category, title: { en, pt }, description: { en, pt }, file, height }`. `height` is the suggested preview height in pixels. |

## Use a template

Templates load the stylesheet and script from `/ui/assets/`:

```html
<link rel="stylesheet" href="/ui/assets/ui.css">
<link rel="stylesheet" href="/ui/assets/blocks.css">
<script src="/ui/assets/ui.js" defer></script>
```

On tupik.org (and on any copy served from `/ui/templates/`) those paths work as they are. In your own project, change them to one of:

- the CDN: `https://tupik.org/ui/assets/ui.css`, `https://tupik.org/ui/assets/blocks.css` and `https://tupik.org/ui/assets/ui.js`;
- the installed package: `node_modules/@tupik/ui/dist/ui.css`, `node_modules/@tupik/ui-blocks/dist/blocks.css` and `node_modules/@tupik/ui/dist/ui.js`, relative to the HTML file.

Install the packages with:

```bash
pnpm add @tupik/ui @tupik/ui-blocks
```

Then open a template in any browser, replace the text and the images, and keep the classes.

## Use a block

Open the file in `blocks/`, copy the markup into the `<main>` of your page, and make sure the Tupik UI stylesheet and this package's `blocks.css` are loaded before it. Blocks have no JavaScript of their own; entrance motion comes from `@tupik/ui-motion` (`data-motion`).

```html
<section class="section">
  <div class="container">
    <div class="section-header section-header-center">
      <span class="eyebrow">Pricing</span>
      <h2 class="headline">Pay for the size of your business</h2>
    </div>
  </div>
</section>
```

Block text is in English. Replace it before you publish.

## Check and test

```bash
pnpm --filter @tupik/ui-blocks build     # validates templates and blocks
pnpm --filter @tupik/ui-blocks test      # runs the same validation, plus checks of the validator
pnpm --filter @tupik/ui-blocks typecheck
```

The validation fails when:

- a class does not exist in `@tupik/ui` (`dist/classes.txt`), `@tupik/ui-motion`, `@tupik/ui-charts` or this package's marketing patterns (`src/blocks.css`);
- a color is written as hex, `rgb()`, `hsl()` or `oklch()` in a `style` or a color attribute;
- visible text has an em dash or an en dash;
- `index.json` and the files disagree (missing file, file outside `blocks/index.json`, wrong category folder, missing title or description);
- a template has no version in the other language.

## License

MIT

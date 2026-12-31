# @tupik/ui-icons

## 0.14.1

### Patch Changes

- 7dd3f13: Rewrite the escaping and validation steps flagged by static analysis in the build scripts as single linear passes. `@tupik/ui` escapes utility class names for CSS selectors character by character and now also escapes a backslash; `@tupik/ui-icons` collects the markup left outside well-formed shape elements with one left-to-right scan instead of a global replace; `@tupik/ui-native` escapes props table cells in one pass and keeps a pipe escaped when backslashes precede it. The generated output (CSS, icon files, the ui-native README tables) is byte-identical.

## 0.14.0

No changes in this release.

## 0.13.0

### Minor Changes

- 899a1d8: Add 14 common utility and domain icons: `gem`, `apple`, `utensils`, `lightbulb`, `logout`, `heart-pulse`, `stethoscope`, `tooth`, `dumbbell`, `glasses`, `paw`, `pen-signature`, `file-signature` and `graduation-cap`. The package now ships 291 icons across the same 15 categories. Regenerate the `@tupik/ui-native` icon names and paths so the new glyphs are available there as well.

## 0.12.0

No changes in this release.

## 0.11.0

No changes in this release.

## 0.10.0

No changes in this release.

## 0.9.2

No changes in this release.

## 0.9.1

No changes in this release.

## 0.9.0

No changes in this release.

## 0.8.0

No changes in this release.

## 0.7.2

No changes in this release.

## 0.7.1

### Patch Changes

- ac324a1: READMEs checked against the code. `@tupik/ui`: the plain page example uses only classes of the package. `@tupik/ui-charts`:
  `legend`, `label`, `value` and `values` are described as they work, and the accessible name comes from the `<caption>` of
  the table. `@tupik/ui-blocks`: the extra files that the landing and dashboard templates load. No code changed.

## 0.7.0

No changes in this release.

## 0.6.1

No changes in this release.

## 0.6.0

No changes in this release.

## 0.5.0

No changes in this release.

## 0.4.0

No changes in this release.

## 0.3.0

No changes in this release.

## 0.2.0

No changes in this release.

## 0.1.8

No changes in this release.

## 0.1.7

No changes in this release.

## 0.1.6

No changes in this release.

## 0.1.5

### Patch Changes

- 8f296cb: The icon validator now accepts only geometry attributes (`d`, `cx`, `cy`, `r`, `rx`, `ry`, `x`, `y`, `x1`, `y1`, `x2`, `y2`, `width`, `height`, `points`, `pathLength`). Before, any attribute passed, so an icon source could carry an event handler such as `onload`, a `style` with `url()`, an external `filter` or `mask`, or a `javascript:` `href` into the sprite, the single SVG files and `icons.json` that pages inline. The shipped icons are unchanged.
  
  Attributes with digits in the name (`x1`, `y1`, `x2`, `y2`) were rejected by mistake, so `<line>` could not be used although it is an allowed shape. They are accepted now. The README lists the `development` category and the attribute rule.

## 0.1.4

No changes in this release.

## 0.1.3

No changes in this release.

## 0.1.2

### Patch Changes

- 80ef476: New icons across every category and a new `development` category (git, terminal window, webhook, container, deploy and more). The source moves to one file per category under `src/icons/`, and `src` is now in the published files, so the `./source` export resolves.

## 0.1.1

No changes in this release.

## 0.1.0

### Minor Changes

- 26eb247: Tupik UI, first release: `@tupik/ui` (tokens, components, layout and utilities in one CSS file, with an optional script), `@tupik/ui-motion` (entrances, stagger, scroll and micro animations), `@tupik/ui-charts` (SVG charts as a web component), `@tupik/ui-icons` (stroke icon sprite) and `@tupik/ui-blocks` (ready sections and page templates). Docs at https://tupik.org/ui/.

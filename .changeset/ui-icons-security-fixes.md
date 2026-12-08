---
'@tupik/ui-icons': patch
---

The icon validator now accepts only geometry attributes (`d`, `cx`, `cy`, `r`, `rx`, `ry`, `x`, `y`, `x1`, `y1`, `x2`, `y2`, `width`, `height`, `points`, `pathLength`). Before, any attribute passed, so an icon source could carry an event handler such as `onload`, a `style` with `url()`, an external `filter` or `mask`, or a `javascript:` `href` into the sprite, the single SVG files and `icons.json` that pages inline. The shipped icons are unchanged.

Attributes with digits in the name (`x1`, `y1`, `x2`, `y2`) were rejected by mistake, so `<line>` could not be used although it is an allowed shape. They are accepted now. The README lists the `development` category and the attribute rule.

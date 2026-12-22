---
'@tupik/ui': minor
---

New loading component, CSS only:

- **Loading state** (`.loading`): a ring and a visible text in one element, for a region with no known shape. `loading-inline` sits in a line of text; `loading-overlay`, inside a `.loading-region`, covers content that is being refreshed. `--loading-min` sets the height and `--size` the ring.
- **Loading bar** (`.loading-bar`): a thin bar on the top edge of the window for a page or a view on its way. It is idle while it has the `hidden` attribute and appears only after `--loading-delay` (150ms), so a fast load does not flash. `loading-bar-local` puts it on the top edge of a `.loading-region`.

Under `prefers-reduced-motion` the ring and the bar stay still and visible, and both use system colors in forced colors mode. The docs page says when to use `loading`, `skeleton`, `progress` or `spinner`.

Sizes: the `overlays` entry goes from 2.3 kB to 2.7 kB gzip and the full CSS from 35.9 kB to 36.2 kB. The `overlays` budget rises to the new measured size plus about 3%; the budgets of the full CSS and of the script do not change, and the script is the same.

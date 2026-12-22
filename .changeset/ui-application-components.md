---
'@tupik/ui': minor
---

Six new components for application screens. Each one is plain HTML that works without JavaScript, and `ui.js` adds the behaviour:

- **Date field** (`.date-field`, `data-date-field`): a native `<input type="date">` with a calendar in place of the browser picker. Full keyboard support, `min` and `max`, blocked weekdays and dates (`data-disabled-days`, `data-disabled-dates`), first day of the week (`data-week-start`) and names in the language of the closest `lang`. The input keeps the value, so forms do not change.
- **Command palette** (`.modal.command`, `data-command`): search over links and actions that ignores accents, with `data-keywords`, the `tk:command` event and `data-command="remote"` for server search. `data-hotkey="mod+k"` gives a keyboard shortcut to any button, link or field.
- **Bottom sheet** (`.modal.sheet`) and `drawer-start`, a drawer that comes from the start side.
- **Tree** (`.tree`, `data-tree`): nested lists that collapse, with the tree roles and keyboard added by the script, `tk:tree-select` and `tk:tree-toggle`.
- **Resizable panels** (`.resizable`, `data-resizable`): two panels with a divider to drag or move with the arrow keys, and `tk:resize`.
- **Carousel** (`.carousel`, `data-carousel`): native scrolling with snap, buttons and a count. No autoplay.

`data-combobox-filter` on a combobox opens and filters the list as people type.

Sizes: the script goes from 8.6 kB to 11.9 kB gzip and the full CSS from 34.2 kB to 35.9 kB. To offset part of the new code, `ui.min.js` now shortens its local names, which saves about 2 kB; the script declares nothing on the page, so no reachable name changes. The gzip budgets of `forms`, `navigation`, `overlays`, `data`, the full CSS and the script rise to the new measured sizes plus about 3%. The new CSS is in the group of each component: a page that loads only `base` and `actions` receives none of it.

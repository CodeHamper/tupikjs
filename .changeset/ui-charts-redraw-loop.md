---
'@tupik/ui-charts': patch
---

Fix an endless redraw loop in `<tk-chart>`: after a resize or attribute change, replacing the SVG (or updating the tooltip or live region) was read as a data change, so the chart redrew every frame and keyboard navigation snapped back to the last point. Mutations are now classified by where they happen. Changing a cell's `data-value` now redraws the chart.

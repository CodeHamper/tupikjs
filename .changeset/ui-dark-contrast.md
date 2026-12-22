---
'@tupik/ui': patch
---

Dark theme contrast: the primary button uses dark text on the brighter brand blue (white text on the old fill was 3.15:1, 2.41:1 on hover). Field, checkbox, button and switch borders are solid in the dark theme (1.55:1 before, now 3:1 or more). Status text, badge and alert text, the focus ring and the danger button text meet WCAG AA in both themes. Menu items get a visible `:focus-visible` outline that survives forced colors. The utilities `text-success` and `text-info` use the readable `-fg` tone. A test in the package checks every pair the components use in both themes.

---
'@tupik/ui': patch
'@tupik/ui-icons': patch
'@tupik/ui-native': patch
---

Rewrite the escaping and validation steps flagged by static analysis in the build scripts as single linear passes. `@tupik/ui` escapes utility class names for CSS selectors character by character and now also escapes a backslash; `@tupik/ui-icons` collects the markup left outside well-formed shape elements with one left-to-right scan instead of a global replace; `@tupik/ui-native` escapes props table cells in one pass and keeps a pipe escaped when backslashes precede it. The generated output (CSS, icon files, the ui-native README tables) is byte-identical.

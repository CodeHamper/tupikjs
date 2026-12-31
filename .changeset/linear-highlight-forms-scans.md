---
'@tupik/pages': patch
'@tupik/testing': patch
---

Replace two regular expressions flagged by static analysis with linear scans. `highlight` now finds the `(` that marks a function call by skipping whitespace with a character loop (the same characters `\s` matches) instead of a sticky regex. The visible page text that `expectFormErrors` reads now drops comments, `script`, `style` and `template` elements and tags with index scans instead of a lazy regex chain with a backreference, so markup with many unclosed openers is read in linear time. Security hardening; the output is unchanged for every input.

---
'@tupik/ui': patch
---

Accessibility and overlay fixes:

- The page behind an open `dialog.modal` (drawer, bottom sheet and command palette included) no longer scrolls, and it is in the same place when the dialog closes. The space of the scrollbar stays reserved (`scrollbar-gutter: stable`), so a page that scrolls does not move sideways. An app whose `<html>` never scrolls can write `html { scrollbar-gutter: auto; }`.
- **Date field**: Tab and Shift+Tab stay inside the open calendar and go around the month buttons and the day. Before, the focus went to the page behind and left the calendar open.
- The documented markup of a conversation puts `role="log"` on a wrapper: `<div role="log" aria-label="…"><ol class="chat">…</ol></div>`. On the `<ol>` itself the role replaces the list role and leaves the messages as items without a list. Nothing changes in the CSS: the old markup keeps its look.
- Contrast of text raised to at least 4.5:1 in both themes: the position line of a diff (`.diff-line[data-diff="hunk"]`, was 4.35:1 in the dark theme) and the text of a file already sent (`.file-item[data-state="done"] .file-item-meta`, was 4.40:1 in the light theme). A link in a `.banner` takes the text color of the banner; it had the color of links on the page, down to 2.3:1 on the inverted background.

No budget changes: the `overlays` entry goes from 2.7 kB to 2.8 kB gzip and the other entries stay the same size.

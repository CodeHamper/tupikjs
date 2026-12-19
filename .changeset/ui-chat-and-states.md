---
"@tupik/ui": minor
---

New components for screens where a person talks to an assistant, new small components and missing states on existing ones. Nothing was renamed or removed.

New components (CSS in `src/components/chat.css`, all described in the manifest and on the new "Chat and assistant" docs page):

- `.chat` and `.message`: the list of messages. `data-role="user|assistant|system"` sets the side and the bubble, `aria-busy="true"` draws a caret while the answer arrives and `data-state="error"` marks a failed message. `chat-bubbles` and `chat-compact` change the look.
- `.composer`: the box to write in, a `<form>` with a textarea that grows with the text (`--composer-max`), attachments and a toolbar. Focus, error and disabled states are drawn on the whole box. With `data-composer`, `ui.js` submits on Enter, keeps Shift+Enter as a line break, does not send an empty message, leaves Enter alone on touch screens and sends nothing while the form has `aria-busy="true"`.
- `.tool-call`: one step taken by the assistant, on `<details>` or `<div>`, with `data-state="running|done|error"`.
- `.typing`, `.citation` and `.sources`: the typing indicator, a numbered reference in the text and the list of sources it points to.
- `.diff` and `.diff-line`: changed lines, with `data-diff="add|del|hunk"`.
- `.status`: a live state with a dot (`data-status`, `status-pulse`).
- Copy button: `data-copy="<selector>"` or `data-copy-text` on any button. `ui.js` copies, sets `data-copied` for two seconds, announces the confirmation in a `role="status"` region and fires `tk:copy` (`{ text }`).

Improvements to existing components:

- Progress: `progress-sm`, `progress-lg` and `progress-indeterminate`.
- Steps: `steps-vertical`, and `aria-current="step"` now draws the current step on its own.
- Field: `data-valid="true"` on a control, `.field-success`, and `.field-count` with `data-count-for` (character count against `maxlength` or `data-max`, with `data-state="near|over"`).
- Tooltip: `data-tooltip-pos="left|right"`, and Escape hides the visible tip until the pointer or the focus leaves.
- Accordion: animated opening where the browser can interpolate a height to `auto`, and a focus ring with rounded corners on the summary.
- Menu button, combobox and `.menu-item`: `aria-disabled="true"` (and `disabled` on a `.menu-item`) is now dimmed.

Every new animation has a `prefers-reduced-motion` block, and every color comes from the existing tokens, so light, dark and the brand presets apply without extra work.

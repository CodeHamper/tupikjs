---
"@tupik/ui-blocks": patch
---

App blocks and templates. New blocks: verify code, forgot password, check your email and two-step verification (auth); account menu, active sessions and organization switcher (account); activity feed, message thread and notification center (activity); kanban board and table with filters (data); hold to confirm, undo after delete and file upload (interactions). The sign-up card now has a show/hide password. New templates in English and Portuguese: `account.html` (profile, security with sessions and password, notifications), `verify.html` (code screen next to the login) and `inbox.html` (messages and notifications). New app patterns in `dist/blocks.css` (`src/app.css`): `kanban`, `chat`, `notification-list`, `feed`, `hold-confirm` and `undo-timer`, all with tokens only and reduced-motion support. The validator now also rejects a repeated `id` and a `<label for>` with no field.

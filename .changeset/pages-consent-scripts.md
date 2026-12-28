---
'@tupik/pages': minor
---

Third-party scripts that wait for consent. Nothing changes for a site that does not use the new helpers.

- `consentScript({ src, category, ... })` returns an inert `<script type="text/plain">` tag with every attribute escaped.
- `consentGate()` returns a small inline script that loads the tags whose category the visitor granted, once and in document
  order: by the choice in `localStorage` (`tupik-consent`) and by the `tk:consent` event. With no choice, an invalid one or a
  blocked storage, nothing loads.
- `readConsent()` and `writeConsent(choice)` read and store the choice in the format of the gate, for the site's own banner. They are also in
  `@tupik/pages/client`.
- Revoking does not unload a script that already ran: reload the page for that. A strict Content-Security-Policy needs the
  hash of the gate, or a nonce.

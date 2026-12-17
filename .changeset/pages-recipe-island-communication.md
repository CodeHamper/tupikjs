---
"@tupik/pages": patch
---

Documentation: the README recipe "Islands that talk to each other" shows a store in a module both islands import and `CustomEvent` helpers on `document`, with the limits that come with them: hydration order, no store on the server, the global scope of the page and state lost on navigation.

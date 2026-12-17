---
"@tupik/testing": minor
---

Test the forms of a `@tupik/pages` page without building the request by hand:

- `createTestApp(app).submitForm(path, fields, { action?, multipart?, headers?, cookies?, query? })` posts a form as a browser does: urlencoded fields (multipart with a file or `multipart: true`), `accept: text/html`, the `origin` of the test app, and `?action=<name>` for a named action.
- `expectRedirect(response, { status?, location? })` asserts the redirect of a handled post (303 by default) and returns its `location`.
- `expectFormErrors(response, { status?, errors?, values? })` asserts a rejected post (422 by default): the page rendered again with the messages and the echoed values, or the `INVALID_FORM` JSON with the messages by field.

---
'@tupik/core': patch
'@tupik/client': patch
'@tupik/schema': patch
'@tupik/node': patch
'@tupik/uws': patch
'@tupik/openapi': patch
'@tupik/middleware': patch
'@tupik/testing': patch
'@tupik/lint': patch
'create-tupik': patch
---

READMEs checked against the code. The usage examples of `@tupik/core`, `@tupik/middleware`, `@tupik/node`, `@tupik/uws`
and `@tupik/testing` compile in strict mode. New in the text: every `createApp` option, the timeouts and retries of
`@tupik/client`, `create-tupik --example`, and how npm, pnpm and bun pass flags to `create-tupik`. The rule links that
`tupik-lint` writes in SARIF (`helpUri`) now reach the section of the rule. No code changed.

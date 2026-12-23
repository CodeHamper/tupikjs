---
'@tupik/client': patch
---

The type of `error.code` on a typed call has the codes the engine sends. `VALIDATION_ERROR`, which every app answers when a
schema refuses the input, was missing, so comparing with it did not compile. The union also has the codes that become
problems with `createApp({ errorFormat: 'problem' })` (`INVALID_BODY`, `PAYLOAD_TOO_LARGE`, `UNSUPPORTED_MEDIA_TYPE`...). New
exported type: `EngineProblemCode`. Nothing changes at runtime. A `switch` over `error.code` that ends in a `never` check has
to handle the new codes, which could already arrive.

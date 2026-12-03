---
'@tupik/core': patch
'@tupik/node': patch
'@tupik/uws': patch
---

JSON bodies on `@tupik/node` and `@tupik/uws` are read once instead of through a tee: `NodeRequest` implements the
engine's read-once hook and keeps the bytes for later `text()`, `json()`, `body` and `clone()`. Measured with
autocannon (64 connections) on a validated JSON POST: `@tupik/uws` went from about 15k to 24k requests per second,
`@tupik/node` from about 10k to 13k.

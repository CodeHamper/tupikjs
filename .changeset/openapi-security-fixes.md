---
'@tupik/openapi': patch
---

The `tupik` and `tupik-contract` commands now reject an option they do not take with a usage error (exit 2). A misspelled flag such as `--fail-on-braking` or `--stict`, or a flag of another command, used to be ignored, so a CI gate could pass without checking anything. The new `assertKnownOptions` helper in `@tupik/openapi/cli` lets other `tupik-<command>` binaries do the same.

The `id-without-owner` audit rule now also reads named wildcard segments (`/docs/*docId`), which it used to skip.

The data map Markdown folds every line break (including a lone carriage return) inside a cell and escapes the route cell, so config text can no longer break a table row.

A field classified as `secret` no longer carries its `default`, `examples` or `example` values into the generated OpenAPI document, so a sample secret is not published with the spec.

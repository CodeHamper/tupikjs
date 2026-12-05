---
'create-tupik': minor
---

`create-tupik --example <minimal|webhooks|realtime|mcp-server>` scaffolds a complete example app (Task 9). The flag is orthogonal to `--template`, implies the Node.js runtime (the only runtime of this round), and the generated project carries its tests (`@tupik/testing`), a manager-agnostic `check` script that includes the `tupik contract check` against the shipped `contract/baseline.json`, and published `@tupik/*` ranges (never `workspace:^`). The runtime templates (`node`/`bun`/`workers`) likewise gain `contract/baseline.json`, a `contract` script and a `check` script.

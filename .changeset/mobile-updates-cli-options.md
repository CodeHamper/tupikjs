---
'@tupik/mobile-updates': patch
---

`tupik-updates` refuses an option that belongs to another command, with the exit code 2 and without changing anything. Before,
`publish --percentage 10` published to every device: the option of `publish` is `--rollout`.

`rollout` takes `--release` and `--from`, and refuses when that one is not the current update. `setRollout` of `createPublisher` takes
the same two as options.

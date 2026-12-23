# RFC: a person confirms an MCP tool call

Status: proposal, not implemented. Written against `@tupik/mcp` with protocol version `2026-07-28`.

## Problem

A route tagged `mcp` runs as soon as the model calls it. The access rule says who may delete a record, not whether that
person wants this record deleted now. Clients may ask before a call, from `destructiveHint`, but the server cannot rely on it.

## Proposal

The protocol now has a way to ask: a `tools/call` answers `resultType: "input_required"` with an `elicitation/create`
request, and the client calls again with the answer. The option names the tools that need it:

```ts
createMcpServer(app, {
  confirm: { routes: ['DELETE /patients/:id'], secret: env.MCP_CONFIRM_SECRET, ttlMs: 120_000 },
});
```

1. First call: the route does not run. The result asks "Run DELETE /patients/p1?" and carries `requestState`.
2. Second call: with `action: "accept"` and a valid `requestState` the route runs. `decline` and `cancel` are a tool result
   with `isError: true`.

`requestState` comes back from the client, so it is hostile input. It is an HMAC-SHA-256 (WebCrypto) over the tool name, a
digest of the arguments, a digest of the forwarded credentials and the expiry. A state for another tool, other arguments
or another person is refused.

A client that did not declare the `elicitation` capability gets `-32021` (400): failing closed is the point of the option. For
the same reason, clients of the versions with `initialize` cannot call these tools.

## Open questions

1. **Replay.** The state can be used again until it expires. A single use needs a store, as `idempotency()` has.
2. **What the person reads.** The arguments may hold `pii` or `health` values. The message may only show path parameters and the
   names of the body fields.
3. **Support.** The option is of no use until the common clients answer `input_required`. This decides when to build it.

## Cost

About 120 lines in `packages/mcp`, no dependency, nothing in the core. Additive, so a minor.

## Not proposed

- **Tasks** (`io.modelcontextprotocol/tasks`): needs a store for the state of each task. A route that answers 202 with an id, and
  a second route that reads it, already works as two tools.
- **`subscriptions/listen`:** the tools are fixed when the server is created, so there is no change to announce.

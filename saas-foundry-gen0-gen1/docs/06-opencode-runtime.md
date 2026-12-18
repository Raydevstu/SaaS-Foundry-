# 06 — OpenCode Runtime Adapter

## 1. Integration choice

Use `@opencode/client` (network client) for Gen1 because OpenCode runs inside a workspace runtime, separate from the control-plane API. The official docs show `OpenCode.make({ baseUrl })`, `session.create({ location: { directory } })`, `session.prompt({ sessionID, text })`, and async event subscriptions.

Do not use the embedded `@opencode/sdk` host in the API process for customer code execution. The embedded SDK is useful for in-process custom hosts, but Gen1 needs an isolated workspace boundary.

## 2. Server lifecycle

- Workspace image contains a pinned OpenCode CLI version.
- Workspace supervisor starts `opencode serve` bound to loopback or a private authenticated sidecar endpoint.
- Never expose the OpenCode server directly to the public internet.
- The Control Plane reaches it through a private authenticated workspace gateway (mTLS/service identity or a short-lived signed tunnel capability).
- Workspace supervisor owns process start/stop, resource limits and health checks.
- Session path is constrained to the workspace checkout. Reject paths outside the workspace root.

Example local command for development only:

```bash
opencode serve --hostname 127.0.0.1 --port 4096
```

## 3. Adapter responsibilities

- Create/reuse a session for `(taskId, attempt)`.
- Submit the immutable task envelope rendered into a bounded prompt.
- Subscribe to runtime events and persist redacted events.
- Persist session ID and runtime version.
- Return final runtime status and summary.
- Support cancellation by aborting client calls and asking the workspace supervisor to terminate the process.
- Reconnect and reconcile after interruptions; do not assume the OpenCode event stream replays prior events.

## 4. Reconnection rule

OpenCode's network client documentation describes event subscriptions as live-only, without replay or automatic reconnection. Therefore:

1. Treat events as telemetry, not the durable workflow log.
2. Persist every observed event in SaaS Foundry.
3. On disconnect, create a fresh subscription.
4. Reconcile run state from the workspace supervisor, OpenCode session/message APIs available in the pinned SDK, the run record and Git status.
5. If state cannot be proven, mark the attempt `interrupted` and start an explicit new attempt after policy checks.

## 5. Adapter starter

See `apps/agent-runtime/src/opencode.adapter.ts`. It deliberately abstracts event payload parsing because event discriminants can evolve with the pinned OpenCode API version. Add contract tests against the exact OpenCode version deployed in the workspace image.

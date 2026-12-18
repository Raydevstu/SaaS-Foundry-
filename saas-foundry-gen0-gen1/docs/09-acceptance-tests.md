# 09 — Acceptance Tests and Definition of Done

## 1. Test pyramid

- Unit: schemas, state transitions, webhook signature and policy functions.
- Integration: database transactions/RLS, GitHub App service, Temporal workflow with test environment, OpenCode adapter against a pinned local runtime.
- E2E: user connects a repository, submits a task, watches execution, sees draft PR and evidence.

## 2. Required acceptance scenarios

### G0-01 — Create organisation and project

Given an authenticated user who belongs to organisation A, when they create a project, then the project is persisted with organisation A and cannot be retrieved by a user outside organisation A.

### G0-02 — Repository installation scope

Given GitHub App installation I has access to repository R, when the user links R to a project in organisation A, then the platform stores repository ID, installation ID and default branch. The app must reject a repository not accessible to that installation.

### G0-03 — Webhook authenticity and replay

Given a webhook with invalid signature, return 401 and do not enqueue it. Given a valid delivery, persist its delivery ID and enqueue once. Given the same delivery ID again, return 202 without repeating the event side effect.

### G1-01 — Isolated workspace

Given a valid task, provision a workspace with pinned base SHA and configured quotas. The agent cannot access host paths, other tenant workspaces, cloud metadata or production credentials.

### G1-02 — OpenCode run

Given a prepared workspace, create a session scoped to the workspace directory, submit the task prompt, persist runtime/session IDs and redacted events, and return a terminal runtime result.

### G1-03 — Bounded execution

Given an agent exceeds max duration or cancellation is requested, terminate the runtime, collect partial evidence and mark task interrupted/cancelled. No branch is published without the required checks.

### G1-04 — Protected path rejection

Given a diff modifies `.github/workflows/**` or `.env`, publisher rejects the publication unless a separately authorised policy explicitly allows the path. The task cannot grant itself that permission.

### G1-05 — Draft PR idempotency

Given a commit has already been published and a draft PR exists for the same head/base, retrying PR creation returns the existing PR rather than creating a duplicate.

### G1-06 — Workflow recovery

Given an Activity worker stops after workspace creation, Temporal retries/replays the Activity. Workspace provisioning returns the same workspace handle for the same idempotency key, or reconciles the prior workspace; it does not leak duplicate workspaces.

### G1-07 — Evidence traceability

Given a completed task, its evidence manifest references the exact commit SHA, check run IDs, artifact hashes, runtime/session and reviewer result.

## 3. Starter test files

- `tests/unit/webhook-signature.test.ts`
- `tests/unit/task-state.test.ts`
- `tests/integration/project-task.workflow.test.ts`
- `tests/e2e/project-to-pr.spec.ts`

The workflow test is designed for Temporal's TypeScript test environment. The browser test assumes the initial web pages and stable accessible selectors are implemented.

## 4. Commands

```bash
pnpm install
pnpm lint
pnpm typecheck
pnpm test:unit
pnpm test:integration
pnpm test:e2e
pnpm build
```

CI must run all required checks for the changed package. The E2E test may use a disposable GitHub test repository and a GitHub App test installation; do not run it against a production repository.

## 5. Gen1 DoD

Gen1 is complete only when:

- The main vertical slice passes in a disposable test repository.
- Workspace isolation tests pass.
- Webhook verification/replay tests pass.
- Temporal recovery/cancellation tests pass.
- OpenCode client integration contract tests pass against the pinned server version.
- Publisher rejects forbidden file changes.
- A draft PR is created and linked to the task.
- Evidence is stored and downloadable only by authorised organisation members.
- No production merge/deploy capability is enabled.

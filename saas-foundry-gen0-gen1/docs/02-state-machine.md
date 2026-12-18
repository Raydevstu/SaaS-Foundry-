# 02 — State Machines and Idempotency

## 1. Task states

```text
queued -> authorizing -> provisioning -> running -> checking
                                      |              |
                                      |              v
                                      |          publishing
                                      |              |
                                      v              v
                                  blocked          pr_opened
                                      |              |
                                      v              v
                                  failed         completed

Any active state -> cancel_requested -> cancelled
Any non-terminal state may enter blocked on explicit approval/policy dependency.
```

Allowed terminal states: `completed`, `failed`, `cancelled`.

Do not use a single mutable `progress_percent` as the source of truth. Compute progress from named workflow steps and their verified statuses.

## 2. Run states

`created -> starting -> running -> completed | failed | cancelled | interrupted`

A run stores runtime name, runtime version, model/provider, session identifier, workspace identifier, timestamps, token/cost metadata where available, exit reason and final artifact references.

## 3. Transition authority

- API can create tasks and request cancellation.
- Temporal workflow is the authority for task progression.
- Activities write transition projections using compare-and-set (`WHERE status = expected_status`).
- UI can request actions, never directly change task status.
- Agents can emit suggestions and tool events, never set their own terminal status or release gate result.

## 4. Idempotency keys

| Operation | Key |
|---|---|
| Create task | API `Idempotency-Key` scoped to organisation |
| Start workflow | `project-task:<taskId>` |
| Provision workspace | `<taskId>:<attempt>` |
| Create agent run | `<taskId>:<attempt>:<runtime>` |
| Store runtime event | `<runtime>:<runId>:<sourceEventId>` where available; otherwise hash + sequence |
| Publish commit | `<taskId>:<commitSha>` |
| Create draft PR | `<repoId>:<headRef>:<baseRef>` |
| Process GitHub webhook | `X-GitHub-Delivery` |

## 5. Concurrency controls

- Use a unique active execution constraint or advisory lock per task.
- A project may run multiple tasks only if their declared file scopes do not conflict or they run in independent worktrees.
- Gen1 should default to one active coding task per repository unless the user explicitly enables parallel execution.
- PR creation is idempotent: search for an existing PR with the same head and base before creating one.

# 01 — System Architecture

## 1. Component boundaries

| Component | Owns | Must not own |
|---|---|---|
| Web app | User interactions, project/task views, live progress | Agent process execution or GitHub private key |
| API | Auth, validation, authorisation, DB transactions, Temporal client calls | Long-running agent execution |
| Workflow worker | Deterministic orchestration and activity scheduling | Direct non-deterministic I/O inside workflow code |
| Activity worker | Repository inspection, workspace operations, agent calls, checks, publication | Unrestricted cross-tenant access |
| Workspace manager | Provision/destroy sandbox, mount repository, run OpenCode server | Project/business policy decisions |
| Agent runtime adapter | Translate platform task contracts to OpenCode session operations | Decide tenant access or release policy |
| GitHub integration | Installation token minting, webhook verification, repository/PR APIs | Running untrusted repository scripts |
| Evidence service | Store reports/log references/hash manifests | Treat agent claims as verified evidence |

## 2. Deployment topology

```text
Browser
  -> Web (Next.js)
  -> API (Fastify)
       -> PostgreSQL
       -> Temporal Frontend
       -> GitHub App service
       -> Artifact store

Temporal Server
  <- workflow worker (workflow definitions only)
  <- activity worker (side effects)
       -> workspace manager
            -> isolated workspace (gVisor/microVM)
                 -> OpenCode server on loopback/private network
                 -> repository checkout and task branch
       -> quality command runner
       -> GitHub integration

All components -> OpenTelemetry Collector -> logs/metrics/traces
```

## 3. Task execution sequence

1. API validates the task request and project membership.
2. API creates the task row and an outbox event in one DB transaction. The outbox dispatcher claims rows with `FOR UPDATE SKIP LOCKED`, starts the Temporal workflow using the deterministic ID, then marks the event published.
3. Outbox dispatcher starts `ProjectTaskWorkflow` with `workflowId = project-task:<taskId>` and task queue `saas-foundry-agent-execution`.
4. Workflow calls `loadAndAuthorizeTask` Activity (re-check access; never trust the request body alone).
5. Workflow calls `provisionWorkspace` Activity. It pins the repository URL, base ref, commit SHA and immutable workspace image digest.
6. Workflow calls `runCodingAgent` Activity. The adapter starts/uses OpenCode in that workspace and submits the validated prompt.
7. Workflow calls `runApprovedChecks` Activity. Only platform-approved check profiles execute.
8. Workflow calls `publishBranchAndCreateDraftPr` Activity. This activity validates changed paths, diff size, secret scan, branch name and required checks; then the trusted publisher commits/pushes and GitHub service opens a draft PR.
9. Workflow records completed status and evidence references.
10. API/UI reads DB projections and streams progress via SSE/WebSocket. The UI must be able to reload and reconstruct state after disconnection.

## 4. Workspace contract

```ts
interface WorkspaceHandle {
  workspaceId: string;
  projectId: string;
  taskId: string;
  directory: string;      // only visible to trusted worker-side adapter
  runtimeBaseUrl: string; // private service endpoint, not browser-facing
  expiresAt: string;
  imageDigest: string;
}
```

Workspace constraints:

- One task workspace per execution attempt.
- CPU, memory, disk and wall-clock quotas.
- Non-root UID; read-only base image; writable checkout only.
- No host Docker socket, host filesystem mounts or cloud metadata access.
- Network egress deny-by-default; allow only required model endpoints, Git read access through a broker, package mirrors and configured documentation endpoints.
- No production secrets.
- No direct GitHub token in agent env.
- Destroy after artifact collection and branch publication, including on cancellation/timeout.

## 5. Event model

Every transition generates an event with:

- `event_id` (UUID)
- `organization_id`
- `project_id`
- `task_id`
- `workflow_id`
- `run_id` (nullable)
- `event_type`
- `occurred_at`
- `payload` (validated, secret-redacted JSON)
- `source` (`api`, `temporal`, `opencode`, `github`, `quality_runner`)

Use append-only `agent_run_events` and `audit_logs`. Do not store raw secrets, full environment variables, bearer tokens or unredacted private key material in events.

## 6. Failure and recovery rules

- Temporal retries transient Activity failures using finite retry policies.
- Activities that create resources use idempotency keys (`taskId + attemptNumber`).
- Workspace provisioning must support `getOrCreate(taskId, attempt)` so a retry does not create unlimited sandboxes.
- Coding Activity reconnects to the recorded runtime/session when possible. If the runtime is irrecoverable, reconcile branch/workspace state and create a new attempt; do not silently claim previous changes were retained.
- Git push is performed by a trusted publisher and is idempotent for a fixed commit SHA.
- PR creation checks for an existing PR with the same head/base before creating another.
- The API compare-and-set the task to `cancel_requested` and requests Temporal server-side cancellation (`WorkflowHandle.cancel()`); do not use a signal-only cancel, because Temporal records that as `FAILED`. The long-running coding Activity heartbeats and checks the task cancellation flag; on cancellation it aborts the OpenCode request and asks the workspace supervisor to terminate the runtime. The Workflow then performs idempotent cleanup and records final evidence.
- Unknown tool events are stored as opaque, redacted events; they must not crash the workflow.

# SaaS Foundry — Generation 0 + Generation 1 Implementation Pack

**Status:** implementation specification and starter reference code  
**Target:** a working control plane that can connect a GitHub repository, create an isolated coding workspace, run an OpenCode session, run approved checks, push a task branch, open a draft pull request, and retain an auditable execution record.

This pack intentionally covers **Generation 0 (platform foundation)** and **Generation 1 (agent execution infrastructure)**. It does not claim to deliver the later Idea-to-Product factory, visual design studio, full QA intelligence, production deployment automation, or self-improving operations. Those are later generations.

## 1. First vertical slice

The first end-to-end acceptance path is:

1. A user signs in and creates an organisation.
2. The user creates a project and connects a repository through a GitHub App installation.
3. The user submits a bounded feature task.
4. The API authorises the task and starts a Temporal workflow using a stable workflow ID.
5. A workspace manager provisions an isolated workspace and checks out the repository.
6. The OpenCode runtime adapter creates a session and submits a scoped task prompt.
7. The workspace manager runs only platform-approved checks, creates a commit and pushes a branch. The coding agent itself receives no GitHub token.
8. The GitHub App creates a **draft pull request**.
9. Task, runtime, workflow and evidence events are retained. The UI can show progress and final links.

A failed check, unsafe file change, missing permission, or exhausted repair budget blocks PR creation and records a failure reason.

## 2. Technology baseline

Use the latest compatible patch versions, pinned by the lockfile. The baseline is:

- Node.js **26.x LTS** (the release schedule lists 26.x as Active LTS on 18 December 2026).
- TypeScript, pnpm workspaces and Turborepo.
- Next.js for the web UI.
- Fastify + TypeBox for the API.
- PostgreSQL + Drizzle ORM for persistence and migrations.
- Temporal TypeScript SDK for durable orchestration.
- `@opencode/client` for a network-connected OpenCode server in each isolated workspace.
- Octokit / GitHub App authentication for GitHub integration.
- Vitest for unit/integration tests and Playwright for browser acceptance tests.

Do not copy package versions from this document. Resolve compatible versions during bootstrap, commit `pnpm-lock.yaml`, and update dependencies through Renovate with CI verification. Add the runtime dependencies used by the starter files (`@opencode/client`, `@temporalio/client`, `@temporalio/common`, `@temporalio/workflow`, `@temporalio/worker`, `@temporalio/testing`, `@octokit/auth-app`, `@octokit/core`, `fastify`, `typebox`, `drizzle-orm`, `pg`) to the owning workspace packages.

## 3. Pack contents

| Path | Purpose |
|---|---|
| `docs/00-scope-and-decisions.md` | Generation boundaries and architecture decisions |
| `docs/01-architecture.md` | Component topology, execution sequence and failure model |
| `docs/02-state-machine.md` | Workflow/task state machines and idempotency rules |
| `docs/03-api.openapi.yaml` | Initial versioned HTTP API contract |
| `docs/04-database.md` | Data model, tenant isolation and migration notes |
| `docs/05-agent-contracts.md` | Agent input/output contract and execution rules |
| `docs/06-opencode-runtime.md` | OpenCode server lifecycle and adapter contract |
| `docs/07-github-app.md` | App registration, permissions, webhook and PR flow |
| `docs/08-security-and-permissions.md` | Trust boundaries and permission policy |
| `docs/09-acceptance-tests.md` | Executable acceptance test plan and commands |
| `docs/10-build-runbook.md` | Local setup and implementation order |
| `db/migrations/0001_initial.sql` | Initial PostgreSQL schema and RLS policies |
| `packages/contracts/src/index.ts` | Shared TypeBox request/response contracts |
| `apps/orchestrator/src/workflows/project-task.workflow.ts` | Temporal workflow definition |
| `apps/agent-runtime/src/opencode.adapter.ts` | OpenCode network client adapter starter |
| `apps/github/src/webhook-signature.ts` | Raw-body HMAC SHA-256 verification |
| `apps/github/src/github-app.service.ts` | Installation-scoped Octokit helper and draft PR creation |
| `agents/*.yaml` | Initial coding and reviewer agent definitions |
| `policies/tool-permissions.yaml` | Default tool and operation policy |
| `tests/**` | Starter unit, integration and browser acceptance tests |
| `infra/compose.yaml` | Local PostgreSQL + Temporal development services |
| `.env.example` | Environment variable contract |

## 4. Important implementation boundaries

- The **Control Plane** owns workflow/task status. Agents cannot directly write status fields or bypass gates.
- The **GitHub repository** is the source of truth for source code. PostgreSQL is the source of truth for SaaS Foundry project/task/run metadata.
- Temporal owns durable workflow progression. Database rows are queryable projections, not a substitute for Temporal history.
- An agent does not receive GitHub credentials. It edits a workspace. A trusted workspace publisher validates the diff, commits and pushes it using a short-lived installation token outside the agent process.
- The OpenCode HTTP server is private to the workspace network. Do not expose its port to the public internet.
- OpenCode event streaming is live-only in the network client documentation. Persist observed events yourself; after a disconnect, reconcile from the run record, session state and Git diff rather than assuming event replay.
- Repository scripts are untrusted input. Execute only allowlisted commands in a sandbox with resource and network restrictions.
- Generation 1 creates a draft PR. It does not merge or deploy to production.

## 5. Build order

Follow `docs/10-build-runbook.md`. Do not start with multi-agent autonomy or a visual editor. First make the single coding-agent vertical slice reliable.

## 6. Validation status

The code in this pack is a **starter reference**, not a complete deployed application. Integrators must wire dependency injection, authentication middleware, secret storage, workspace provisioning, and environment-specific adapters. Run the acceptance suite and reconcile SDK signatures with the exact package versions pinned in the repository before production use.

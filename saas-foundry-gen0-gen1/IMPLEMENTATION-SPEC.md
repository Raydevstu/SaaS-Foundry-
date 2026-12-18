# SaaS Foundry — Generation 0 + Generation 1 Implementation Specification

This is the engineering contract for the first two generations. The separate files in this pack contain the actual schemas, migration, API contract, Temporal workflow, OpenCode adapter, GitHub integration, permission policies and test starter code.

## Scope

**Generation 0:** authenticated multi-tenant control plane, project management, GitHub App installation and repository linking, API/database, audit/event foundation.  
**Generation 1:** isolated workspace provisioning, OpenCode execution, Temporal workflow, approved checks, trusted branch publication, draft PR creation, persisted progress and evidence.

The first release stops at a **draft PR**. Merging, production deployment, autonomous product research, live design editor, multi-agent parallel coding and self-improving operations are out of scope.

## System contracts

1. Control Plane owns task and workflow state.
2. Temporal owns durable orchestration; all side effects occur in Activities.
3. GitHub owns source code and pull request state.
4. PostgreSQL owns platform metadata, projections, idempotency records and audit history.
5. Agent runtime owns code generation only; it cannot push, merge or deploy.
6. Workspace publisher validates diffs and performs Git commit/push outside the agent process.
7. Every meaningful claim is backed by a tool-generated artifact or test result.
8. Default-deny permissions; no production credentials in workspace.
9. At-least-once delivery is expected; all external side effects must be idempotent or reconciled.
10. Gen1 creates draft PRs only and never auto-merges.

## Build order

1. Database migration and tenant context.
2. Authentication and organisation membership.
3. Project CRUD and GitHub installation flow.
4. Webhook signature verification and idempotent inbox.
5. Task API + transactional outbox.
6. Temporal Client, Worker and workflow.
7. Workspace manager and sandbox image.
8. OpenCode runtime adapter.
9. Approved command profiles and diff validator.
10. Trusted publisher and draft PR creation.
11. Event/evidence persistence and UI monitoring.
12. E2E and recovery tests.

## Deliverable map

| Deliverable | File |
|---|---|
| Scope/ADRs | `docs/00-scope-and-decisions.md` |
| Runtime topology | `docs/01-architecture.md` |
| Task/run state machine | `docs/02-state-machine.md` |
| HTTP contract | `docs/03-api.openapi.yaml` |
| DB and RLS notes | `docs/04-database.md` |
| Agent I/O contracts | `docs/05-agent-contracts.md` |
| OpenCode adapter | `docs/06-opencode-runtime.md`, `apps/agent-runtime/src/opencode.adapter.ts` |
| GitHub App | `docs/07-github-app.md`, `apps/github/src/*` |
| Security policy | `docs/08-security-and-permissions.md`, `policies/tool-permissions.yaml` |
| Acceptance criteria | `docs/09-acceptance-tests.md`, `tests/**` |
| Runbook | `docs/10-build-runbook.md` |
| Initial schema | `db/migrations/0001_initial.sql` |

## Current implementation maturity

The pack contains a detailed design and reference implementation fragments. It is not a finished runnable product: app authentication, repositories, workspace manager, Temporal worker wiring, artifact storage adapter, outbox dispatcher, GitHub callback UI, and frontend pages must be implemented against these contracts. Do not deploy until the placeholders are replaced and all acceptance tests are enabled and passing.

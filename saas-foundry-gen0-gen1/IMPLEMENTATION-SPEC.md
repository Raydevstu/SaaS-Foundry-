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
| Tenant isolation migration (F1, to implement) | `db/migrations/0002_tenant_isolation.sql` |
| Tenant isolation test suite (F1, to implement) | `tests/integration/tenant-isolation.test.ts` (T1–T12) |

## F1 — Tenant isolation hardening (normative specification)

**Status:** Normative specification (added on `f1/tenant-isolation`); implementation is pending.
**Goal:** PostgreSQL must be a real second enforcement boundary behind the API. Runtime roles must not be able to read or write another organisation's rows, must not bypass RLS, and must not create cross-tenant references. The T1–T12 suite below proves this against a real PostgreSQL 16 instance in CI.

### F1.1 Deliverables

1. `db/migrations/0002_tenant_isolation.sql` — roles/grants, FORCE RLS, per-role policies, composite foreign keys, supporting indexes, and revert/down strategy. Must be append-only with respect to `0001_initial.sql`.
2. `tests/integration/tenant-isolation.test.ts` — executable T1–T12 suite using real PostgreSQL connections per role, with no mocks of RLS or database constraints.
3. `package.json` — add the database migration runner and PostgreSQL client as direct dependencies (currently `pnpm db:migrate` references `node-pg-migrate` but it is not declared or installed), and add `test:tenant-isolation` (e.g. `vitest run tests/integration/tenant-isolation.test.ts`).
4. `.github/workflows/ci.yml` — PostgreSQL 16 service container, migration step, and T1–T12 gate; also fix push triggers so the default branch `main` and feature branches/PRs are covered (currently only the deleted `f0/bootstrap` branch is listed for `push`).
5. `.env.example` / `docs/04-database.md` / `docs/08-security-and-permissions.md` — document role-specific connection URLs (`MIGRATION_DATABASE_URL`, `API_DATABASE_URL`, `WORKER_DATABASE_URL`, `TEST_DATABASE_URL`) and the role/policy model below.

### F1.2 Database roles and grants

Migration `0002` ensures the following NOLOGIN group roles exist (idempotently) and creates/updates privileges; deployment and test harnesses authenticate through login roles that are members of the appropriate group role (`SET ROLE` is used by tests). Role passwords/LOGIN credentials are never stored in migration SQL.

| Role | Purpose | Required attributes | Ownership / DDL |
|---|---|---|---|
| `sf_migrator` | Schema owner and migration/DDL role; owns tables, functions and sequences | Trusted migration credential only; not available to API/worker/workspace | Owns schema objects; used for migrations and owns SECURITY DEFINER functions |
| `sf_api` | Fastify API runtime | `NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS`; no table ownership | None |
| `sf_worker` | Temporal worker / outbox dispatcher runtime | `NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS`; no table ownership | None |

Least-privilege rules:

- `REVOKE ALL` on all application tables, sequences, functions and schema `CREATE` from `PUBLIC`.
- `sf_api` gets only the DML required by API repositories. Tenant isolation relies on RLS, not on `GRANT` alone.
- `sf_worker` gets only worker DML. It may claim/update outbox rows and update workflow/task/run projections, but must not mutate memberships, organisation settings, or append-only audit rows.
- `audit_logs` is append-only for runtime roles: `SELECT`/`INSERT` scoped to the current organisation, no `UPDATE`/`DELETE`/`TRUNCATE`.
- `outbox_events`: `sf_api` may `SELECT`/`INSERT`; only `sf_worker` may `UPDATE` (claim/publish). No runtime role gets `DELETE` unless the domain contract requires it.
- No runtime role gets `TRUNCATE`, `REFERENCES`, `TRIGGER`, schema `CREATE`, or `BYPASSRLS`.
- `users` is a global identity table and `webhook_deliveries` is a global internal inbox; neither is granted directly to `sf_api`. `webhook_deliveries` remains internal-only until the dedicated F2 webhook service role exists.
- `agent_definitions`: global rows (`organization_id IS NULL`) are read-only reference data; organisation rows are tenant-scoped. Only required runtime roles get `SELECT`; writes are restricted to privileged services/migration role.
- Grant `EXECUTE` only as required: `app_current_organization_id()` and `app_current_user_id()` to runtime roles (needed by policies), `app_is_org_member(uuid)` to `sf_api`, and `create_organization_for_current_user(text, text)` to `sf_api`. `PUBLIC` gets no function execute privileges.

### F1.3 Row-Level Security and per-role policies

`0002` must enable AND force RLS (`ENABLE ROW LEVEL SECURITY` + `FORCE ROW LEVEL SECURITY`) on every tenant-owned table, including tables that were missed in `0001`:

`organizations` (root, keyed by `id`), `organization_members`, `github_installations`, `projects`, `project_repositories`, `tasks`, `task_dependencies`, `workflows`, `agent_runs`, `agent_run_events`, `artifacts`, `approvals`, `outbox_events`, `audit_logs`, `agent_definitions`.

Required policy semantics:

- Drop or replace the broad `0001` policies (`organizations_member_read`, `memberships_current_org_read`, and the `*_tenant_isolation` policies) with explicit per-role policies.
- **API policies (`TO sf_api`)** for tenant tables: `USING` and `WITH CHECK` must require both `organization_id = app_current_organization_id()` and `app_is_org_member(organization_id)` (or the equivalent root-id check for `organizations`). A forged `app.organization_id` GUC without a matching verified `app.user_id` membership must expose zero rows.
- **Worker policies (`TO sf_worker`)** for tenant tables: `USING` and `WITH CHECK` require `organization_id = app_current_organization_id()`. The worker is a trusted system role and sets the organisation context per claimed job; it still cannot read or write across organisations.
- `organizations` and `organization_members`: API can read only the current organisation/members; direct membership writes by `sf_api` are denied (membership mutation uses a privileged/SECURITY DEFINER path). Worker gets only the organisation/membership access it actually needs.
- `outbox_events`: API inserts rows only for its own organisation; worker can read/claim/update only current-organisation rows (`FOR UPDATE SKIP LOCKED` must not cross tenants).
- `audit_logs`: `organization_id` must match the current organisation; `NULL` platform rows are not readable by runtime roles. Runtime roles have no `UPDATE`/`DELETE`.
- `agent_definitions`: API/worker can read global rows (`organization_id IS NULL`) plus their own organisation's rows; cannot write another organisation's rows.
- Missing/empty `app.organization_id` or `app.user_id` must fail closed (no rows; writes rejected) and transaction-local settings must not leak across pooled transactions.
- MIGRATION owner role (`sf_migrator`) is subject to FORCE RLS as well; narrowly scoped owner-role policies (or a documented, tightly controlled SECURITY DEFINER owner path) must let the bootstrap/helper functions work without granting `BYPASSRLS` to any runtime role.

### F1.4 Composite foreign keys and relationship integrity

`0001` already has composite FKs for `project_repositories` and `task_dependencies`. `0002` must close the remaining cross-tenant reference gaps and add supporting indexes on referencing columns:

- `tasks`: add `UNIQUE (id, project_id, organization_id)` so children can prove task/project/org alignment.
- `workflows`: composite FKs to `projects(id, organization_id)` and `tasks(id, project_id, organization_id)` (replace/augment single-column FKs).
- `agent_runs`: add `UNIQUE (id, organization_id)` and `UNIQUE (id, task_id, organization_id)`; composite FKs to `projects(id, organization_id)` and `tasks(id, project_id, organization_id)`.
- `agent_run_events`: composite FKs to `projects(id, organization_id)`, `tasks(id, project_id, organization_id)`, and `agent_runs(id, task_id, organization_id)`.
- `artifacts`: composite FKs to `projects(id, organization_id)`, `tasks(id, organization_id)` (nullable task), and `agent_runs(id, organization_id)` (nullable run).
- `approvals`: composite FKs to `projects(id, organization_id)` and `tasks(id, organization_id)` (nullable task).
- `outbox_events.aggregate_id` is polymorphic and cannot be a FK; tenant scoping is enforced by RLS plus repository validation.
- Migration must pre-check for existing cross-tenant/orphan rows before adding constraints and fail with a clear error if data cleanup is required. Preserve existing `ON DELETE` behavior.

### F1.5 Migration and rollback requirements

- `0002` is append-only; do not edit `0001_initial.sql`.
- It must apply cleanly to a fresh PostgreSQL 16 database after `0001`, and run inside the project's migration runner with a real migration login. Resolve the current runner gap (migration runner is not installed and `0001` is plain SQL not in the runner's migration format) as part of F1.
- Provide a down/revert path for local/test (restore `0001`-equivalent policies/grants and drop added FKs/constraints), or explicitly document a forward-only restore procedure if the runner requires it; T12 must verify the chosen path.
- Policy and FK changes must be safe on a database that already contains seeded tenant data from `0001`.

### F1.6 T1–T12 tenant-isolation test suite

The suite runs against a real PostgreSQL 16 instance (`infra/compose.yaml` PostgreSQL or CI service container) using separate connections/roles for migration, `sf_api`, and `sf_worker`. CI must not silently skip these tests.

| ID | Scenario | Core assertions |
|---|---|---|
| T1 | Tenant context required and transaction-local | With no/empty `app.organization_id`/`app.user_id`, API/worker reads see zero rows and writes fail closed. Settings set with `set_config(..., true)` reset after `COMMIT`/`ROLLBACK` and do not leak across pooled transactions. |
| T2 | Cross-tenant read denial | Seed org A and org B data across all tenant-owned tables. With org A context, `SELECT` and by-id lookups return zero org B rows; same in reverse. |
| T3 | Cross-tenant write denial | Org A API cannot `INSERT` rows with org B id, cannot `UPDATE` org A rows to org B, cannot `DELETE` org B rows. Rejected by RLS `WITH CHECK`/policy (not only app-layer filtering). |
| T4 | Membership enforcement in API policies | A member of org A with forged `app.organization_id = org B` and no org B membership still sees zero rows for tenant tables/organisations/memberships. A real org A member sees only org A. |
| T5 | FORCE RLS and role hygiene | For every listed tenant table, `pg_class.relrowsecurity` and `pg_class.relforcerowsecurity` are true. `sf_api`/`sf_worker` are not table owners and have no `SUPERUSER`, `BYPASSRLS`, `CREATEDB`, `CREATEROLE`, or schema `CREATE`. |
| T6 | Least-privilege grant matrix | `PUBLIC` has no table/sequence/function privileges. `sf_api` cannot access `webhook_deliveries` or mutate `audit_logs`; `sf_api` can execute only allowed helpers. Sequences needed for inserts work; unneeded sequences/functions are denied. |
| T7 | Per-role policy and command separation | `sf_worker` can claim/update outbox and update workflow/run projections only within its org, but cannot create/read organisations/memberships or mutate audit rows. `sf_api` can insert task + outbox but cannot update outbox claims. A role with no policy sees zero rows. |
| T8 | Composite FK integrity — projects/repos/tasks/dependencies | Cross-org `project_repositories`, `tasks`, and `task_dependencies` inserts referencing another org's project/repo/task fail at the database constraint even when executed by the migration/owner role. Project/task mismatch inside one org is also rejected where covered by the composite key. |
| T9 | Composite FK integrity — workflows/runs/events/artifacts/approvals | Cross-org and task/project-mismatched inserts into `workflows`, `agent_runs`, `agent_run_events`, `artifacts`, and `approvals` fail at the added composite FKs, independent of RLS. |
| T10 | Outbox worker isolation and task cancellation CAS | Worker with org A context claims only org A outbox rows; org B rows remain untouched. Org A API cannot see or CAS org B task. An org A active task CAS to `cancel_requested` succeeds only from an active status; repeat CAS returns no row. |
| T11 | Bootstrap and SECURITY DEFINER hardening | `create_organization_for_current_user` fails without `app.user_id`; atomically creates org + owner membership; `PUBLIC` cannot execute it; direct `sf_api` inserts into `organizations`/`organization_members` are denied. `app_is_org_member` returns true only for the verified user in the target org and has a fixed `search_path`. |
| T12 | Migration apply/down/up verification | On a fresh PostgreSQL 16 database: apply `0001`, apply `0002`; assert all roles, grants, RLS flags, policies and composite FKs; seed org A/B data; execute T1–T11; run the documented 0002 revert path back to a valid 0001-equivalent state and re-apply 0002 successfully. Run in CI. |

### F1.7 F1 definition of done

- `0002_tenant_isolation.sql` applies cleanly on PostgreSQL 16 after `0001` with seeded data and passes T12.
- T1–T12 pass in CI against a real PostgreSQL 16 service container (no skipped DB tests).
- `sf_api` and `sf_worker` cannot bypass RLS, own tables, or access another organisation's rows; `PUBLIC` has no application privileges.
- Composite FKs and FORCE RLS metadata are verified by assertions, not only by manual inspection.
- Existing gates continue to pass: `pnpm lint`, `pnpm typecheck`, `pnpm test:unit`, `pnpm build`, `pnpm test:integration`.
- F1 also wires the concrete tenant-scoped `TaskService.requestTaskCancellation` SQL CAS (active state → `cancel_requested`, scoped by organisation) with a DB-backed test, closing the F0 carry-over; until then the route's CAS guarantee is interface-only.

### F1.8 Observed gaps outside/adjacent to F1 (gap audit on `main` @ `0d26187`)

These are known missing items found while writing this spec and must be tracked; F1 CI/database items above fix the first three as part of F1:

1. **Migration runner not runnable:** `package.json` has `db:migrate`/`db:migrate:down` using `node-pg-migrate`, but neither `node-pg-migrate` nor `pg` is declared/installed; `0001_initial.sql` is plain SQL and is not in the runner's migration format. No migration has been executed in CI.
2. **CI coverage gaps:** `ci.yml` only triggers `push` on `f0/bootstrap` (deleted) and runs `build && typecheck && lint && test:unit`; it does not run Temporal integration tests, E2E, or any PostgreSQL/RLS tests, and has no PostgreSQL service container.
3. **F1 database test harness absent:** no `tests/integration/tenant-isolation.test.ts`, no `test:tenant-isolation` script, and no role-specific DB URL configuration in `.env.example`.
4. **F0 carry-over persistence:** `TaskService` is an interface only; no concrete API server bootstrap, auth middleware, repository layer, transactional outbox dispatcher, or `requestTaskCancellation` CAS SQL exists. Temporal activities still throw `NOT_IMPLEMENTED` for service bindings.
5. **Missing planned packages/apps:** `apps/web`, `apps/workspace-manager`, `packages/database`, `packages/policy`, `packages/telemetry`, `packages/config` are not present yet; only `apps/api`, `apps/orchestrator`, `apps/github`, `apps/agent-runtime`, `packages/contracts` exist as starters.
6. **E2E/acceptance harness not runnable:** Playwright test exists as a starter and is not wired to CI or running pages; `test:e2e` is not in any gate.
7. **Local/runtime drift:** local Node observed `v24.20.0` vs declared `>=26 <27` (CI uses Node 26); `infra/compose.yaml` uses floating `temporalio/temporal:latest` rather than a pinned image tag. GitHub Actions emits Node 20 deprecation warnings for `actions/checkout@v4`, `actions/setup-node@v4`, and `pnpm/action-setup@v4`.

## Current implementation maturity

The pack contains a detailed design and reference implementation fragments. It is not a finished runnable product: app authentication, repositories, workspace manager, Temporal worker wiring, artifact storage adapter, outbox dispatcher, GitHub callback UI, and frontend pages must be implemented against these contracts. Do not deploy until the placeholders are replaced and all acceptance tests are enabled and passing. F0 bootstrap is complete and verified; F1 tenant isolation is specified above and is the next implementation milestone.

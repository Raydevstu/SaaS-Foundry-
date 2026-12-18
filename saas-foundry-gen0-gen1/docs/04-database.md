# 04 — Database and Migration Specification

## 1. Migration policy

- Migrations are append-only and committed to Git.
- Never edit a migration that has reached a shared environment.
- Use a separate database role for migrations; API runtime role must not own tables or bypass RLS.
- No agent receives `DATABASE_URL` for a customer or platform database.
- Use transaction-local tenant context set by authenticated API middleware.
- Every organisation-owned query must run inside a transaction that sets `app.organization_id` after membership verification.
- Internal worker operations use a separate role and explicit organisation scoping. Avoid `BYPASSRLS` except for tightly controlled migration/maintenance operations.

## 2. Initial entities

The initial migration creates organisations, users, memberships, projects, GitHub installations/repositories, tasks, task dependencies, workflows, agent runs/events, artifacts, approvals, webhook deliveries and audit logs.

## 3. RLS model

The migration defines `app.current_organization_id()` using a transaction-local custom setting. API middleware must set the value only after verifying identity and organisation membership. The API role is trusted application code; do not expose this DB role or raw connection string to agents, customer-provided scripts or workspaces.

For stronger database-native isolation in a future phase, move to identity claims verified inside PostgreSQL or separate per-tenant databases for high-assurance tenants.

## 4. Important indexes and constraints

- Unique project key within an organisation.
- Unique GitHub repository ID per installation.
- Unique GitHub delivery ID.
- Unique workflow ID.
- Unique `(task_id, attempt_number)` for agent runs.
- Unique `idempotency_key` per organisation for task creation.
- Task dependency cannot reference itself.
- Prevent cyclic dependencies in service logic (and add recursive validation before enabling task graphs).
- Every state transition uses expected-current-state compare-and-set.

## 5. Evidence integrity

Artifact records store object key, content type, byte size, SHA-256, creator/source and metadata. Store binary artifacts in object storage, not PostgreSQL. The evidence manifest should reference the exact commit SHA and test run IDs.

## 6. Transaction context and outbox

For each authenticated API transaction:

```sql
BEGIN;
SELECT set_config('app.user_id', :verified_user_id, true);
SELECT set_config('app.organization_id', :verified_organization_id, true);
-- Perform membership check, then tenant-scoped operations.
COMMIT;
```

The values must come from verified identity and membership middleware, never from request JSON. The app connection role must not be available to workspaces or coding agents.

Task creation inserts both the `tasks` row and `outbox_events` row in the same transaction. A dispatcher claims pending records using `SELECT ... FOR UPDATE SKIP LOCKED`, starts the Temporal workflow with `workflow_id = 'project-task:' || task_id`, and marks the outbox row published only after Temporal acknowledges the start. If the dispatcher crashes after starting Temporal but before marking the row, the deterministic workflow ID makes the retry reconcile with the existing workflow rather than creating a second task execution.

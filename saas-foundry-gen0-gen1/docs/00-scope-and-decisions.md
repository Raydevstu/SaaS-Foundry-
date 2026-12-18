# 00 — Scope and Architecture Decisions

## 1. Product slice

### Generation 0 — Foundation

Deliver:

- Authenticated user and organisation context (an OIDC-compatible identity provider may be selected separately).
- Organisation membership and tenant-scoped data access.
- Project CRUD and repository association.
- GitHub App installation connection.
- API contracts, structured errors, audit logs and observability.
- Local development and CI foundations.

### Generation 1 — Agent execution

Deliver:

- Agent definition registry and validated task contract.
- Runtime adapter abstraction.
- OpenCode network runtime adapter.
- Isolated workspace lifecycle abstraction.
- Temporal task workflow with bounded retries and cancellation.
- Approved check execution.
- Trusted branch publication and draft PR creation.
- Durable event/evidence records and progress query.

### Explicitly deferred

- Autonomous market research / PRD factory.
- Multi-agent parallel implementation.
- Figma-to-code and live visual editor.
- Full security audit orchestration and production hardening dashboard.
- Automatic merge, production deployment or production database changes.
- Self-improving skills/model routing.

These require stable Gen0/Gen1 contracts first.

## 2. Architecture decisions (ADRs)

### ADR-001: Modular monolith + workers

Use one web/API codebase and separate worker processes. Do not split the initial platform into microservices. Extract services only when independent scaling, trust boundaries or deployment ownership require it.

### ADR-002: Temporal owns durable workflow progression

Temporal Workflows coordinate; Activities perform external side effects. Workflow code must be deterministic. Network calls, LLM calls, Git operations, DB mutations and process control belong in Activities. Activities must be idempotent or have explicit reconciliation logic.

### ADR-003: OpenCode via network client

Use `@opencode/client` against a managed OpenCode server running inside the isolated workspace. This avoids embedding the agent runtime inside the control-plane API. Server access is private and authenticated by a sidecar/service mesh or equivalent private transport.

### ADR-004: No GitHub token in the coding agent process

The agent edits files only. The trusted workspace publisher validates the resulting diff, commits and pushes the branch with a short-lived GitHub App installation token. PR creation occurs in the GitHub integration service.

### ADR-005: Draft PR is the Gen1 release boundary

Gen1 stops at a draft PR with execution evidence. Merge and deployment are later phases and require independent CI checks and human/repository policy approval.

### ADR-006: Postgres is authoritative for platform metadata

Temporal history is authoritative for workflow execution. Git is authoritative for source changes. Postgres stores current state projections, task metadata, events, permissions, artifact references and audit records.

### ADR-007: At-least-once event processing

Webhooks and worker activities can be delivered more than once. Use idempotency keys and unique constraints. Do not rely on exactly-once delivery.

### ADR-008: Risk-scoped autonomy

Read and sandboxed edits can be automatic. Pushing branches and creating draft PRs are allowed only after workspace policy checks. Merging, production deployments, destructive migrations and external spend require separately configured approval policies.

### ADR-009: Skills and agent definitions are versioned assets

Keep canonical definitions in Git. The platform stores the resolved version/hash used for each run so an execution is reproducible and auditable.

## 3. Multi-tenant identity assumptions

- `users` are platform identities mapped from an OIDC subject.
- `organization_members` controls access to organisations.
- Every customer-owned record carries `organization_id`.
- API middleware authenticates the user, verifies membership and sets the transaction-local tenant context before executing queries.
- Agents never receive a general database connection string. Database access is mediated by platform services.

## 4. Runtime assumptions

- Node.js 26.x LTS as of 18 December 2026; pin the actual patch/container digest used in CI.
- PostgreSQL 16+ (pin the managed service major version).
- Temporal Server Cloud or self-hosted Temporal. Local development may use Temporal's dev server container/CLI.
- OpenCode CLI/server version is pinned per worker image. Do not silently float the CLI version.
- Use Docker with gVisor or a microVM for untrusted repository execution. A plain container is not considered a complete hostile-code isolation boundary.

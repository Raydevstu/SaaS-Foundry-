# 10 — Build Runbook

## 1. Repository bootstrap

Create a pnpm/Turborepo monorepo with applications:

- `apps/web` — Next.js UI
- `apps/api` — Fastify API
- `apps/orchestrator` — Temporal workflows and workers
- `apps/workspace-manager` — sandbox lifecycle and trusted publisher
- `apps/agent-runtime` — OpenCode and future Hermes adapters
- `apps/github` — GitHub App integration and webhooks

Shared packages:

- `packages/contracts`
- `packages/database`
- `packages/policy`
- `packages/telemetry`
- `packages/config`

## 2. Environment variables

Copy `.env.example` to `.env.local`. Store production values in a secret manager. Never commit a filled `.env` file.

## 3. Local services

```bash
docker compose -f infra/compose.yaml up -d
pnpm db:migrate
pnpm dev
```

Temporal local dev server is for development only. Production should use Temporal Cloud or a properly operated Temporal cluster.

## 4. Implementation order

### Sprint A — G0

1. Monorepo, lint, formatting, TypeScript, CI.
2. Auth provider and organisation context.
3. PostgreSQL migration and tenant-scoped repositories.
4. Project CRUD API + UI.
5. GitHub App installation callback and repository linking.
6. Webhook raw-body validation and idempotent inbox.

### Sprint B — G1 runtime

1. Define `AgentRuntime` interface and run contracts.
2. Build workspace manager interface and local development fake.
3. Build isolated workspace image and supervisor.
4. Pin OpenCode CLI; expose private runtime endpoint.
5. Implement OpenCode adapter and event persistence.
6. Implement Temporal workflow + activities.
7. Implement trusted diff validator and publisher.
8. Create draft PR and persist URL/number.
9. Build progress and artifact UI.

### Sprint C — hardening

1. Add resource quotas and cancellation cleanup tests.
2. Add tenant isolation tests.
3. Add rate limits, cost budgets and audit coverage.
4. Run security review of workspace and webhook boundaries.
5. Exercise worker crash/retry scenarios.
6. Run full acceptance flow with a disposable GitHub test repository.

## 5. Local GitHub App development

Use a dedicated development GitHub App and a disposable test organisation/repository. A tunnel may be used to receive webhook callbacks locally, but protect the endpoint and never reuse production app credentials.

## 6. Operational runbook

- If Temporal is down: API may accept tasks into an outbox, but must not claim workflow started until dispatcher confirms start. Expose `queued_waiting_for_orchestrator`.
- If OpenCode runtime is down: mark attempt interrupted, reconcile workspace and retry under budget.
- If GitHub API is rate-limited: retry with backoff; never duplicate commits/PRs.
- If webhook signature fails: reject and security-log metadata only; do not parse/process payload.
- If workspace cleanup fails: quarantine it, revoke any temporary credentials, alert operations and retry cleanup.
- If artifact upload fails: task cannot become completed; retain local artifact until retry or mark evidence-incomplete.

## 7. Exit criteria

Do not begin Generation 2 until Gen1 has completed the full feature-to-draft-PR path repeatedly in test environments, including worker restart, duplicate webhook and cancellation scenarios.

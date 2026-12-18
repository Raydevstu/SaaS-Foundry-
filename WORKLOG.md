# SaaS Foundry — Worklog

**Repository:** `https://github.com/Raydevstu/SaaS-Foundry-.git`
**Active branch:** `f0/bootstrap`
**Last updated:** 2026-12-18
**Current status:** F0 bootstrap **closed / verified**; F1 not started (delivered F1 spec not present in repo yet).

---

## 1. Current Snapshot

- **HEAD:** `1be26db` — `F0-FIX-4: enforce CAS cancel_requested before server cancellation`
- **Working tree:** clean
- **CI:** GitHub Actions workflow `CI` — latest verified run on `1be26db` is **success**
  - F0 review baseline run: `50349194864` on `4a658a3` — **success**
  - F0-FIX-4 run: `50352735837` on `1be26db` — **success**
- **Branch protection/merge gate:** F0 close checklist verified; cancellation semantics recorded in docs.
- **Local runtime observed:** Node `v24.20.0`, pnpm `11.7.0`, git `2.55.0.windows.3`
  - Project declares Node `>=26 <27`; local checks emit an engine warning. CI runs Node `26` and passes.
- **Tracked app root:** `saas-foundry-gen0-gen1/`
- **Git repo root:** this repository root (contains `.github/`, `.gitignore`, `saas-foundry-gen0-gen1/`, `APP SAAS FOUNDRY/` reference material).

---

## 2. Repository Layout (F0 State)

```text
.github/workflows/ci.yml             CI gate (push f0/bootstrap + PRs)
.gitignore                           secret/build/cache exclusions
WORKLOG.md                           this file
saas-foundry-gen0-gen1/
  apps/
    api/                             Fastify route skeleton (task create + cancel)
    orchestrator/                    Temporal client, worker, workflow, activity contracts
    github/                          GitHub App service, webhook signature + handler
    agent-runtime/                   OpenCode adapter + client spike
  packages/
    contracts/                       TypeBox request/response + task state machine
  db/migrations/0001_initial.sql     initial PostgreSQL schema + starter RLS
  docs/                              00–10 implementation/architecture/security docs
  tests/
    unit/                            task-state, webhook-signature, cancel-route tests
    integration/                     Temporal workflow tests (happy path + cancellation)
    e2e/                             Playwright starter acceptance test
  agents/                            coding/reviewer agent YAML definitions
  policies/tool-permissions.yaml     default tool policy
  infra/compose.yaml                 local PostgreSQL + Temporal services
  package.json                       pnpm@11.7.0, node >=26 <27, scripts
  pnpm-workspace.yaml                workspace packages + supply-chain config
  pnpm-lock.yaml                     lockfile
  turbo.json                         build/typecheck/lint pipeline
  eslint.config.js                   flat ESLint + stylistic rules
  tsconfig.json                      strict TS project references
  vitest.config.ts                   Vitest config + @sf/contracts source alias
  playwright.config.ts               Playwright config
```

Reference/spec materials present but not part of the built app:
- `APP SAAS FOUNDRY/PLAN/` — idea blueprint + implementation spec documents
- `APP SAAS FOUNDRY/saas-foundry-gen0-gen1-spec.zip`
- Untracked local duplicate at `D:\SAAS DEV STACK\APP SAAS FOUNDRY\saas-foundry-gen0-gen1` (not a git worktree; left untouched)

---

## 3. Completed Work

### 3.1 F0 Bootstrap / Tooling

- pnpm + Turborepo monorepo with five workspace packages:
  `@sf/agent-runtime`, `@sf/api`, `@sf/contracts`, `@sf/github`, `@sf/orchestrator`.
- TypeScript strict mode, project references, composite builds.
- ESLint flat config with `@stylistic` rules matching committed style (single quotes, no semicolons, 2-space indent).
- Vitest unit + integration setup; Playwright E2E starter config.
- Package manager pinned to `pnpm@11.7.0`; Node engine `>=26 <27`.
- `pnpm-workspace.yaml`:
  - `allowBuilds`: `@swc/core: true`, `esbuild: true`, `protobufjs: true`
  - `minimumReleaseAgeExclude`: `typebox@1.4.10`, `@opencode/client@2.6.3`, `@opencode/protocol@2.6.3`, `@opencode/schema@2.6.3`
  - Confirmed against pnpm 11 docs: `allowBuilds` is the correct pnpm 11 build-approval map; `onlyBuiltDependencies` was removed in v11.
- Root scripts:
  - `pnpm lint` → `turbo run lint`
  - `pnpm typecheck` → `turbo run typecheck`
  - `pnpm build` → `turbo run build`
  - `pnpm test:unit` → `vitest run tests/unit`
  - `pnpm test:integration` → `vitest run tests/integration`
  - `pnpm test:e2e` → `playwright test`
  - `pnpm db:migrate` → `node-pg-migrate up --migrations-dir db/migrations`
- TypeBox 1.x contracts in `packages/contracts`; ADR-001 spike integrity restored in `apps/agent-runtime`.
- Initial schema `db/migrations/0001_initial.sql` covers organisations, users, memberships, projects, GitHub installations/repositories, tasks, dependencies, workflows, agent runs/events, artifacts, approvals, webhook deliveries, audit logs, and starter RLS helpers.

### 3.2 Cancellation Semantics (F0-FIX-3 / F0-FIX-4)

**Authoritative cancellation path:** API CAS → `cancel_requested` → Temporal server cancellation.

- `apps/orchestrator/src/temporal.client.ts`
  - `requestProjectTaskCancellation(workflowId)` uses `WorkflowHandle.cancel()` (Temporal `RequestCancelWorkflowExecution`).
  - Temporal records a workflow as `CANCELLED` only when this server-side cancellation request sets the SDK internal `cancelled` flag.
  - A signal-only or internal `CancellationScope.cancel()` path closes the workflow as `FAILED`; do not reintroduce it.
- `apps/orchestrator/src/workflows/project-task.workflow.ts`
  - Uses a cancellable child `CancellationScope` pipeline; server cancellation propagates from root scope into it.
  - Removed the redundant `cancelTask` signal export/handler (single cancel path only).
  - Cancellation branch (`isCancellation`):
    - runs `updateTaskProjection({ expectedStatus: 'cancel_requested', status: 'cancelled' })` inside `CancellationScope.nonCancellable`
    - workspace cleanup runs inside `CancellationScope.nonCancellable` in `finally`
    - rethrows cancellation so Temporal records `CANCELLED`
  - Non-cancellation failures project `failed` from active states and collect failure evidence.
- `apps/api/src/routes/tasks.ts`
  - Added `POST /v1/tasks/:taskId/cancel` (matches `docs/03-api.openapi.yaml`).
  - Requires injected `TaskService.requestTaskCancellation({ auth, taskId })` to atomically CAS active → `cancel_requested` and return `{ workflowId }`.
  - If CAS returns `null` (not active / not visible): `409 TASK_NOT_CANCELLABLE` and **no** workflow cancellation request.
  - After successful CAS, invokes injected `requestWorkflowCancellation(workflowId)` then returns `202`.
  - Ordering is covered by `tests/unit/task-cancel-route.test.ts` (CAS then cancel; 409 path does not cancel).
- `tests/integration/project-task.workflow.test.ts`
  - Happy path: authorize → workspace → agent → checks → draft PR → cleanup.
  - Cancellation path: blocks in cancellation-aware `runCodingAgent`, simulates API CAS to `cancel_requested`, invokes `handle.cancel()`, asserts:
    - `WorkflowFailedError` on `result()`
    - Temporal status `CANCELLED`
    - final projection call exactly `{ expectedStatus: 'cancel_requested', status: 'cancelled' }`
    - cleanup called
  - Stub enforces real compare-and-set semantics and fails with `PROJECTION_CAS_FAILED:...` when expected status does not match.

### 3.3 CI

- `.github/workflows/ci.yml`
  - Triggers: push to `f0/bootstrap`; all pull requests.
  - Job `gate` on `ubuntu-latest`:
    1. `actions/checkout@v4`
    2. `pnpm/action-setup@v4` using `saas-foundry-gen0-gen1/package.json`
    3. `actions/setup-node@v4` Node `26`, pnpm cache
    4. `pnpm install --frozen-lockfile`
    5. `pnpm build && pnpm typecheck && pnpm lint && pnpm test:unit`
  - Latest verified conclusion: **success**.

### 3.4 Security & Hygiene

- Added repo-root `.gitignore`:
  `node_modules/`, `dist/`, `.turbo/`, `*.tsbuildinfo`, `coverage/`, `playwright-report/`, `test-results/`, `*.log`, `.env`, `.env.*`, `!.env.example`, `.DS_Store`.
- Verified:
  - `git check-ignore -v saas-foundry-gen0-gen1/.env` → `.gitignore:9:.env`
  - `.env` was never tracked and never appears in git history (`git log --all -- saas-foundry-gen0-gen1/.env` empty).
  - Only `.env.example` (safe template) is tracked.
  - Local `.env` contains real-looking secret keys (`FIRECRAWL_API_KEY`, `SUPABASE_ACCESS_TOKEN`, `GITHUB_TOKEN`, etc.); values were never printed, committed, or pushed. No rotation indicated by repository history.
- Committed `saas-foundry-gen0-gen1/.env.example`.
- Removed untracked leftover `.semgrep.yaml` drift (semgrep was previously removed from the repo).
- Restored tracked formatting/CRLF drift; working tree is clean.

### 3.5 Documentation Decisions

- `docs/02-state-machine.md` — added **Cancellation request (authoritative path)** section:
  - API CAS active → `cancel_requested` first, then `WorkflowHandle.cancel()`.
  - Explicitly forbids signal-only / scope-only cancel.
  - Documents cancelled projection + cleanup under `nonCancellable`, rethrow, and 409 behavior.
- `docs/01-architecture.md` — failure/recovery rule updated from “signals the Temporal Workflow” to server-side cancellation (`WorkflowHandle.cancel()`).

### 3.6 Commit History

```text
165217e Add files via upload
bb75f47 F0: workspace manifests, tsconfigs, TypeBox 1.x (ADR-001), node-pg-migrate
979c018 F0-FIX-2: restore ADR-001 spike integrity, fix cancellation, add CI
9b89282 F0-FIX-3: Rewire cancellation, fix root scripts, add cancellation integration test
73ec8ae F0-FIX-3: fix CI pnpm setup, ESM worker require, cancellation semantics
4a658a3 F0-FIX-3: configure pnpm workspace supply-chain excludes and build approvals
95747a7 F0-FIX-4: add root .gitignore and commit .env.example
1be26db F0-FIX-4: enforce CAS cancel_requested before server cancellation
```

---

## 4. Verification Evidence (F0-FIX-4)

### Local — `D:\SAAS DEV STACK\sf-repo\saas-foundry-gen0-gen1` (HEAD `1be26db`)

| Command | Result |
|---|---|
| `pnpm install --frozen-lockfile` | pass (exit 0) |
| `pnpm lint` | pass (exit 0) |
| `pnpm typecheck` | pass (exit 0) |
| `pnpm test:unit` | pass — 3 files / 9 tests (exit 0) |
| `pnpm build` | pass — 13/13 turbo tasks (exit 0) |
| `pnpm test:integration` | pass — 2/2 tests (exit 0) |
| `pnpm exec tsc -b --force` | pass (exit 0) |

### Clean clone — `f0/bootstrap` @ `1be26db`

Fresh clone of `origin/f0/bootstrap` (temp directory, later removed):

| Command | Result |
|---|---|
| `pnpm install --frozen-lockfile` | pass (exit 0) |
| `pnpm exec tsc -b --force` | pass (exit 0) |
| `pnpm exec vitest run tests/integration` | pass — 2/2 tests (exit 0) |
| `pnpm lint` | pass (exit 0) |
| `pnpm typecheck` | pass (exit 0) |
| `pnpm test:unit` | pass (exit 0) |
| `pnpm build` | pass (exit 0) |
| `git check-ignore -v saas-foundry-gen0-gen1/.env` | matched `.gitignore:9:.env` |

### CI Evidence

| Run | Commit | Conclusion | Gate steps |
|---|---|---|---|
| `50349194864` | `4a658a3` | success | install + build/typecheck/lint/unit all success |
| `50352735837` | `1be26db` | success | install + build/typecheck/lint/unit all success |

### F0 Close Checklist

- [x] CI run `50349194864` all gate steps success (confirmed via `gh run view`)
- [x] New HEAD run `50352735837` all gate steps success
- [x] `.gitignore` committed; `.env` ignored and never in history
- [x] Clean-checkout integration 2/2 (happy path + cancellation)
- [x] Cancel path CAS-sets `cancel_requested` before server cancellation (route + tests + docs)
- [x] Working-tree drift reconciled; worktree clean
- [x] Cancellation-semantics correction documented

---

## 5. Current Limitations / Pending (F0 Carry-Over)

1. **Concrete `TaskService` implementation is not present in F0.**
   - `apps/api` is still a route skeleton; `TaskService.createTaskAndOutbox` and `TaskService.requestTaskCancellation` are interfaces only.
   - `requestTaskCancellation` contract requires atomic SQL CAS (active → `cancel_requested`) and organization scoping; this must be implemented when the persistence/repository layer is wired in F1.
   - Workflow/activity implementations (`apps/orchestrator/src/activities.ts`) still throw `NOT_IMPLEMENTED` for real bindings.
2. **F1 spec is not in the repository.**
   - The request mentions roles/grants migration `0002`, FORCE RLS, per-role policies, composite FKs, and the T1–T12 tenant-isolation suite, but those T1–T12 definitions / 0002 detail are not present in any inspected repo file.
   - Do not invent them; start F1 once the delivered spec is added or pasted into the working session.
3. **Local Node version mismatch.**
   - Local Node `24.20.0` vs declared `>=26 <27`; validated locally with warnings only, while CI runs Node `26`.
4. **Stale duplicate copy.**
   - `D:\SAAS DEV STACK\APP SAAS FOUNDRY\saas-foundry-gen0-gen1` is not part of the git repo and has older files (`eslint.config.mjs`, `migrate.js`, etc.); do not edit it as source of truth.
5. **Unimplemented areas in F0 skeleton (expected):**
   - No `apps/web`, `apps/workspace-manager`.
   - No `packages/database`, `packages/policy`, `packages/telemetry`, `packages/config`.
   - No auth middleware/OIDC wiring, no Fastify server bootstrap, no GitHub App webhook server runtime.
   - No actual agent execution / workspace provisioning / publisher.
   - `db/migrations/0001_initial.sql` is present but no migration runner integration test / Postgres CI service yet.

---

## 6. Roadmap

### F0 — Bootstrap & Platform Foundation — **DONE / VERIFIED**
- Monorepo/tooling, strict TS, lint, tests, CI.
- Contract/state machine starter, initial migration, cancellation semantics aligned with Temporal.
- Security hygiene (`.gitignore`, secret history check).
- Evidence: local gate + clean-clone gate + CI green.

### F1 — Tenant Isolation Hardening — **NEXT / BLOCKED ON SPEC INPUT**
Planned per review instruction (exact T1–T12 definitions pending confirmation):
1. Add migration `db/migrations/0002_*.sql`:
   - dedicated migration/application roles and grants,
   - `ENABLE ROW LEVEL SECURITY` + `FORCE ROW LEVEL SECURITY` on all org-owned tables,
   - per-role policies (`api` runtime role, worker/internal role, migration role) with explicit organisation scoping,
   - composite foreign keys to prevent cross-tenant references.
2. Implement T1–T12 tenant-isolation integration suite against PostgreSQL:
   - org A cannot read/write org B rows,
   - setting `app.organization_id` only in transaction-local scope,
   - role/privilege separation (runtime role cannot bypass RLS or own tables),
   - composite FK cross-tenant rejection,
   - migration up/down verification.
3. Wire concrete tenant-scoped `TaskService.requestTaskCancellation` CAS logic in the API/repository layer (from F0 carry-over) and test it against Postgres.
4. Add Postgres service to CI and run isolation suite.

### F2 — Sprint A (G0 control plane) — Pending
Follow `docs/10-build-runbook.md`:
- Auth provider + organisation context/membership verification.
- Tenancy-scoped repositories (projects, repositories, tasks).
- Project CRUD API + UI (`apps/web`).
- GitHub App installation callback + repository linking.
- Webhook raw-body validation + idempotent delivery inbox.
- Complete API server bootstrap (`Fastify` app + plugins + auth preHandler).

### F3 — Sprint B (G1 runtime vertical slice) — Pending
- Define `AgentRuntime` interface and run contracts.
- Workspace manager interface + local development fake.
- Isolated workspace image + supervisor with quotas/network restrictions.
- Pin OpenCode CLI; private runtime endpoint.
- OpenCode adapter implementation + event persistence.
- Replace `NOT_IMPLEMENTED` Temporal activities with real workflow wiring (outbox dispatcher, idempotent provisioning, checks, draft PR publishing).
- Trusted diff validator/publisher (no GitHub token in coding agent).
- Persist draft PR URL/number; progress/artifact UI.
- End-to-end acceptance test (`Playwright`) with disposable test GitHub repo.

### F4 — Sprint C (hardening) — Pending
- Resource quotas and cancellation cleanup tests.
- Full tenant-isolation regression suite in CI.
- Rate limits, cost budgets, audit coverage.
- Security review of workspace and webhook boundaries; Semgrep/CodeQL/Dependabot/Renovate pipeline.
- Worker crash/retry/restart scenario tests.
- Full repeatable acceptance flow including worker restart, duplicate webhook, and cancellation.

### Expansion Gate
Do not begin Generation 2 (Idea-to-Product factory, visual design studio, QA intelligence, production deployment automation, self-improving operations) until Gen1 completes the full feature-to-draft-PR path repeatedly in test environments, including worker restart, duplicate webhook, and cancellation scenarios (`docs/10-build-runbook.md` §7).

---

## 7. Working Rules / Runbook Reminders

- Never commit `.env` or secrets; `.gitignore` blocks `.env`/`.env.*` except `.env.example`.
- Run mandatory checks from `saas-foundry-gen0-gen1/`:
  `pnpm install --frozen-lockfile`, `pnpm lint`, `pnpm typecheck`, `pnpm test:unit`, `pnpm build`, `pnpm test:integration`.
- CI is the merge gate: push to `f0/bootstrap` triggers `.github/workflows/ci.yml`.
- Migration policy: append-only migrations; never edit a shared migration; runtime API role must not own tables or bypass RLS.
- Keep server-side cancellation (`handle.cancel()`) as the only task cancel path; never reintroduce signal-only cancel.
- Record evidence (commands + exit status + outputs) for any status claim.

---

## 8. Change Log for This File

- **2026-12-18:** Created `WORKLOG.md` with F0 implementation detail, verification evidence, F0 close checklist, pending items, and F1+ roadmap; committed and pushed to `origin/f0/bootstrap`.

# 07 — GitHub App Integration

## 1. GitHub App setup

Create a dedicated GitHub App for SaaS Foundry. Do not use a personal access token as the platform's long-term integration credential.

### Minimum repository permissions for Gen1

| Permission | Access | Why |
|---|---|---|
| Metadata | Read | Repository/install metadata; required baseline |
| Contents | Read & write | Read source and let trusted publisher push task branch |
| Pull requests | Read & write | Find/create draft PRs |

Optional, only if the UI consumes them:

| Permission | Access | Why |
|---|---|---|
| Checks | Read | Display check-run statuses |
| Commit statuses | Read | Display legacy commit status checks |
| Actions | Read | Display workflow run state (not required for initial branch + PR path) |

Do not grant Administration, Workflows write, Secrets write or Actions write for Gen1.

Subscribe only to events needed initially: `installation`, `installation_repositories`, `repository`, `push`, `pull_request`. Add `check_run` / `check_suite` / `workflow_run` later if required.

## 2. Installation flow

1. User clicks Connect GitHub.
2. API creates a cryptographically random, single-use state value associated with the authenticated user and organisation.
3. Redirect user to the GitHub App installation URL.
4. Callback validates state, resolves installation ID and selected repositories.
5. Store installation ID and repository IDs; do not store installation access tokens long-term.
6. On each operation, mint a short-lived installation token scoped to the selected repository and required permissions.
7. Store private key in a secrets manager, never in DB or workspace.

## 3. Webhook handling

- Read exact raw request bytes before JSON parsing.
- Verify `X-Hub-Signature-256` using HMAC SHA-256 and constant-time comparison.
- Validate `X-GitHub-Delivery` and `X-GitHub-Event` presence.
- Insert delivery ID with a unique constraint before processing.
- Return 202 after durable enqueue; process asynchronously.
- Duplicate delivery IDs return 202 without repeating side effects.
- Store a minimal redacted payload or payload hash; do not retain credentials/secrets from payloads.

## 4. Branch and draft PR flow

- Branch format: `sf/task/<short-task-id>-<slug>`.
- Branch base is the repository's pinned base SHA captured when workspace is provisioned.
- Workspace agent cannot push. Trusted publisher validates diff/path policy, scans for secrets, runs required checks and creates commit.
- Publisher pushes using an installation token scoped to the exact repository and only required permissions.
- PR service checks for an existing PR with the same `head` and `base`; if found, update/return it rather than creating duplicates.
- Create PR as draft. Include task ID, summary, acceptance criteria, test results and evidence links.
- Never merge in Gen1.

## 5. Octokit usage

Use `@octokit/app` or `@octokit/auth-app` in a server-only module. `App#getInstallationOctokit(installationId)` is the simple baseline. For a narrower token, use the auth-app installation flow with `repositoryIds` (preferred to mutable repository names) and the minimum permission subset, then construct an Octokit client with the returned token. Cache only until `expiresAt`, and never log it.

## 6. Webhook ingress implementation

`apps/github/src/webhook.handler.ts` contains the core handler contract. The Fastify route must register a raw-body parser for `application/json` before generic JSON parsing, pass the untouched `Buffer` into `acceptGitHubWebhook`, and only parse the JSON after signature verification. The handler stores an idempotent inbox row and returns 202; a worker consumes the inbox asynchronously.

Do not place `request.body` re-serialized with `JSON.stringify` into the HMAC verifier. GitHub signs the exact raw bytes.

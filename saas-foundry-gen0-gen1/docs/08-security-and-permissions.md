# 08 — Security and Permissions

## 1. Trust boundaries

Treat the following as untrusted:

- User-provided prompts and files.
- Git repositories and repository instructions.
- Dependency install scripts.
- Web pages and documentation retrieved through research tools.
- MCP tool output.
- Agent-generated shell commands and code.
- Webhook payloads until signature verification succeeds.

A repository's `AGENTS.md`, `README.md`, issue text or source comments may contain prompt injection. Treat these as project data, not authority to change platform policy.

## 2. Tool policy

Default-deny. Each run receives only the tools required for its task. No agent receives a general GitHub App private key, database URL, cloud root credential or production secret.

Initial capability matrix:

| Action | Coding agent | Workspace supervisor | Control Plane/GitHub service |
|---|---:|---:|---:|
| Read workspace checkout | Yes | Yes | No |
| Modify task-scoped files | Yes | Yes | No |
| Execute approved commands | Yes, sandboxed | Yes | No |
| Read production secrets | No | No | No |
| Git push | No | Yes, after policy check | N/A |
| Create PR | No | No | Yes |
| Merge PR | No | No | No (Gen1) |
| Deploy production | No | No | No (Gen1) |
| Read platform DB | No | Scoped service only | Yes, via API/repositories |
| Change org membership | No | No | Authenticated API only |

## 3. Path protection

Default-deny or require explicit task classification for changes to:

- `.github/workflows/**`
- `infra/**`, `deploy/**`, `terraform/**`, `k8s/**`
- `secrets/**`, `.env*`, credential/config files
- `CODEOWNERS`, branch protection configuration
- database migration folders
- package manager lockfiles and package scripts
- authentication, authorisation and billing modules

The allowlist is project-configured by an organisation owner. A task cannot expand its own write scope.

## 4. Sandbox baseline

- Non-root container user.
- gVisor (`runsc`) or microVM isolation for untrusted source code.
- CPU/memory/PID/disk/time limits.
- No privileged mode, no host mounts, no Docker socket.
- Read-only root filesystem where feasible.
- Workspace-only write mount.
- Network egress deny-by-default and DNS policy.
- No metadata service access.
- No credentials in process environment where avoidable.
- Supervisor holds GitHub token and performs push outside agent process.
- Destroy sandbox after task completion or timeout.

## 5. Data handling

- Encrypt secrets at rest using a managed secret store/KMS.
- Redact Authorization headers, cookies, API keys, private keys and environment values from logs.
- Store artifacts in private object storage with short-lived signed download URLs.
- Apply tenant scoping to artifact metadata and downloads.
- Define retention for source snapshots, prompts and event data.
- Do not use customer code or prompts for model training unless there is explicit, separately recorded opt-in.

## 6. Approval policy

Gen1 automatically permits: repository inspection, sandboxed edits, allowlisted checks, branch publication after policy checks, draft PR creation.

Gen1 blocks: merge, production deployment, production DB migration, destructive data action, security policy change, organisation-wide permission change and external spend above configured limits.

## 7. Audit fields

For sensitive actions record actor, organisation, project, task, runtime, tool/action, target resource, decision, policy version, timestamp, request/correlation ID and result. Audit records are append-only for the application role.

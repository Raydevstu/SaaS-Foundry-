# 05 — Agent Contracts

## 1. Platform-level contract

Every agent run receives a validated immutable envelope:

```json
{
  "contractVersion": "1.0",
  "runId": "uuid",
  "taskId": "uuid",
  "organizationId": "uuid",
  "projectId": "uuid",
  "repository": {
    "repositoryId": 123456,
    "fullName": "owner/repository",
    "baseRef": "main",
    "baseSha": "40-character-sha"
  },
  "workspace": {
    "workspaceId": "uuid",
    "workingDirectory": "/workspace/repository"
  },
  "task": {
    "title": "Add profile settings form",
    "instruction": "Implement the requested feature...",
    "acceptanceCriteria": ["..."],
    "allowedPaths": ["apps/web/**", "packages/ui/**"],
    "forbiddenPaths": [".github/workflows/**", "infra/prod/**"]
  },
  "policy": {
    "networkProfile": "restricted-development",
    "maxDurationSeconds": 3600,
    "maxRepairAttempts": 2,
    "canPush": false,
    "canMerge": false,
    "canDeploy": false
  }
}
```

The example IDs and repository values are illustrative.

## 2. Required agent output

```json
{
  "contractVersion": "1.0",
  "runId": "uuid",
  "status": "completed|blocked|failed",
  "summary": "Implemented profile settings form",
  "changedFiles": ["apps/web/src/profile/form.tsx"],
  "commandsSuggested": ["pnpm --filter web lint"],
  "assumptions": [],
  "risks": [],
  "questions": [],
  "evidenceReferences": [],
  "requiresHumanDecision": false
}
```

Agent output is a claim and a navigation aid, not proof. The platform independently derives changed files from Git, executes check commands and records test results.

## 3. Core instructions for coding agents

1. Inspect repository structure, local instructions and relevant code before editing.
2. Read the task acceptance criteria and identify impacted modules.
3. Do not invent APIs; consult installed package types and official docs available in the task context.
4. Make the smallest coherent change that satisfies requirements.
5. Preserve unrelated behaviour and existing tests.
6. Never disable tests, weaken assertions or suppress compiler errors just to obtain a green check.
7. Never request, print, store or exfiltrate secrets.
8. Never access production systems or production data.
9. Do not modify protected files unless the task policy explicitly permits it.
10. Do not push, merge or deploy. The trusted publisher owns Git operations after verification.
11. Report assumptions, unresolved issues and exact files changed.
12. If blocked, stop and return a structured blocker rather than making speculative destructive changes.

## 4. Reviewer contract

The reviewer receives the original task, acceptance criteria, diff, test evidence and applicable standards. It returns findings classified as `critical`, `high`, `medium`, `low`, each with file/line, evidence, impact and remediation. Reviewer cannot modify code and cannot override failed deterministic checks.

## 5. Agent registry fields

Each versioned agent definition must include:

- `id`, `version`, `description`
- supported task types and framework capabilities
- model/provider preference (not a hard requirement)
- system instructions and skill references
- tool allowlist
- path allowlist/denylist
- network policy
- max runtime, tokens and cost budget
- output schema version
- required verification profile
- retry and escalation rules

The registry stores a hash of the resolved definition used for each run.

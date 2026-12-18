// Activity signatures used by project-task.workflow.ts.
// Implement each function in service modules and inject repositories/clients at worker startup.

export interface AuthorizedTask {
  id: string;
  organizationId: string;
  projectId: string;
  repositoryId: string;
  repositoryFullName: string;
  baseRef: string;
  baseSha: string;
  title: string;
  instruction: string;
  acceptanceCriteria: string[];
  checkProfile: "default" | "frontend" | "backend" | "docs";
}

export interface Workspace {
  workspaceId: string;
  directory: string;
  runtimeBaseUrl: string;
  imageDigest: string;
  baseSha: string;
}

export interface AgentExecutionResult {
  agentRunId: string;
  status: "completed" | "failed" | "blocked";
  branchName: string;
  changedFiles: string[];
  summary: string;
  failureCode?: string;
}

export interface CheckResult {
  passed: boolean;
  checkRunIds: string[];
  artifactIds: string[];
  failures: Array<{ code: string; messageRedacted: string }>;
}

export interface PublicationResult {
  commitSha: string;
  branchName: string;
  pullRequestNumber: number;
  pullRequestUrl: string;
  artifactIds: string[];
}

export async function loadAndAuthorizeTask(_input: { organizationId: string; projectId: string; taskId: string; requestedBy: string }): Promise<AuthorizedTask> {
  throw new Error("NOT_IMPLEMENTED: bind to tenant-aware task repository");
}

export async function provisionWorkspace(_input: { organizationId: string; projectId: string; taskId: string; repositoryId: string; baseRef: string; idempotencyKey: string }): Promise<Workspace> {
  throw new Error("NOT_IMPLEMENTED: bind to workspace manager");
}

export async function runCodingAgent(_input: { task: AuthorizedTask; workspace: Workspace; taskId: string; idempotencyKey: string }): Promise<AgentExecutionResult> {
  throw new Error("NOT_IMPLEMENTED: bind to AgentRuntime and persist run events");
}

export async function runApprovedChecks(_input: { task: AuthorizedTask; workspace: Workspace; agentResult: AgentExecutionResult }): Promise<CheckResult> {
  throw new Error("NOT_IMPLEMENTED: resolve platform-owned check profile; never run arbitrary repo-supplied commands without sandbox policy");
}

export async function publishBranchAndCreateDraftPr(_input: { task: AuthorizedTask; workspace: Workspace; agentResult: AgentExecutionResult; checks: CheckResult; idempotencyKey: string }): Promise<PublicationResult> {
  throw new Error("NOT_IMPLEMENTED: validate diff, trusted commit/push, then create draft PR");
}

export async function updateTaskProjection(_input: { taskId: string; expectedStatus: string | string[]; status: string; pullRequestUrl?: string; failureCode?: string }): Promise<void> {
  throw new Error("NOT_IMPLEMENTED: compare-and-set task projection and append transition event");
}

export async function collectFailureEvidence(_input: { taskId: string; failureCode: string }): Promise<void> {
  throw new Error("NOT_IMPLEMENTED: persist redacted failure evidence");
}

export async function cleanupWorkspace(_input: { workspaceId: string }): Promise<void> {
  throw new Error("NOT_IMPLEMENTED: idempotent workspace teardown");
}

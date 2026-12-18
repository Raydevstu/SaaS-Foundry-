import {
  defineQuery,
  defineSignal,
  proxyActivities,
  setHandler,
  workflowInfo,
} from "@temporalio/workflow";
import type * as activities from "../activities.js";

export interface ProjectTaskInput {
  organizationId: string;
  projectId: string;
  taskId: string;
  requestedBy: string;
}

export interface ProjectTaskProgress {
  status: string;
  currentStep: string;
  workspaceId?: string;
  agentRunId?: string;
  pullRequestUrl?: string;
  failureCode?: string;
}

export const getProgress = defineQuery<ProjectTaskProgress>("getProgress");
export const cancelTask = defineSignal("cancelTask");

const {
  loadAndAuthorizeTask,
  provisionWorkspace,
  runCodingAgent,
  runApprovedChecks,
  publishBranchAndCreateDraftPr,
  updateTaskProjection,
  collectFailureEvidence,
  cleanupWorkspace,
} = proxyActivities<typeof activities>({
  startToCloseTimeout: "2 hours",
  scheduleToCloseTimeout: "3 hours",
  heartbeatTimeout: "60 seconds",
  retry: {
    initialInterval: "2 seconds",
    backoffCoefficient: 2,
    maximumInterval: "30 seconds",
    maximumAttempts: 3,
  },
});

export async function projectTaskWorkflow(input: ProjectTaskInput): Promise<ProjectTaskProgress> {
  const progress: ProjectTaskProgress = { status: "authorizing", currentStep: "authorize" };
  let cancelled = false;
  let workspaceId: string | undefined;
  setHandler(getProgress, () => ({ ...progress }));
  setHandler(cancelTask, () => { cancelled = true; });

  const ensureNotCancelled = async () => {
    if (cancelled) {
      progress.status = "cancelled";
      progress.currentStep = "cancelled";
      await updateTaskProjection({ taskId: input.taskId, expectedStatus: "cancel_requested", status: "cancelled" });
      throw new Error("TASK_CANCELLED");
    }
  };

  try {
    await updateTaskProjection({ taskId: input.taskId, expectedStatus: "queued", status: "authorizing" });
    const task = await loadAndAuthorizeTask(input);
    await ensureNotCancelled();

    progress.status = "provisioning";
    progress.currentStep = "provision_workspace";
    await updateTaskProjection({ taskId: input.taskId, expectedStatus: "authorizing", status: "provisioning" });
    const workspace = await provisionWorkspace({
      organizationId: input.organizationId,
      projectId: input.projectId,
      taskId: input.taskId,
      repositoryId: task.repositoryId,
      baseRef: task.baseRef,
      idempotencyKey: `${workflowInfo().workflowId}:workspace:1`,
    });
    workspaceId = workspace.workspaceId;
    progress.workspaceId = workspace.workspaceId;
    await ensureNotCancelled();

    progress.status = "running";
    progress.currentStep = "coding_agent";
    await updateTaskProjection({ taskId: input.taskId, expectedStatus: "provisioning", status: "running" });
    const agentResult = await runCodingAgent({
      task,
      workspace,
      taskId: input.taskId,
      idempotencyKey: `${workflowInfo().workflowId}:agent:1`,
    });
    progress.agentRunId = agentResult.agentRunId;
    if (agentResult.status !== "completed") {
      throw new Error(agentResult.failureCode ?? "AGENT_RUN_FAILED");
    }
    await ensureNotCancelled();

    progress.status = "checking";
    progress.currentStep = "approved_checks";
    await updateTaskProjection({ taskId: input.taskId, expectedStatus: "running", status: "checking" });
    const checks = await runApprovedChecks({ task, workspace, agentResult });
    if (!checks.passed) throw new Error("QUALITY_CHECKS_FAILED");
    await ensureNotCancelled();

    progress.status = "publishing";
    progress.currentStep = "publish_draft_pr";
    await updateTaskProjection({ taskId: input.taskId, expectedStatus: "checking", status: "publishing" });
    const publication = await publishBranchAndCreateDraftPr({
      task,
      workspace,
      agentResult,
      checks,
      idempotencyKey: `${workflowInfo().workflowId}:publish:1`,
    });

    progress.status = "completed";
    progress.currentStep = "completed";
    progress.pullRequestUrl = publication.pullRequestUrl;
    await updateTaskProjection({
      taskId: input.taskId,
      expectedStatus: "publishing",
      status: "completed",
      pullRequestUrl: publication.pullRequestUrl,
    });
    return { ...progress };
  } catch (error) {
    const message = error instanceof Error ? error.message : "UNKNOWN_FAILURE";
    const isCancellation = message === "TASK_CANCELLED";
    if (!isCancellation) {
      progress.status = "failed";
      progress.currentStep = "failed";
      progress.failureCode = message.slice(0, 120);
      await collectFailureEvidence({ taskId: input.taskId, failureCode: progress.failureCode });
      await updateTaskProjection({
        taskId: input.taskId,
        expectedStatus: ["authorizing", "provisioning", "running", "checking", "publishing"],
        status: "failed",
        failureCode: progress.failureCode,
      });
    }
    throw error;
  } finally {
    if (workspaceId) {
      // Cleanup is an Activity and must be idempotent. Use a non-cancellable scope
      // in the production implementation so cancellation does not skip cleanup.
      await cleanupWorkspace({ workspaceId }).catch(() => undefined);
    }
  }
}

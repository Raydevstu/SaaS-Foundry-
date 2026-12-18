import {
  CancellationScope,
  defineQuery,
  defineSignal,
  isCancellation,
  proxyActivities,
  setHandler,
  workflowInfo,
} from '@temporalio/workflow'
import type * as activities from '../activities.js'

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

export const getProgress = defineQuery<ProjectTaskProgress>('getProgress')
export const cancelTask = defineSignal('cancelTask')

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
  startToCloseTimeout: '2 hours',
  scheduleToCloseTimeout: '3 hours',
  heartbeatTimeout: '60 seconds',
  retry: {
    initialInterval: '2 seconds',
    backoffCoefficient: 2,
    maximumInterval: '30 seconds',
    maximumAttempts: 3,
  },
})

export async function projectTaskWorkflow(input: ProjectTaskInput): Promise<ProjectTaskProgress> {
  const progress: ProjectTaskProgress = { status: 'authorizing', currentStep: 'authorize' }
  let workspaceId: string | undefined

  setHandler(getProgress, () => ({ ...progress }))
  setHandler(cancelTask, () => {
    // Cancellation is surfaced to CancellationScope as CancellationError
    // when the workflow is cancelled. No flag needed here.
  })

  try {
    return await CancellationScope.cancellable(async () => {
      await updateTaskProjection({ taskId: input.taskId, expectedStatus: 'queued', status: 'authorizing' })
      const task = await loadAndAuthorizeTask(input)

      progress.status = 'provisioning'
      progress.currentStep = 'provision_workspace'
      await updateTaskProjection({ taskId: input.taskId, expectedStatus: 'authorizing', status: 'provisioning' })
      const workspace = await provisionWorkspace({
        organizationId: input.organizationId,
        projectId: input.projectId,
        taskId: input.taskId,
        repositoryId: task.repositoryId,
        baseRef: task.baseRef,
        idempotencyKey: `${workflowInfo().workflowId}:workspace:1`,
      })
      workspaceId = workspace.workspaceId
      progress.workspaceId = workspace.workspaceId

      progress.status = 'running'
      progress.currentStep = 'coding_agent'
      await updateTaskProjection({ taskId: input.taskId, expectedStatus: 'provisioning', status: 'running' })
      const agentResult = await runCodingAgent({
        task,
        workspace,
        taskId: input.taskId,
        idempotencyKey: `${workflowInfo().workflowId}:agent:1`,
      })
      progress.agentRunId = agentResult.agentRunId
      if (agentResult.status !== 'completed') {
        throw new Error(agentResult.failureCode ?? 'AGENT_RUN_FAILED')
      }

      progress.status = 'checking'
      progress.currentStep = 'approved_checks'
      await updateTaskProjection({ taskId: input.taskId, expectedStatus: 'running', status: 'checking' })
      const checks = await runApprovedChecks({ task, workspace, agentResult })
      if (!checks.passed) throw new Error('QUALITY_CHECKS_FAILED')

      progress.status = 'publishing'
      progress.currentStep = 'publish_draft_pr'
      await updateTaskProjection({ taskId: input.taskId, expectedStatus: 'checking', status: 'publishing' })
      const publication = await publishBranchAndCreateDraftPr({
        task,
        workspace,
        agentResult,
        checks,
        idempotencyKey: `${workflowInfo().workflowId}:publish:1`,
      })

      progress.status = 'completed'
      progress.currentStep = 'completed'
      progress.pullRequestUrl = publication.pullRequestUrl
      await updateTaskProjection({
        taskId: input.taskId,
        expectedStatus: 'publishing',
        status: 'completed',
        pullRequestUrl: publication.pullRequestUrl,
      })
      return { ...progress }
    })
  } catch (error) {
    if (!isCancellation(error)) {
      progress.status = 'failed'
      progress.currentStep = 'failed'
      progress.failureCode = (error instanceof Error ? error.message : 'UNKNOWN_FAILURE').slice(0, 120)
      await collectFailureEvidence({ taskId: input.taskId, failureCode: progress.failureCode })
      await updateTaskProjection({
        taskId: input.taskId,
        expectedStatus: ['authorizing', 'provisioning', 'running', 'checking', 'publishing'],
        status: 'failed',
        failureCode: progress.failureCode,
      })
    } else {
      progress.status = 'cancelled'
      progress.currentStep = 'cancelled'
      await updateTaskProjection({ taskId: input.taskId, expectedStatus: 'cancel_requested', status: 'cancelled' })
    }
    throw error
  } finally {
    if (workspaceId) {
      // Cleanup must run even during cancellation: nonCancellable scope
      // prevents the cleanup activity from being interrupted.
      const wsId = workspaceId
      await CancellationScope.nonCancellable(async () => {
        await cleanupWorkspace({ workspaceId: wsId }).catch(() => undefined)
      })
    }
  }
}

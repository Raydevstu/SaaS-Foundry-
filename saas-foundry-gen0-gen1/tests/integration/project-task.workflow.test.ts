import { describe, expect, it } from 'vitest'
import { createRequire } from 'node:module'
import { heartbeat, sleep as activitySleep } from '@temporalio/activity'
import { TestWorkflowEnvironment } from '@temporalio/testing'
import { Worker } from '@temporalio/worker'
import { WorkflowFailedError } from '@temporalio/client'
import {
  projectTaskWorkflow as projectTaskWorkflowRef,
} from '../../apps/orchestrator/src/workflows/project-task.workflow.js'

const require = createRequire(import.meta.url)
const taskQueue = `saas-foundry-test-${process.pid}`
const workflowsPath = require.resolve(
  '../../apps/orchestrator/dist/workflows/project-task.workflow.js',
)

const task = {
  id: 'task-1', organizationId: 'org-1', projectId: 'project-1',
  repositoryId: 'repo-1', repositoryFullName: 'example/repo',
  baseRef: 'main', baseSha: 'a'.repeat(40), title: 'Add a safe profile form',
  instruction: 'Implement a profile form with validation and tests.',
  acceptanceCriteria: ['form renders', 'validation works'], checkProfile: 'default',
}
const workspace = {
  workspaceId: 'ws-1', directory: '/tmp/ws', runtimeBaseUrl: 'http://127.0.0.1:4096',
  imageDigest: 'sha256:test', baseSha: 'a'.repeat(40),
}
const checks = { passed: true, checkRunIds: ['check-1'], artifactIds: ['artifact-1'], failures: [] }
const publication = {
  commitSha: 'b'.repeat(40), branchName: 'sf/task/task-1-profile', pullRequestNumber: 1,
  pullRequestUrl: 'https://github.com/example/repo/pull/1', artifactIds: ['manifest-1'],
}

describe('ProjectTaskWorkflow', () => {
  it('runs authorize -> workspace -> agent -> checks -> draft PR and returns completed', async () => {
    const env = await TestWorkflowEnvironment.createLocal()
    const calls: string[] = []
    try {
      const worker = await Worker.create({
        connection: env.nativeConnection,
        taskQueue,
        workflowsPath,
        activities: {
          loadAndAuthorizeTask: async () => {
            calls.push('authorize')
            return task
          },
          provisionWorkspace: async () => {
            calls.push('workspace')
            return workspace
          },
          runCodingAgent: async () => {
            calls.push('agent')
            return { agentRunId: 'run-1', status: 'completed', branchName: 'sf/task/task-1-profile', changedFiles: ['src/profile.tsx'], summary: 'implemented' }
          },
          runApprovedChecks: async () => {
            calls.push('checks')
            return checks
          },
          publishBranchAndCreateDraftPr: async () => {
            calls.push('publish')
            return publication
          },
          updateTaskProjection: async () => undefined,
          collectFailureEvidence: async () => undefined,
          cleanupWorkspace: async () => { calls.push('cleanup') },
        },
      })

      const result = await worker.runUntil(env.client.workflow.execute(projectTaskWorkflowRef, {
        workflowId: 'project-task:test-1',
        taskQueue,
        args: [{ organizationId: 'org-1', projectId: 'project-1', taskId: 'task-1', requestedBy: 'user-1' }],
      }))

      expect(result.status).toBe('completed')
      expect(result.pullRequestUrl).toBe('https://github.com/example/repo/pull/1')
      expect(calls).toEqual(['authorize', 'workspace', 'agent', 'checks', 'publish', 'cleanup'])
    } finally {
      await env.teardown()
    }
  })

  it('cancels mid-run via cancelTask signal: CANCELLED + projection + cleanup', async () => {
    const env = await TestWorkflowEnvironment.createLocal()
    const calls: string[] = []
    let projectionCancelled = false
    try {
      const worker = await Worker.create({
        connection: env.nativeConnection,
        taskQueue,
        workflowsPath,
        activities: {
          loadAndAuthorizeTask: async () => {
            calls.push('authorize')
            return task
          },
          provisionWorkspace: async () => {
            calls.push('workspace')
            return workspace
          },
          // Blocking + cancellation-aware: heartbeats deliver cancellation; sleep rejects with CancelledFailure.
          runCodingAgent: async () => {
            calls.push('agent')
            for (;;) {
              heartbeat()
              await activitySleep(200)
            }
          },
          runApprovedChecks: async () => {
            calls.push('checks')
            return checks
          },
          publishBranchAndCreateDraftPr: async () => {
            calls.push('publish')
            return publication
          },
          updateTaskProjection: async (input: { status: string }) => {
            if (input.status === 'cancelled') projectionCancelled = true
          },
          collectFailureEvidence: async () => undefined,
          cleanupWorkspace: async () => {
            calls.push('cleanup')
          },
        },
      })

      await worker.runUntil(async () => {
        const handle = await env.client.workflow.start(projectTaskWorkflowRef, {
          workflowId: 'project-task:test-cancel',
          taskQueue,
          args: [{ organizationId: 'org-1', projectId: 'project-1', taskId: 'task-1', requestedBy: 'user-1' }],
        })

        // Wait for the agent activity to start before signalling cancel.
        const deadline = Date.now() + 15_000
        while (!calls.includes('agent') && Date.now() < deadline) {
          await new Promise((resolve) => setTimeout(resolve, 50))
        }
        expect(calls).toContain('agent')

        // Exercise the production cancel path: server cancellation propagates to
        // the workflow's CancellationScope pipeline (B2).
        await handle.cancel()

        // Workflow must fail with WorkflowFailedError wrapping CancelledFailure.
        await expect(handle.result()).rejects.toThrow(WorkflowFailedError)

        const desc = await handle.describe()
        expect(desc.status.name).toBe('CANCELLED')
        expect(projectionCancelled).toBe(true)
        expect(calls).toContain('cleanup')
      })
    } finally {
      await env.teardown()
    }
  })
})

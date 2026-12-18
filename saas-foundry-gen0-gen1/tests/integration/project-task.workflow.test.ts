import { describe, expect, it } from 'vitest'
import { createRequire } from 'node:module'
import { TestWorkflowEnvironment } from '@temporalio/testing'
import { Worker } from '@temporalio/worker'
import { projectTaskWorkflow as projectTaskWorkflowRef } from '../../apps/orchestrator/src/workflows/project-task.workflow.js'

const require = createRequire(import.meta.url)
const taskQueue = `saas-foundry-test-${process.pid}`
const workflowsPath = require.resolve(
  '../../apps/orchestrator/dist/workflows/project-task.workflow.js',
)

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
            return {
              id: 'task-1', organizationId: 'org-1', projectId: 'project-1',
              repositoryId: 'repo-1', repositoryFullName: 'example/repo',
              baseRef: 'main', baseSha: 'a'.repeat(40), title: 'Add a safe profile form',
              instruction: 'Implement a profile form with validation and tests.',
              acceptanceCriteria: ['form renders', 'validation works'], checkProfile: 'default',
            }
          },
          provisionWorkspace: async () => {
            calls.push('workspace')
            return { workspaceId: 'ws-1', directory: '/tmp/ws', runtimeBaseUrl: 'http://127.0.0.1:4096', imageDigest: 'sha256:test', baseSha: 'a'.repeat(40) }
          },
          runCodingAgent: async () => {
            calls.push('agent')
            return { agentRunId: 'run-1', status: 'completed', branchName: 'sf/task/task-1-profile', changedFiles: ['src/profile.tsx'], summary: 'implemented' }
          },
          runApprovedChecks: async () => {
            calls.push('checks')
            return { passed: true, checkRunIds: ['check-1'], artifactIds: ['artifact-1'], failures: [] }
          },
          publishBranchAndCreateDraftPr: async () => {
            calls.push('publish')
            return { commitSha: 'b'.repeat(40), branchName: 'sf/task/task-1-profile', pullRequestNumber: 1, pullRequestUrl: 'https://github.com/example/repo/pull/1', artifactIds: ['manifest-1'] }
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

  it('cancels mid-run: status CANCELLED, projection cancelled, cleanup called', async () => {
    const env = await TestWorkflowEnvironment.createLocal()
    const calls: string[] = []
    let projectionCancelled = false
    try {
      await Worker.create({
        connection: env.nativeConnection,
        taskQueue,
        workflowsPath,
        activities: {
          loadAndAuthorizeTask: async () => {
            calls.push('authorize')
            return {
              id: 'task-1', organizationId: 'org-1', projectId: 'project-1',
              repositoryId: 'repo-1', repositoryFullName: 'example/repo',
              baseRef: 'main', baseSha: 'a'.repeat(40), title: 'Add a safe profile form',
              instruction: 'Implement a profile form with validation and tests.',
              acceptanceCriteria: ['form renders', 'validation works'], checkProfile: 'default',
            }
          },
          provisionWorkspace: async () => {
            calls.push('workspace')
            return { workspaceId: 'ws-1', directory: '/tmp/ws', runtimeBaseUrl: 'http://127.0.0.1:4096', imageDigest: 'sha256:test', baseSha: 'a'.repeat(40) }
          },
          runCodingAgent: async () => {
            calls.push('agent')
            return { agentRunId: 'run-1', status: 'completed', branchName: 'sf/task/task-1-profile', changedFiles: ['src/profile.tsx'], summary: 'implemented' }
          },
          runApprovedChecks: async () => {
            calls.push('checks')
            return { passed: true, checkRunIds: ['check-1'], artifactIds: ['artifact-1'], failures: [] }
          },
          publishBranchAndCreateDraftPr: async () => {
            calls.push('publish')
            return { commitSha: 'b'.repeat(40), branchName: 'sf/task/task-1-profile', pullRequestNumber: 1, pullRequestUrl: 'https://github.com/example/repo/pull/1', artifactIds: ['manifest-1'] }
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

      const handle = await env.client.workflow.start(projectTaskWorkflowRef, {
        workflowId: 'project-task:test-cancel',
        taskQueue,
        args: [{ organizationId: 'org-1', projectId: 'project-1', taskId: 'task-1', requestedBy: 'user-1' }],
      })

      // Wait for workspace to be provisioned (workspaceId set for cleanup)
      for (let i = 0; i < 100; i++) {
        if (calls.includes('workspace')) break
        await new Promise((resolve) => setTimeout(resolve, 50))
      }

      // Cancel the workflow → CancellationError → nonCancellable cancelled-projection → cleanup
      await handle.cancel()

      // Wait for cancellation to complete (avoid hanging on handle.result())
      let status = ''
      for (let i = 0; i < 400; i++) {
        const description = await handle.describe()
        status = description.status.name
        if (status === 'CANCELLED' || status === 'COMPLETED' || status === 'FAILED') break
        await new Promise((resolve) => setTimeout(resolve, 50))
      }

      expect(status).toBe('CANCELLED')
      expect(projectionCancelled).toBe(true)
      expect(calls).toContain('cleanup')
    } finally {
      await env.teardown()
    }
  })
})

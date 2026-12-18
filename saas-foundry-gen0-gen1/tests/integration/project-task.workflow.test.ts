import { describe, expect, it } from 'vitest'
import { createRequire } from 'node:module'
import { TestWorkflowEnvironment } from '@temporalio/testing'
import { Worker } from '@temporalio/worker'
import { projectTaskWorkflow } from '../../apps/orchestrator/src/workflows/project-task.workflow.js'

// createRequire establishes ESM/CJS interop for Temporal SDK modules in vitest.
void createRequire(import.meta.url)

const taskQueue = `saas-foundry-test-${process.pid}`

describe('ProjectTaskWorkflow', () => {
  it('runs authorize -> workspace -> agent -> checks -> draft PR and returns completed', async () => {
    const env = await TestWorkflowEnvironment.createLocal()
    const calls: string[] = []
    try {
      const worker = await Worker.create({
        connection: env.nativeConnection,
        taskQueue,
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

      const result = await worker.runUntil(env.client.workflow.execute(projectTaskWorkflow, {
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
})

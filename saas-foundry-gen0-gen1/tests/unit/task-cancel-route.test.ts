import { describe, expect, it } from 'vitest'
import { registerTaskRoutes } from '../../apps/api/src/routes/tasks.js'

type FastifyApp = Parameters<typeof registerTaskRoutes>[0]
type TaskRouteDeps = Parameters<typeof registerTaskRoutes>[1]

interface FakeRequest {
  user: { userId: string; organizationId: string }
  params: { taskId: string }
  id: string
}

interface FakeReply {
  statusCode: number
  body: unknown
  code(status: number): FakeReply
  send(body?: unknown): FakeReply
}

interface CapturedRoute {
  url: string
  options: { preHandler?: unknown[] }
  handler: (request: FakeRequest, reply: FakeReply) => Promise<unknown>
}

function createReply(): FakeReply {
  const reply: FakeReply = {
    statusCode: 200,
    body: undefined,
    code(status) {
      this.statusCode = status
      return this
    },
    send(body) {
      this.body = body
      return this
    },
  }
  return reply
}

async function setup(deps: TaskRouteDeps) {
  const routes: CapturedRoute[] = []
  const app = {
    authenticate: async () => undefined,
    post(url: string, options: CapturedRoute['options'], handler: CapturedRoute['handler']) {
      routes.push({ url, options, handler })
    },
  } as unknown as FastifyApp
  await registerTaskRoutes(app, deps)
  const route = routes.find((candidate) => candidate.url === '/v1/tasks/:taskId/cancel')
  if (!route) throw new Error('cancel route was not registered')
  return { route }
}

describe('POST /v1/tasks/:taskId/cancel', () => {
  const taskId = '00000000-0000-4000-8000-000000000001'

  it('CAS-sets cancel_requested before requesting workflow cancellation', async () => {
    const order: string[] = []
    const { route } = await setup({
      taskService: {
        createTaskAndOutbox: async () => {
          throw new Error('not used')
        },
        requestTaskCancellation: async ({ auth, taskId: requestedTaskId }) => {
          expect(auth).toEqual({ userId: 'user-1', organizationId: 'org-1' })
          order.push(`cas:${requestedTaskId}`)
          return { workflowId: `project-task:${requestedTaskId}` }
        },
      },
      requestWorkflowCancellation: async (workflowId) => {
        order.push(`cancel:${workflowId}`)
      },
    })

    const reply = createReply()
    await route.handler(
      { user: { userId: 'user-1', organizationId: 'org-1' }, params: { taskId }, id: 'req-1' },
      reply,
    )

    expect(reply.statusCode).toBe(202)
    expect(order).toEqual([`cas:${taskId}`, `cancel:project-task:${taskId}`])
  })

  it('returns 409 and does not cancel the workflow when the CAS does not match', async () => {
    const order: string[] = []
    const { route } = await setup({
      taskService: {
        createTaskAndOutbox: async () => {
          throw new Error('not used')
        },
        requestTaskCancellation: async () => null,
      },
      requestWorkflowCancellation: async (workflowId) => {
        order.push(`cancel:${workflowId}`)
      },
    })

    const reply = createReply()
    await route.handler(
      { user: { userId: 'user-1', organizationId: 'org-1' }, params: { taskId }, id: 'req-1' },
      reply,
    )

    expect(reply.statusCode).toBe(409)
    expect(reply.body).toMatchObject({ code: 'TASK_NOT_CANCELLABLE', requestId: 'req-1' })
    expect(order).toEqual([])
  })
})

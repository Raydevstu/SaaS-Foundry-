import type { FastifyInstance, preHandlerHookHandler } from 'fastify'
import Type from 'typebox'
import { CreateTaskBody } from '@sf/contracts'

type CreateTaskBodyType = Type.Static<typeof CreateTaskBody>
interface AuthContext {
  userId: string;
  organizationId: string;
}

declare module 'fastify' {
  interface FastifyInstance { authenticate: preHandlerHookHandler; }
  interface FastifyRequest { user: AuthContext; }
}

interface TaskService {
  createTaskAndOutbox(input: {
    auth: AuthContext;
    projectId: string;
    idempotencyKey?: string;
    body: CreateTaskBodyType;
  }): Promise<{ taskId: string; workflowId: string }>;
  /**
   * Atomically compare-and-set a task from an active state to
   * `cancel_requested` and return its workflow id. Returns null without
   * changing state when the task is not active or is not visible to the caller.
   */
  requestTaskCancellation(input: {
    auth: AuthContext;
    taskId: string;
  }): Promise<{ workflowId: string } | null>;
}

export interface TaskRouteDeps {
  taskService: TaskService;
  requestWorkflowCancellation: (workflowId: string) => Promise<void>;
}

export async function registerTaskRoutes(app: FastifyInstance, deps: TaskRouteDeps) {
  app.post<{ Params: { projectId: string }; Body: CreateTaskBodyType }>(
    '/v1/projects/:projectId/tasks',
    {
      schema: {
        params: Type.Object({ projectId: Type.String({ format: 'uuid' }) }),
        body: CreateTaskBody,
        response: { 202: Type.Object({ taskId: Type.String({ format: 'uuid' }), workflowId: Type.String(), status: Type.Literal('queued') }) },
      },
      preHandler: [app.authenticate],
    },
    async (request, reply) => {
      const idempotencyHeader = request.headers['idempotency-key']
      const idempotencyKey = Array.isArray(idempotencyHeader) ? idempotencyHeader[0] : idempotencyHeader
      const created = await deps.taskService.createTaskAndOutbox({
        auth: request.user,
        projectId: request.params.projectId,
        idempotencyKey,
        body: request.body,
      })
      return reply.code(202).send({ ...created, status: 'queued' as const })
    },
  )

  app.post<{ Params: { taskId: string } }>(
    '/v1/tasks/:taskId/cancel',
    {
      schema: {
        params: Type.Object({ taskId: Type.String({ format: 'uuid' }) }),
      },
      preHandler: [app.authenticate],
    },
    async (request, reply) => {
      // CAS active -> cancel_requested before requesting server-side
      // cancellation; the workflow's cancelled branch projects
      // cancel_requested -> cancelled using compare-and-set.
      const cancellation = await deps.taskService.requestTaskCancellation({
        auth: request.user,
        taskId: request.params.taskId,
      })
      if (!cancellation) {
        return reply.code(409).send({
          code: 'TASK_NOT_CANCELLABLE',
          message: 'Task is not in a cancellable state',
          requestId: request.id,
        })
      }
      await deps.requestWorkflowCancellation(cancellation.workflowId)
      return reply.code(202).send()
    },
  )
}

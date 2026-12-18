import type { FastifyInstance, preHandlerHookHandler } from "fastify";
import { Type, type Static } from "typebox";
import { CreateTaskBody } from "../../../../packages/contracts/src/index.js";

type CreateTaskBodyType = Static<typeof CreateTaskBody>;
interface AuthContext {
  userId: string;
  organizationId: string;
}

declare module "fastify" {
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
}

export async function registerTaskRoutes(app: FastifyInstance, deps: { taskService: TaskService }) {
  app.post<{ Params: { projectId: string }; Body: CreateTaskBodyType }>(
    "/v1/projects/:projectId/tasks",
    {
      schema: {
        params: Type.Object({ projectId: Type.String({ format: "uuid" }) }),
        body: CreateTaskBody,
        response: { 202: Type.Object({ taskId: Type.String({ format: "uuid" }), workflowId: Type.String(), status: Type.Literal("queued") }) },
      },
      preHandler: [app.authenticate],
    },
    async (request, reply) => {
      const idempotencyHeader = request.headers["idempotency-key"];
      const idempotencyKey = Array.isArray(idempotencyHeader) ? idempotencyHeader[0] : idempotencyHeader;
      const created = await deps.taskService.createTaskAndOutbox({
        auth: request.user,
        projectId: request.params.projectId,
        idempotencyKey,
        body: request.body,
      });
      return reply.code(202).send({ ...created, status: "queued" as const });
    },
  );
}

import { Static, Type } from "typebox";

export const Uuid = Type.String({ format: "uuid" });
export const CreateProjectBody = Type.Object({
  name: Type.String({ minLength: 2, maxLength: 120 }),
  key: Type.String({ pattern: "^[a-z][a-z0-9-]{1,30}$" }),
  description: Type.Optional(Type.String({ maxLength: 4000 })),
}, { additionalProperties: false });
export type CreateProjectBody = Static<typeof CreateProjectBody>;

export const CreateTaskBody = Type.Object({
  title: Type.String({ minLength: 3, maxLength: 160 }),
  instruction: Type.String({ minLength: 20, maxLength: 20000 }),
  repositoryId: Uuid,
  baseRef: Type.Optional(Type.String({ maxLength: 255 })),
  acceptanceCriteria: Type.Array(Type.String({ minLength: 3, maxLength: 1000 }), { minItems: 1, maxItems: 30 }),
  checkProfile: Type.Optional(Type.Union([
    Type.Literal("default"), Type.Literal("frontend"), Type.Literal("backend"), Type.Literal("docs"),
  ])),
}, { additionalProperties: false });
export type CreateTaskBody = Static<typeof CreateTaskBody>;

export const TaskAccepted = Type.Object({
  taskId: Uuid,
  workflowId: Type.String(),
  status: Type.Literal("queued"),
});
export type TaskAccepted = Static<typeof TaskAccepted>;

export const ApiError = Type.Object({
  code: Type.String(),
  message: Type.String(),
  requestId: Type.String(),
  details: Type.Optional(Type.Record(Type.String(), Type.Unknown())),
});
export type ApiError = Static<typeof ApiError>;

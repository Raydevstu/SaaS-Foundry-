import type { Client } from "@temporalio/client";

export interface OutboxRecord {
  id: string;
  eventType: "project_task.requested";
  organizationId: string;
  projectId: string;
  taskId: string;
  requestedBy: string;
}

export interface OutboxRepository {
  claimBatch(limit: number): Promise<OutboxRecord[]>; // SELECT ... FOR UPDATE SKIP LOCKED
  markPublished(id: string, workflowId: string): Promise<void>;
  markRetryableFailure(id: string, safeCode: string): Promise<void>;
}

export async function dispatchOutboxBatch(client: Client, repo: OutboxRepository, limit = 25) {
  const records = await repo.claimBatch(limit);
  for (const record of records) {
    const workflowId = `project-task:${record.taskId}`;
    try {
      await client.workflow.start("projectTaskWorkflow", {
        taskQueue: process.env.TEMPORAL_TASK_QUEUE ?? "saas-foundry-agent-execution",
        workflowId,
        args: [{
          organizationId: record.organizationId,
          projectId: record.projectId,
          taskId: record.taskId,
          requestedBy: record.requestedBy,
        }],
      });
      await repo.markPublished(record.id, workflowId);
    } catch (error) {
      const name = error instanceof Error ? error.name : "";
      if (name.includes("WorkflowExecutionAlreadyStarted")) {
        await repo.markPublished(record.id, workflowId);
      } else {
        await repo.markRetryableFailure(record.id, "TEMPORAL_START_FAILED");
      }
    }
  }
  return { claimed: records.length };
}

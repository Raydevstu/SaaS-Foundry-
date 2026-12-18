import { Client, Connection } from '@temporalio/client'

export async function createTemporalClient() {
  const address = process.env.TEMPORAL_ADDRESS
  const namespace = process.env.TEMPORAL_NAMESPACE ?? 'default'
  if (!address) throw new Error('TEMPORAL_ADDRESS is required')
  const connection = await Connection.connect({ address })
  const client = new Client({ connection, namespace })
  return { connection, client }
}

export async function startProjectTaskWorkflow(input: {
  taskId: string;
  organizationId: string;
  projectId: string;
  requestedBy: string;
}) {
  const { client } = await createTemporalClient()
  const workflowId = `project-task:${input.taskId}`
  try {
    await client.workflow.start('projectTaskWorkflow', {
      taskQueue: process.env.TEMPORAL_TASK_QUEUE ?? 'saas-foundry-agent-execution',
      workflowId,
      args: [input],
    })
  } catch (error) {
    // Workflow start may be retried after the Temporal start succeeded but before
    // the transactional outbox row was marked published. Reconcile by workflow ID.
    const name = error instanceof Error ? error.name : ''
    if (!name.includes('WorkflowExecutionAlreadyStarted')) throw error
  }
  return { workflowId }
}

export async function requestProjectTaskCancellation(workflowId: string) {
  const { client } = await createTemporalClient()
  const handle = client.workflow.getHandle(workflowId)
  // Request server-side cancellation. Temporal only records a workflow as
  // CANCELLED when it receives a cancellation request (this sets the SDK's
  // internal `cancelled` flag); an internal signal/scope cancel alone is
  // recorded as FAILED. Callers must first compare-and-set the task
  // projection from an active state to `cancel_requested` (API cancel route)
  // because the workflow's cancelled branch projects `cancel_requested` to
  // `cancelled`. Root-scope cancellation propagates to the workflow's
  // CancellationScope pipeline, which updates the projection and cleans up
  // under nonCancellable before rethrowing CancelledFailure.
  await handle.cancel()
}

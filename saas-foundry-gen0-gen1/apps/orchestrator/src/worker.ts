import { createRequire } from 'node:module'
import { NativeConnection, Worker } from '@temporalio/worker'
import * as activities from './activities.js'

const createRequireFunc = createRequire(import.meta.url)

async function main() {
  const address = process.env.TEMPORAL_ADDRESS ?? '127.0.0.1:7233'
  const namespace = process.env.TEMPORAL_NAMESPACE ?? 'default'
  const taskQueue = process.env.TEMPORAL_TASK_QUEUE ?? 'saas-foundry-agent-execution'
  const connection = await NativeConnection.connect({ address })
  const worker = await Worker.create({
    connection,
    namespace,
    taskQueue,
    workflowsPath: createRequireFunc.resolve('./workflows/project-task.workflow.js'),
    activities,
  })
  await worker.run()
}

main().catch((error) => {
  // Use structured logging in the production worker entrypoint.
  process.stderr.write(`${error instanceof Error ? error.stack : String(error)}\n`)
  process.exitCode = 1
})

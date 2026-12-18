export const taskTransitions = {
  queued: ["authorizing", "failed", "cancel_requested", "cancelled"],
  authorizing: ["provisioning", "blocked", "failed", "cancel_requested", "cancelled"],
  provisioning: ["running", "blocked", "failed", "cancel_requested", "cancelled"],
  running: ["checking", "blocked", "failed", "cancel_requested", "cancelled"],
  checking: ["publishing", "blocked", "failed", "cancel_requested", "cancelled"],
  publishing: ["completed", "blocked", "failed", "cancel_requested", "cancelled"],
  pr_opened: ["completed", "failed"],
  blocked: ["queued", "failed", "cancelled"],
  cancel_requested: ["cancelled", "failed"],
  completed: [], failed: [], cancelled: [],
} as const;

export type TaskStatus = keyof typeof taskTransitions;
export function canTransitionTask(from: TaskStatus, to: TaskStatus): boolean {
  return (taskTransitions[from] as readonly string[]).includes(to);
}
export function assertTaskTransition(from: TaskStatus, to: TaskStatus): void {
  if (!canTransitionTask(from, to)) throw new Error(`INVALID_TRANSITION:${from}->${to}`);
}

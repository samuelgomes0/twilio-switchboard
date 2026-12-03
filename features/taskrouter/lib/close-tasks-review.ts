import type {
  CloseTaskAssignmentStatus,
  CloseTasksByQueueReview,
  CloseTasksByQueueScope,
} from "@/features/taskrouter/types"
import { isOperationReview } from "@/lib/operation-review"

export const CLOSE_TASK_MESSAGE_LIMIT = 1600

const ASSIGNMENT_STATUSES: Record<
  CloseTasksByQueueScope,
  readonly CloseTaskAssignmentStatus[]
> = {
  waiting: ["pending", "reserved"],
  assigned: ["assigned"],
  both: ["pending", "reserved", "assigned"],
}

export function closeTaskStatuses(scope: CloseTasksByQueueScope) {
  return ASSIGNMENT_STATUSES[scope]
}

export function canCloseTask(
  status: unknown,
  scope: CloseTasksByQueueScope
): status is CloseTaskAssignmentStatus {
  return closeTaskStatuses(scope).some((allowed) => allowed === status)
}

export function isCloseTasksByQueueReview(
  value: unknown
): value is CloseTasksByQueueReview {
  return (
    isOperationReview(value, "WT") &&
    value.targets.every(
      (target) =>
        "assignmentStatus" in target &&
        canCloseTask(target.assignmentStatus, "both")
    )
  )
}

export interface AssignWorkersInput {
  workspaceSid: string
  skill: string
  level?: number | null
  emails: string[]
}

export interface TaskData {
  sid: string
  workspaceSid: string
  workflowSid: string | null
  workflowFriendlyName: string | null
  taskQueueSid: string | null
  taskQueueFriendlyName: string | null
  assignmentStatus: string
  reason: string | null
  priority: number
  age: number
  attributes: string
  dateCreated: string | null
  dateUpdated: string | null
  taskChannelUniqueName: string | null
}

export type SearchTaskResult = TaskData & {
  channel: "whatsapp" | "voice" | "unknown"
}

export interface WorkerData {
  sid: string
  workspaceSid: string
  friendlyName: string
  activitySid: string
  activityName: string
  available: boolean
  attributes: string
  dateCreated: string | null
  dateUpdated: string | null
  dateStatusChanged: string | null
}
export interface UpdateWorkerFeatureInput {
  workspaceSid: string
  workerSids: string[]
  feature: string
  enabled: boolean
  accountSid?: string
  authToken?: string
}

export interface WorkspaceSummary {
  sid: string
  friendlyName: string
}

export interface WorkspaceListResult {
  workspaces: WorkspaceSummary[]
  nextPageToken: string | null
}

export interface TaskQueueListResult {
  queues: { sid: string; friendlyName: string }[]
  nextPageToken: string | null
}

export interface WorkerListResult {
  workers: {
    sid: string
    friendlyName: string
    activityName: string
    /** Text attributes (e.g. full name) so the picker finds Workers like the Console does. */
    aliases?: string[]
  }[]
  nextPageToken: string | null
}

export type CloseTasksByQueueScope = "waiting" | "assigned" | "both"
export type CloseTaskAssignmentStatus = "pending" | "reserved" | "assigned"

export interface CloseTasksByQueueTarget {
  id: string
  relatedId: string | null
  assignmentStatus: CloseTaskAssignmentStatus
}

export interface CloseTasksByQueueReview {
  generatedAt: number
  targets: CloseTasksByQueueTarget[]
  partial: boolean
}

export interface CloseTasksByQueueInput {
  workspaceSid: string
  queueSid: string
  scope: CloseTasksByQueueScope
  message?: string
}

export interface CloseTasksByQueueResult {
  id: string
  status: "success" | "skipped" | "error"
  messageStatus: "not_requested" | "not_sent" | "sent" | "failed"
  reason?:
    | "changed"
    | "missing_conversation"
    | "message_failed"
    | "conversation_close_failed"
    | "read_failed"
    | "close_failed"
}

export interface CloseTasksByQueueTotals {
  totalClosed: number
  totalSkipped: number
  totalErrors: number
  totalMessagesSent: number
}

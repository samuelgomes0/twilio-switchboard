import type { WorkspaceSummary } from "@/features/taskrouter/types"

export function isWorkspaceSummary(value: unknown): value is WorkspaceSummary {
  if (typeof value !== "object" || value === null || Array.isArray(value))
    return false
  const record = value as Record<string, unknown>
  return (
    typeof record.sid === "string" &&
    /^WS[a-f0-9]{32}$/i.test(record.sid) &&
    typeof record.friendlyName === "string" &&
    record.friendlyName.length <= 256
  )
}

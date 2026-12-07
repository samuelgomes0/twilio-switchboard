import type { WorkerListResult } from "@/features/taskrouter/types"
import type { getTwilioClient } from "@/lib/twilio-client"

const MAX_ALIAS_LENGTH = 100
const MAX_ALIASES = 10

function readAliases(raw: string, friendlyName: string) {
  try {
    const attributes: unknown = JSON.parse(raw)
    if (typeof attributes !== "object" || attributes === null) return []
    return [
      ...new Set(
        Object.values(attributes).filter(
          (value): value is string =>
            typeof value === "string" &&
            value.trim() !== "" &&
            value.length <= MAX_ALIAS_LENGTH &&
            value !== friendlyName
        )
      ),
    ].slice(0, MAX_ALIASES)
  } catch {
    return []
  }
}

export async function listWorkers(
  client: ReturnType<typeof getTwilioClient>,
  workspaceSid: string,
  pageToken?: string
): Promise<WorkerListResult> {
  const page = await client.taskrouter.v1
    .workspaces(workspaceSid)
    .workers.page({
      pageSize: 50,
      ...(pageToken ? { pageToken } : {}),
    })
  return {
    workers: page.instances.map(
      ({ sid, friendlyName, activityName, attributes }) => ({
        sid,
        friendlyName,
        activityName,
        aliases: readAliases(attributes, friendlyName),
      })
    ),
    nextPageToken: page.nextPageUrl
      ? new URL(
          page.nextPageUrl,
          "https://taskrouter.twilio.com"
        ).searchParams.get("PageToken")
      : null,
  }
}

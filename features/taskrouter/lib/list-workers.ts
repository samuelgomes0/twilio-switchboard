import type { WorkerListResult } from "@/features/taskrouter/types"
import type { getTwilioClient } from "@/lib/twilio-client"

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
    workers: page.instances.map(({ sid, friendlyName, activityName }) => ({
      sid,
      friendlyName,
      activityName,
    })),
    nextPageToken: page.nextPageUrl
      ? new URL(
          page.nextPageUrl,
          "https://taskrouter.twilio.com"
        ).searchParams.get("PageToken")
      : null,
  }
}

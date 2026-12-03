import type { TaskQueueListResult } from "@/features/taskrouter/types"
import type { getTwilioClient } from "@/lib/twilio-client"

export async function listTaskQueues(
  client: ReturnType<typeof getTwilioClient>,
  workspaceSid: string,
  pageToken?: string
): Promise<TaskQueueListResult> {
  const page = await client.taskrouter.v1
    .workspaces(workspaceSid)
    .taskQueues.page({
      pageSize: 50,
      ...(pageToken ? { pageToken } : {}),
    })
  return {
    queues: page.instances.map(({ sid, friendlyName }) => ({
      sid,
      friendlyName,
    })),
    nextPageToken: page.nextPageUrl
      ? new URL(
          page.nextPageUrl,
          "https://taskrouter.twilio.com"
        ).searchParams.get("PageToken")
      : null,
  }
}

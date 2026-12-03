import { listTaskQueues } from "@/features/taskrouter/lib/task-queues"
import {
  isTwilioSid,
  parseTwilioCredentials,
  readJsonObject,
} from "@/lib/request-validation"
import { strings } from "@/lib/strings"
import { getTwilioClient } from "@/lib/twilio-client"

export async function POST(request: Request) {
  const body = await readJsonObject(request)
  if (!body) {
    return Response.json(
      { error: strings.common.validation.invalidBody },
      { status: 400 }
    )
  }
  const credentials = parseTwilioCredentials(body)
  if (!credentials) {
    return Response.json(
      { error: strings.common.validation.invalidCredentials },
      { status: 400 }
    )
  }
  const { workspaceSid, pageToken } = body
  if (typeof workspaceSid !== "string" || !isTwilioSid(workspaceSid, "WS")) {
    return Response.json(
      { error: strings.common.validation.invalidWorkspaceSid },
      { status: 400 }
    )
  }
  if (
    pageToken !== undefined &&
    (typeof pageToken !== "string" || !pageToken || pageToken.length > 2048)
  ) {
    return Response.json(
      { error: strings.common.validation.invalidPageToken },
      { status: 400 }
    )
  }

  try {
    const client = getTwilioClient(
      credentials.accountSid,
      credentials.authToken
    )
    request.signal.throwIfAborted()
    return Response.json(await listTaskQueues(client, workspaceSid, pageToken))
  } catch {
    return Response.json(
      { error: strings.taskrouter.closeTasksByQueueServer.queuesFailed },
      { status: 500 }
    )
  }
}

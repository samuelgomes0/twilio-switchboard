import {
  closeTasksByQueue,
  previewCloseTasksByQueue,
} from "@/features/taskrouter/lib/close-tasks-by-queue"
import {
  canCloseTask,
  CLOSE_TASK_MESSAGE_LIMIT,
  isCloseTasksByQueueReview,
} from "@/features/taskrouter/lib/close-tasks-review"
import type { CloseTasksByQueueInput } from "@/features/taskrouter/types"
import {
  isTwilioSid,
  parseTwilioCredentials,
  readJsonObject,
} from "@/lib/request-validation"
import { sseEvent } from "@/lib/sse-event"
import { createSseResponse } from "@/lib/sse-response"
import { strings } from "@/lib/strings"
import { getTwilioClient } from "@/lib/twilio-client"

export async function POST(request: Request) {
  const labels = strings.taskrouter.closeTasksByQueueServer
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
  const { workspaceSid, queueSid, scope, message, previewOnly, review } = body
  if (typeof workspaceSid !== "string" || !isTwilioSid(workspaceSid, "WS")) {
    return Response.json(
      { error: strings.common.validation.invalidWorkspaceSid },
      { status: 400 }
    )
  }
  if (typeof queueSid !== "string" || !isTwilioSid(queueSid, "WQ")) {
    return Response.json({ error: labels.invalidQueue }, { status: 400 })
  }
  if (scope !== "waiting" && scope !== "assigned" && scope !== "both") {
    return Response.json({ error: labels.invalidScope }, { status: 400 })
  }
  if (
    message !== undefined &&
    (typeof message !== "string" || message.length > CLOSE_TASK_MESSAGE_LIMIT)
  ) {
    return Response.json({ error: labels.invalidMessage }, { status: 400 })
  }
  if (previewOnly !== undefined && typeof previewOnly !== "boolean") {
    return Response.json(
      { error: strings.operationReview.invalid },
      { status: 400 }
    )
  }

  const input: CloseTasksByQueueInput = {
    workspaceSid,
    queueSid,
    scope,
    message: message?.trim(),
  }
  if (previewOnly === true) {
    if (review !== undefined) {
      return Response.json(
        { error: strings.operationReview.invalid },
        { status: 400 }
      )
    }
    try {
      const client = getTwilioClient(
        credentials.accountSid,
        credentials.authToken
      )
      return Response.json(
        await previewCloseTasksByQueue(input, client, request.signal)
      )
    } catch {
      return Response.json(
        { error: strings.operationReview.failed },
        { status: 500 }
      )
    }
  }

  if (
    !isCloseTasksByQueueReview(review) ||
    review.targets.length === 0 ||
    review.targets.some(
      (target) => !canCloseTask(target.assignmentStatus, scope)
    )
  ) {
    return Response.json(
      { error: strings.operationReview.invalid },
      { status: 400 }
    )
  }
  let client: ReturnType<typeof getTwilioClient>
  try {
    client = getTwilioClient(credentials.accountSid, credentials.authToken)
  } catch {
    return Response.json(
      { error: strings.common.unexpectedError },
      { status: 500 }
    )
  }
  return createSseResponse(
    request,
    strings.common.unexpectedError,
    async (emit, signal) => {
      const totals = await closeTasksByQueue(
        input,
        review,
        client,
        emit,
        signal
      )
      emit(
        sseEvent(
          totals.totalErrors || totals.totalSkipped ? "warning" : "success",
          labels.done,
          {
            done: true,
            ...totals,
          }
        )
      )
    }
  )
}

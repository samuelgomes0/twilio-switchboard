import {
  canCloseTask,
  closeTaskStatuses,
} from "@/features/taskrouter/lib/close-tasks-review"
import type {
  CloseTasksByQueueInput,
  CloseTasksByQueueResult,
  CloseTasksByQueueReview,
  CloseTasksByQueueTarget,
  CloseTasksByQueueTotals,
} from "@/features/taskrouter/types"
import { fromTwilioError } from "@/lib/errors"
import { REVIEW_LIMIT } from "@/lib/operation-review"
import { isRecord } from "@/lib/request-validation"
import { sseEvent } from "@/lib/sse-event"
import { strings } from "@/lib/strings"
import type { getTwilioClient } from "@/lib/twilio-client"

function explicitConversation(attributes: string) {
  let value: unknown
  try {
    value = JSON.parse(attributes)
  } catch {
    return null
  }
  if (!isRecord(value)) return null

  const links = new Set<string>()
  for (const candidate of [
    value.conversationSid,
    value.conversation_id,
    value.channelSid,
  ]) {
    if (typeof candidate === "string" && /^CH[0-9a-f]{32}$/i.test(candidate)) {
      links.add(`CH${candidate.slice(2).toLowerCase()}`)
    }
  }
  if (links.size !== 1) return null
  const serviceSid = value.chatServiceSid
  return {
    sid: [...links][0],
    serviceSid:
      typeof serviceSid === "string" && /^IS[0-9a-f]{32}$/i.test(serviceSid)
        ? `IS${serviceSid.slice(2).toLowerCase()}`
        : null,
  }
}

// Twilio 50377: the Conversation is already in its final closed state.
function isConversationClosedError(error: unknown) {
  return isRecord(error) && error.status === 400 && error.code === 50377
}

// Assigned Tasks move to wrapping so the Worker can finish; waiting Tasks are canceled.
function closedStatus(target: CloseTasksByQueueTarget) {
  return target.assignmentStatus === "assigned" ? "wrapping" : "canceled"
}

// Closing the Conversation can already move the Task to its final state (Flex reacts to it).
function alreadyClosed(status: unknown, target: CloseTasksByQueueTarget) {
  return target.assignmentStatus === "assigned"
    ? status === "wrapping" || status === "completed"
    : status === "canceled"
}

export async function previewCloseTasksByQueue(
  input: CloseTasksByQueueInput,
  client: ReturnType<typeof getTwilioClient>,
  signal: AbortSignal
): Promise<CloseTasksByQueueReview> {
  const tasks = client.taskrouter.v1.workspaces(input.workspaceSid).tasks
  const targets = new Map<string, CloseTasksByQueueTarget>()
  signal.throwIfAborted()
  let page: Pick<
    Awaited<ReturnType<typeof tasks.page>>,
    "instances" | "nextPage"
  > = await tasks.page({
    taskQueueSid: input.queueSid,
    assignmentStatus: [...closeTaskStatuses(input.scope)],
    pageSize: 50,
  })
  while (true) {
    signal.throwIfAborted()
    for (const task of page.instances) {
      if (
        task.taskQueueSid !== input.queueSid ||
        !canCloseTask(task.assignmentStatus, input.scope) ||
        targets.has(task.sid)
      )
        continue
      if (targets.size === REVIEW_LIMIT) {
        return {
          generatedAt: Date.now(),
          targets: [...targets.values()],
          partial: true,
        }
      }
      targets.set(task.sid, {
        id: task.sid,
        relatedId: explicitConversation(task.attributes)?.sid ?? null,
        assignmentStatus: task.assignmentStatus,
      })
    }
    const nextPage = page.nextPage()
    if (!nextPage) break
    page = await nextPage
  }
  return {
    generatedAt: Date.now(),
    targets: [...targets.values()],
    partial: false,
  }
}

export async function closeTasksByQueue(
  input: CloseTasksByQueueInput,
  review: CloseTasksByQueueReview,
  client: ReturnType<typeof getTwilioClient>,
  emit: (event: string) => void,
  signal: AbortSignal
): Promise<CloseTasksByQueueTotals> {
  const labels = strings.taskrouter.closeTasksByQueueServer
  const tasks = client.taskrouter.v1.workspaces(input.workspaceSid).tasks
  const messages = new Map<string, "sent" | "failed" | "unavailable">()
  const conversationsClosed = new Map<string, "closed" | "failed">()
  const totals: CloseTasksByQueueTotals = {
    totalClosed: 0,
    totalSkipped: 0,
    totalErrors: 0,
    totalMessagesSent: 0,
  }

  async function closeTarget(
    target: CloseTasksByQueueTarget
  ): Promise<CloseTasksByQueueResult> {
    const id = target.id
    const taskResource = tasks(id)
    let messageStatus: CloseTasksByQueueResult["messageStatus"] = input.message
      ? "not_sent"
      : "not_requested"
    let failure:
      | "read_failed"
      | "message_failed"
      | "conversation_close_failed"
      | "close_failed" = "read_failed"

    try {
      let current = await taskResource.fetchWithHttpInfo()
      signal.throwIfAborted()
      const matchesReview = () =>
        current.body.sid === id &&
        current.body.taskQueueSid === input.queueSid &&
        current.body.assignmentStatus === target.assignmentStatus &&
        canCloseTask(current.body.assignmentStatus, input.scope)
      if (!matchesReview()) {
        return { id, status: "skipped", messageStatus, reason: "changed" }
      }
      if (!current.headers.etag) {
        return { id, status: "error", messageStatus, reason: "read_failed" }
      }

      const conversation = explicitConversation(current.body.attributes)
      if (input.message && !conversation) {
        return {
          id,
          status: "error",
          messageStatus,
          reason: "missing_conversation",
        }
      }
      if ((conversation?.sid ?? null) !== target.relatedId) {
        return { id, status: "skipped", messageStatus, reason: "changed" }
      }

      if (conversation) {
        const { sid, serviceSid } = conversation
        const conversations = client.conversations.v1
        // The SDK context types differ per route, so each call branches on the service.
        const sendMessage = (body: string) =>
          serviceSid
            ? conversations
                .services(serviceSid)
                .conversations(sid)
                .messages.create({ body })
            : conversations.conversations(sid).messages.create({ body })
        const closeConversation = () =>
          serviceSid
            ? conversations
                .services(serviceSid)
                .conversations(sid)
                .update({ state: "closed" })
            : conversations.conversations(sid).update({ state: "closed" })
        let wrote = false

        if (input.message) {
          const previous = messages.get(sid)
          if (previous === "failed") {
            return {
              id,
              status: "error",
              messageStatus: "failed",
              reason: "message_failed",
            }
          }
          if (previous === "sent") {
            messageStatus = "sent"
          } else if (previous !== "unavailable") {
            failure = "message_failed"
            messages.set(sid, "failed")
            try {
              await sendMessage(input.message)
              messages.set(sid, "sent")
              messageStatus = "sent"
              totals.totalMessagesSent++
              wrote = true
              signal.throwIfAborted()
              emit(sseEvent("info", labels.messageSent(id)))
            } catch (error) {
              signal.throwIfAborted()
              if (!isConversationClosedError(error)) throw error
              // Nobody can receive a message here, and the Task is only an orphan to clean up.
              messages.set(sid, "unavailable")
              conversationsClosed.set(sid, "closed")
              emit(sseEvent("warning", labels.conversationAlreadyClosed(id)))
            }
          }
        }

        // The customer-facing Conversation closes once, after the message and before the Task.
        const closedBefore = conversationsClosed.get(sid)
        if (closedBefore === "failed") {
          return {
            id,
            status: "error",
            messageStatus,
            reason: "conversation_close_failed",
          }
        }
        if (!closedBefore) {
          failure = "conversation_close_failed"
          conversationsClosed.set(sid, "failed")
          try {
            await closeConversation()
            wrote = true
            emit(sseEvent("info", labels.conversationClosed(id)))
          } catch (error) {
            signal.throwIfAborted()
            if (!isConversationClosedError(error)) throw error
          }
          conversationsClosed.set(sid, "closed")
          signal.throwIfAborted()
        }

        if (wrote) {
          // Flex may react to the Conversation closing, so reread before guarding the update.
          failure = "read_failed"
          current = await taskResource.fetchWithHttpInfo()
          signal.throwIfAborted()
          const refreshed = explicitConversation(current.body.attributes)
          if (
            refreshed?.sid !== sid ||
            refreshed.serviceSid !== serviceSid ||
            current.body.sid !== id ||
            current.body.taskQueueSid !== input.queueSid
          ) {
            return { id, status: "skipped", messageStatus, reason: "changed" }
          }
          if (alreadyClosed(current.body.assignmentStatus, target)) {
            return { id, status: "success", messageStatus }
          }
          if (!matchesReview()) {
            return { id, status: "skipped", messageStatus, reason: "changed" }
          }
          if (!current.headers.etag) {
            return { id, status: "error", messageStatus, reason: "read_failed" }
          }
        }
      }

      failure = "close_failed"
      await taskResource.update({
        assignmentStatus: closedStatus(target),
        ifMatch: current.headers.etag,
        reason: labels.taskCloseReason,
      })
      return { id, status: "success", messageStatus }
    } catch (error) {
      signal.throwIfAborted()
      if (failure === "message_failed") {
        messageStatus = "failed"
        fromTwilioError(error, "taskrouter.close-tasks-by-queue.message")
      }
      if (
        failure === "close_failed" &&
        isRecord(error) &&
        error.status === 412
      ) {
        return { id, status: "skipped", messageStatus, reason: "changed" }
      }
      return { id, status: "error", messageStatus, reason: failure }
    }
  }

  for (const [index, target] of review.targets.entries()) {
    signal.throwIfAborted()
    emit(
      sseEvent("info", labels.processing(target.id), {
        progress: { current: index + 1, total: review.targets.length },
      })
    )
    const result = await closeTarget(target)
    if (result.status === "success") totals.totalClosed++
    else if (result.status === "skipped") totals.totalSkipped++
    else totals.totalErrors++
    const level = result.status === "skipped" ? "warning" : result.status
    const message = result.reason
      ? labels.reasons[result.reason](target.id)
      : labels.closed(target.id)
    emit(sseEvent(level, message, { result }))
  }
  return totals
}

import type { OperationReview } from "@/lib/operation-review"
import { previewCloseConversations } from "@/features/conversations/lib/close-preview"
import { strings } from "@/lib/strings"
import { RETRY_ATTEMPTS, RETRY_DELAY_MS } from "@/lib/constants"
import { sanitizeExternalError } from "@/lib/errors"
import { getTwilioClient } from "@/lib/twilio-client"
import { normalizeClosePhone } from "@/features/conversations/lib/normalize-close-phone"
export { sseEvent } from "@/lib/sse-event"
import { sseEvent } from "@/lib/sse-event"
export { sleep, withRetry } from "@/lib/retry"
import { withRetry } from "@/lib/retry"

export async function closeConversations(
  participants: string[],
  client: ReturnType<typeof getTwilioClient>,
  emit: (event: string) => void,
  signal?: AbortSignal,
  review?: OperationReview
): Promise<{ totalClosed: number; totalErrors: number }> {
  if (review) {
    const current = await previewCloseConversations(
      participants,
      client,
      signal
    )
    const eligible = new Set(current.targets.map((target) => target.id))
    let totalClosed = 0
    let totalErrors = 0
    for (const target of review.targets) {
      signal?.throwIfAborted()
      try {
        if (
          !eligible.has(target.id) ||
          (await client.conversations.v1.conversations(target.id).fetch())
            .state !== "active"
        ) {
          emit(
            sseEvent("warning", strings.operationReview.skippedChanged, {
              result: { id: target.id, status: "skipped" },
            })
          )
          continue
        }
        signal?.throwIfAborted()
        await client.conversations.v1
          .conversations(target.id)
          .update({ state: "closed" })
        totalClosed++
        emit(
          sseEvent(
            "success",
            strings.conversations.close.log.closed(target.id),
            { result: { id: target.id, status: "success" } }
          )
        )
      } catch (error) {
        if (signal?.aborted) throw error
        totalErrors++
        emit(
          sseEvent("error", strings.operationReview.error, {
            result: { id: target.id, status: "error" },
          })
        )
      }
    }
    return { totalClosed, totalErrors }
  }
  let totalClosed = 0
  let totalErrors = 0

  for (let idx = 0; idx < participants.length; idx++) {
    signal?.throwIfAborted()
    const raw = participants[idx]
    const address = normalizeClosePhone(raw)
    if (address === null) {
      totalErrors++
      emit(sseEvent("error", strings.conversations.close.invalidPhone))
      continue
    }

    emit(
      sseEvent("info", strings.conversations.close.log.searching(address), {
        progress: { current: idx + 1, total: participants.length },
      })
    )

    const conversations = await withRetry(
      () =>
        client.conversations.v1.participantConversations.list({
          address,
          // Active conversations can appear after any number of closed ones.
          pageSize: 50,
        }),
      RETRY_ATTEMPTS,
      RETRY_DELAY_MS,
      strings.conversations.close.log.searchLabel(address),
      emit,
      signal
    )

    if (conversations === null) {
      totalErrors++
      continue
    }

    const active = conversations.filter((c) => c.conversationState === "active")

    if (active.length === 0) {
      emit(
        sseEvent("warning", strings.conversations.close.log.noActive(address))
      )
      continue
    }

    emit(
      sseEvent(
        "info",
        strings.conversations.close.log.found(active.length, address)
      )
    )

    for (const conv of active) {
      signal?.throwIfAborted()
      const sid = conv.conversationSid
      try {
        const resource = client.conversations.v1.conversations(sid)
        const current = await resource.fetch()
        signal?.throwIfAborted()
        if (current.state !== "active") {
          emit(sseEvent("warning", strings.operationReview.skippedChanged))
          continue
        }
        await resource.update({ state: "closed" })
        totalClosed++
        emit(sseEvent("success", strings.conversations.close.log.closed(sid)))
      } catch (error) {
        if (signal?.aborted) throw error
        totalErrors++
        emit(
          sseEvent(
            "error",
            strings.common.retry.failed(
              strings.conversations.close.log.closeLabel(sid),
              1,
              sanitizeExternalError(error)
            )
          )
        )
      }
    }
  }

  return { totalClosed, totalErrors }
}

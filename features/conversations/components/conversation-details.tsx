import { ActionBar } from "@/components/action-bar"
import { ActionButton } from "@/components/action-button"
import { CopyableSid } from "@/components/copyable-sid"
import { JsonBlock } from "@/components/json-block"
import { Button } from "@/components/ui/button"
import { CloseConversationButton } from "@/features/conversations/components/close-conversation-button"
import { ConversationStateBadge } from "@/features/conversations/components/conversation-state-badge"
import { formatConversationDate } from "@/features/conversations/lib/format-conversation-date"
import type {
  CloseConversationResult,
  ConversationData,
  Participant,
} from "@/features/conversations/types"
import { strings } from "@/lib/strings"
import Link from "next/link"

const PHONE_ADDRESS = /^(?:whatsapp:)?\+?\d{10,15}$/

// The customer is the participant bound to a messaging address; the link opens the Task search for it.
function customerAddress(participants: Participant[]): string | null {
  for (const participant of participants) {
    const address = participant.messagingBinding?.address
    if (typeof address === "string" && PHONE_ADDRESS.test(address))
      return address
  }
  return null
}

export function ConversationSummary({
  conversation,
  participants,
  environmentId,
  onRefresh,
  onUpdated,
}: {
  conversation: ConversationData
  participants: Participant[]
  environmentId: string
  onRefresh: () => void
  onUpdated: (result: CloseConversationResult) => void
}) {
  const labels = strings.conversations.consult
  const result = strings.conversations.fetch.result
  const address = customerAddress(participants)
  return (
    <section className="result-section" aria-label={labels.sidLabel}>
      <div className="result-summary">
        <div className="result-summary-main">
          <p className="text-xs text-muted-foreground">{labels.sidLabel}</p>
          <h2 className="result-title">
            <CopyableSid value={conversation.sid} />
          </h2>
        </div>
        <ActionBar className="items-start">
          <ActionButton action="refresh" onClick={onRefresh}>
            {strings.common.refresh}
          </ActionButton>
          {address && (
            <Button asChild variant="outline">
              <Link
                href={`/taskrouter/consultar-task?${new URLSearchParams({ phone: address, environmentId })}`}
              >
                {labels.searchTasksForNumber}
              </Link>
            </Button>
          )}
          <CloseConversationButton
            sid={conversation.sid}
            state={conversation.state}
            onUpdated={onUpdated}
          />
        </ActionBar>
      </div>
      <dl className="kv-list result-panel">
        <div>
          <dt>{labels.stateLabel}</dt>
          <dd>
            <ConversationStateBadge state={conversation.state} />
          </dd>
        </div>
        <div>
          <dt>{result.dateCreated}</dt>
          <dd>{formatConversationDate(conversation.dateCreated)}</dd>
        </div>
        <div>
          <dt>{result.dateUpdated}</dt>
          <dd>{formatConversationDate(conversation.dateUpdated)}</dd>
        </div>
        {conversation.messagingServiceSid && (
          <div>
            <dt>{result.messagingServiceSid}</dt>
            <dd className="is-mono">{conversation.messagingServiceSid}</dd>
          </div>
        )}
      </dl>
    </section>
  )
}

export function ConversationAttributes({
  conversation,
}: {
  conversation: ConversationData
}) {
  return (
    <section
      className="result-section"
      aria-label={strings.conversations.fetch.result.attributes}
    >
      <JsonBlock
        value={conversation.attributes}
        className="max-h-96 overflow-y-auto rounded-xl border border-border p-4 font-mono text-xs leading-relaxed"
      />
    </section>
  )
}

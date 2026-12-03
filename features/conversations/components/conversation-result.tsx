"use client"

import { Button } from "@/components/ui/button"
import type { CloseConversationResult } from "@/features/conversations/types"
import type { TwilioEnvironment } from "@/features/environments/storage"
import { invalidateCache } from "@/lib/session-cache"
import { strings } from "@/lib/strings"
import dynamic from "next/dynamic"
import { Tabs } from "radix-ui"
import * as React from "react"
import {
  ConversationAttributes,
  ConversationSummary,
} from "./conversation-details"
import {
  ConversationDetailsSkeleton,
  ConversationMessagesSkeleton,
} from "./conversation-skeletons"
import { useConversationQuery } from "./use-conversation-query"

const ConversationMessages = dynamic(
  () =>
    import("./conversation-messages").then(
      (module) => module.ConversationMessages
    ),
  {
    loading: ConversationMessagesSkeleton,
  }
)

function QueryFeedback({
  error,
  loading,
  retry,
}: {
  error: string | null
  loading: React.ReactNode
  retry: () => void
}) {
  return error ? (
    <div
      role="alert"
      className="space-y-3 rounded-lg border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive"
    >
      <p>{error}</p>
      <Button variant="outline" onClick={retry}>
        {strings.conversations.consult.retry}
      </Button>
    </div>
  ) : (
    loading
  )
}

export function ConversationResult({
  sid,
  environment,
  initialTab,
  refresh,
  onConversationUpdated,
}: {
  sid: string
  environment: TwilioEnvironment
  initialTab: "details" | "messages"
  refresh: (tab: "details" | "messages") => void
  // Lets a surrounding list mirror state changes (such as closing) made from the details.
  onConversationUpdated?: (result: CloseConversationResult) => void
}) {
  const [tab, setTab] = React.useState(initialTab)
  const [messagesRequested, setMessagesRequested] = React.useState(
    initialTab === "messages"
  )
  const {
    details,
    detailsError,
    messages,
    messagesError,
    retryDetails,
    retryMessages,
    updateConversation,
  } = useConversationQuery(sid, environment, messagesRequested)
  const labels = strings.conversations.consult

  return (
    <section className="result-stack" aria-label={labels.result}>
      {details ? (
        <ConversationSummary
          conversation={details.conversation}
          participants={details.participants}
          environmentId={environment.id}
          onRefresh={() => {
            invalidateCache("/api/conversations/")
            refresh(tab)
          }}
          onUpdated={(result) => {
            invalidateCache("/api/conversations/")
            updateConversation(result)
            onConversationUpdated?.(result)
          }}
        />
      ) : (
        <QueryFeedback
          error={detailsError}
          loading={<ConversationDetailsSkeleton />}
          retry={retryDetails}
        />
      )}
      <Tabs.Root
        value={tab}
        onValueChange={(value) => {
          const next = value === "messages" ? "messages" : "details"
          setTab(next)
          if (next === "messages") setMessagesRequested(true)
        }}
      >
        <Tabs.List aria-label={labels.tabs} className="tab-list" data-level="2">
          {(["details", "messages"] as const).map((value) => (
            <Tabs.Trigger key={value} value={value} className="tab-trigger">
              {labels[value]}
            </Tabs.Trigger>
          ))}
        </Tabs.List>
        <Tabs.Content
          value="details"
          forceMount
          className="data-[state=inactive]:hidden"
        >
          {details && (
            <ConversationAttributes conversation={details.conversation} />
          )}
        </Tabs.Content>
        <Tabs.Content
          value="messages"
          forceMount
          className="data-[state=inactive]:hidden"
        >
          {messagesRequested &&
            (messages ? (
              <ConversationMessages
                data={messages}
                participants={details?.participants ?? []}
              />
            ) : (
              <QueryFeedback
                error={messagesError}
                loading={<ConversationMessagesSkeleton />}
                retry={retryMessages}
              />
            ))}
        </Tabs.Content>
      </Tabs.Root>
    </section>
  )
}

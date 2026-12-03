"use client"
import { PageHeader } from "@/components/page-header"

import { LookupForm } from "@/components/lookup-form"
import { NoEnvironmentSelected } from "@/components/no-environment-selected"
import { RecentHistory, RecentHistoryItem } from "@/components/recent-history"
import { ResultReopenBar, ResultSheet } from "@/components/result-sheet"
import { StoredInput } from "@/components/stored-input"
import * as React from "react"

import { Button } from "@/components/ui/button"
import { useEnvironment } from "@/features/environments/context"
import type { TwilioEnvironment } from "@/features/environments/storage"
import { STORED_KEYS } from "@/lib/stored-keys"
import { strings } from "@/lib/strings"
import { ConversationResult } from "./conversation-result"
import { useConversationHistory } from "./use-conversation-history"

interface ConversationFormProps {
  initialSid?: string
  initialTab?: "details" | "messages"
  initialEnvironmentId?: string
}

function EnvironmentConversationForm({
  environment,
  initialSid = "",
  initialTab = "details",
}: ConversationFormProps & { environment: TwilioEnvironment }) {
  const normalizedInitialSid = initialSid.trim()
  const initialSidIsValid = /^CH[a-f0-9]{32}$/i.test(normalizedInitialSid)
  const [sid, setSid] = React.useState(normalizedInitialSid)
  const [query, setQuery] = React.useState<{
    sid: string
    tab: "details" | "messages"
    revision: number
  } | null>(() =>
    initialSidIsValid
      ? { sid: normalizedInitialSid, tab: initialTab, revision: 0 }
      : null
  )
  const [sheetOpen, setSheetOpen] = React.useState(!!query)
  const { history, remember, clearHistory } = useConversationHistory(
    environment.id
  )
  const valid = /^CH[a-f0-9]{32}$/i.test(sid.trim())
  function searchConversation(event: React.FormEvent) {
    event.preventDefault()
    if (!valid) return
    const submittedSid = sid.trim()
    setSheetOpen(true)
    setQuery((previous) => ({
      sid: submittedSid,
      tab: initialTab,
      revision: (previous?.revision ?? 0) + 1,
    }))
    remember(submittedSid)
  }

  function repeatSearch(historySid: string) {
    setSid(historySid)
    setSheetOpen(true)
    setQuery((previous) => ({
      sid: historySid,
      tab: initialTab,
      revision: (previous?.revision ?? 0) + 1,
    }))
    remember(historySid)
  }

  return (
    <>
      <LookupForm
        onSubmit={searchConversation}
        label={strings.conversations.history.sidLabel}
        htmlFor="conversation-sid"
        submit={
          <Button type="submit" data-action="search" disabled={!valid}>
            {strings.common.search}
          </Button>
        }
        hint={
          sid.trim() &&
          !valid && (
            <p
              id="conversation-sid-feedback"
              className="helper-text text-destructive"
            >
              {strings.conversations.history.sidInvalid}
            </p>
          )
        }
      >
        <StoredInput
          id="conversation-sid"
          aria-describedby={
            sid.trim() && !valid ? "conversation-sid-feedback" : undefined
          }
          aria-invalid={!!sid.trim() && !valid}
          storageKey={STORED_KEYS.conversationSids}
          environmentId={environment.id}
          value={sid}
          onChange={setSid}
          placeholder={strings.conversations.history.sidPlaceholder}
          containerClassName="min-w-0 flex-1"
        />
      </LookupForm>
      {query && (
        <>
          <ResultReopenBar
            visible={!sheetOpen}
            onReopen={() => setSheetOpen(true)}
          />
          <ResultSheet
            open={sheetOpen}
            onOpenChange={setSheetOpen}
            description={query.sid}
          >
            <ConversationResult
              key={`${query.sid}:${query.revision}`}
              sid={query.sid}
              environment={environment}
              initialTab={query.tab}
              refresh={(tab) =>
                setQuery({ ...query, tab, revision: query.revision + 1 })
              }
            />
          </ResultSheet>
        </>
      )}
      {history.length > 0 && (
        <RecentHistory onClear={clearHistory}>
          {history.map((entry) => (
            <RecentHistoryItem
              key={entry.sid}
              title={entry.sid}
              date={new Date(entry.timestamp).toLocaleString("pt-BR")}
              onSelect={() => repeatSearch(entry.sid)}
              ariaLabel={strings.common.recentHistory.reuse}
            />
          ))}
        </RecentHistory>
      )}
    </>
  )
}

export function ConversationForm(props: ConversationFormProps) {
  const { activeEnvironment } = useEnvironment()
  const contextMismatch =
    !!props.initialEnvironmentId &&
    props.initialEnvironmentId !== activeEnvironment?.id
  const labels = strings.conversations.consult
  return (
    <div className="workspace-page">
      <PageHeader title={labels.title} description={labels.subtitle} />
      {contextMismatch && activeEnvironment && (
        <p role="status" className="mb-5 text-sm text-muted-foreground">
          {strings.common.contextEnvironmentMismatch}
        </p>
      )}
      {activeEnvironment ? (
        <EnvironmentConversationForm
          key={activeEnvironment.id}
          {...props}
          initialSid={contextMismatch ? "" : props.initialSid}
          environment={activeEnvironment}
        />
      ) : (
        <NoEnvironmentSelected className="mb-0" />
      )}
    </div>
  )
}

"use client"
import { LookupForm } from "@/components/lookup-form"
import { useBrowserState } from "@/components/use-browser-state"

import { PageHeader } from "@/components/page-header"

import { ActionButton } from "@/components/action-button"

import { NoEnvironmentSelected } from "@/components/no-environment-selected"
import { FileSearch2, Loader2 } from "lucide-react"
import Link from "next/link"
import * as React from "react"

import { ContactInput } from "@/components/contact-input"
import { ResultReopenBar, ResultSheet } from "@/components/result-sheet"
import { RecentHistory, RecentHistoryItem } from "@/components/recent-history"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { FetchByParticipantResultsSkeleton } from "@/features/conversations/components/fetch-by-participant-skeleton"
import { useParticipantSearch } from "@/features/conversations/components/use-participant-search"
import { useEnvironment } from "@/features/environments/context"
import { MAX_HISTORY } from "@/lib/constants"
import {
  clearHistory as clearStoredHistory,
  environmentHistoryKey,
  pushHistory,
  readHistory,
} from "@/lib/operation-history"
import { strings } from "@/lib/strings"
import { CloseConversationButton } from "@/features/conversations/components/close-conversation-button"

type StateFilter = "all" | "active" | "inactive" | "closed"

interface HistoryEntry {
  ts: number
  phone: string
  stateFilter: StateFilter
  count: number
}

const HISTORY_KEY = "switchboard:fetch-by-participant-history"
const PHONE_RE = /^\d{10,11}$/

function fmtTs(ts: number) {
  return new Date(ts).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  })
}

function formatDate(d: Date | null | string): string {
  if (!d) return strings.common.notAvailable
  const date = typeof d === "string" ? new Date(d) : d
  return date.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })
}

type StateVariant = "success" | "warning" | "secondary" | "outline"

function stateVariant(state: string): StateVariant {
  if (state === "active") return "success"
  if (state === "inactive") return "warning"
  if (state === "closed") return "secondary"
  return "outline"
}

const STATE_OPTIONS: { value: StateFilter; label: string }[] = [
  {
    value: "all",
    label: strings.conversations.fetchByParticipant.stateOptions.all,
  },
  {
    value: "active",
    label: strings.conversations.fetchByParticipant.stateOptions.active,
  },
  {
    value: "inactive",
    label: strings.conversations.fetchByParticipant.stateOptions.inactive,
  },
  {
    value: "closed",
    label: strings.conversations.fetchByParticipant.stateOptions.closed,
  },
]

export function FetchByParticipantForm() {
  const { activeEnvironment } = useEnvironment()
  return <ParticipantSearchForm key={activeEnvironment?.id ?? ""} />
}

function ParticipantSearchForm() {
  const { activeEnvironment } = useEnvironment()
  const historyKey = activeEnvironment
    ? environmentHistoryKey(HISTORY_KEY, activeEnvironment.id)
    : ""
  const [phone, setPhone] = React.useState("")
  const [phoneError, setPhoneError] = React.useState<string | null>(null)
  const [stateFilter, setStateFilter] = React.useState<StateFilter>("all")
  const {
    results,
    loading,
    error,
    pages,
    cancelled,
    search,
    cancel,
    updateConversation,
  } = useParticipantSearch(activeEnvironment)
  const [visibleCount, setVisibleCount] = React.useState(20)
  const [sheetOpen, setSheetOpen] = React.useState(false)
  const [searchedPhone, setSearchedPhone] = React.useState("")
  const [history, setHistory] = useBrowserState<HistoryEntry[]>(
    () => (historyKey ? readHistory<HistoryEntry>(historyKey) : []),
    [],
    historyKey
  )

  const canSubmit = phone.trim().length > 0 && !loading && !!activeEnvironment

  async function runSearch(
    requestedPhone = phone.trim(),
    requestedStateFilter = stateFilter
  ) {
    if (loading || !activeEnvironment || !PHONE_RE.test(requestedPhone)) return
    setVisibleCount(20)
    setSearchedPhone(requestedPhone)
    setSheetOpen(true)
    const conversations = await search(requestedPhone)
    if (!conversations) return
    const entry: HistoryEntry = {
      ts: Date.now(),
      phone: requestedPhone,
      stateFilter: requestedStateFilter,
      count: conversations.length,
    }
    pushHistory(historyKey, entry)
    setHistory((prev) => [entry, ...prev].slice(0, MAX_HISTORY))
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!canSubmit) return
    if (!PHONE_RE.test(phone.trim())) {
      setPhoneError(strings.conversations.fetchByParticipant.invalidPhone)
      return
    }
    setPhoneError(null)
    void runSearch()
  }

  function clearHistory() {
    if (historyKey) clearStoredHistory(historyKey)
    setHistory([])
  }

  const filteredResults =
    results === null
      ? null
      : stateFilter === "all"
        ? results
        : results.filter((pc) => pc.conversationState === stateFilter)
  const displayedCount = Math.max(
    visibleCount,
    filteredResults?.filter(
      (conversation) => conversation.conversationState === "active"
    ).length ?? 0
  )
  const loadMoreButton =
    filteredResults && filteredResults.length > displayedCount ? (
      <div className="flex justify-center py-3">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setVisibleCount(displayedCount + 20)}
        >
          {strings.conversations.fetchByParticipant.results.loadMore}
        </Button>
      </div>
    ) : null

  return (
    <div className="workspace-page">
      <PageHeader
        title={strings.conversations.fetchByParticipant.title}
        description={strings.conversations.fetchByParticipant.subtitle}
      />

      {/* No environment warning */}
      {!activeEnvironment && <NoEnvironmentSelected />}

      {/* Form */}
      <LookupForm
        onSubmit={handleSubmit}
        label={strings.conversations.fetchByParticipant.phoneLabel}
        htmlFor="phone"
        submit={
          <ActionButton
            action="search"
            aria-busy={loading}
            type="submit"
            disabled={!canSubmit}
          >
            {loading && (
              <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
            )}
            {strings.common.search}
          </ActionButton>
        }
        hint={
          phoneError && (
            <p
              id="participant-phone-error"
              className="helper-text text-destructive"
            >
              {phoneError}
            </p>
          )
        }
        extra={
          <div className="lookup-filter">
            <span id="state-filter-label" className="lookup-label">
              {strings.conversations.fetchByParticipant.filterLabel}
            </span>
            <div
              role="group"
              aria-labelledby="state-filter-label"
              className="pill-group"
            >
              {STATE_OPTIONS.map((opt) => (
                <button
                  aria-pressed={stateFilter === opt.value}
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    setStateFilter(opt.value)
                    setVisibleCount(20)
                  }}
                  disabled={loading}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        }
      >
        <ContactInput
          id="phone"
          aria-describedby={phoneError ? "participant-phone-error" : undefined}
          aria-invalid={!!phoneError}
          value={phone}
          onChange={(v) => {
            setPhone(v)
            if (phoneError) setPhoneError(null)
          }}
          placeholder={strings.common.placeholders.localPhone}
          disabled={loading}
          prefix="whatsapp:+55"
          containerClassName="min-w-0 flex-1"
          className="search-control pl-[7.5rem]"
        />
      </LookupForm>

      <ResultReopenBar
        visible={!sheetOpen && (loading || results !== null || !!error)}
        onReopen={() => setSheetOpen(true)}
      />
      <ResultSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        description={searchedPhone}
      >
        {/* Error */}
        {error && (
          <div
            role="alert"
            className="rounded-lg border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive"
          >
            {error}
          </div>
        )}

        {loading && (
          <div className="space-y-3">
            <p role="status" className="text-sm text-muted-foreground">
              {strings.conversations.fetchByParticipant.progress(
                pages,
                results?.length ?? 0
              )}
            </p>
            <Button type="button" variant="outline" onClick={cancel}>
              {strings.common.cancel}
            </Button>
          </div>
        )}
        {cancelled && (
          <p role="status" className="text-sm text-muted-foreground">
            {strings.conversations.fetchByParticipant.cancelled}
          </p>
        )}
        {loading && results === null && (
          <FetchByParticipantResultsSkeleton announce={false} />
        )}

        {/* Results */}
        {filteredResults !== null &&
          !(loading && filteredResults.length === 0) && (
            <div className="w-full">
              {filteredResults.length === 0 ? (
                <div>
                  <p className="text-sm text-muted-foreground">
                    {results?.length === 0
                      ? strings.conversations.fetchByParticipant.results.none
                      : strings.conversations.fetchByParticipant.results.noneFiltered(
                          stateFilter
                        )}
                  </p>
                  {loadMoreButton}
                </div>
              ) : (
                <div className="space-y-2">
                  <p className="text-xs text-muted-foreground">
                    {strings.conversations.fetchByParticipant.results.count(
                      filteredResults.length
                    )}
                    {stateFilter !== "all" &&
                      results &&
                      results.length !== filteredResults.length && (
                        <>
                          {strings.conversations.fetchByParticipant.results.totalSuffix(
                            results.length
                          )}
                        </>
                      )}
                  </p>
                  <div className="max-h-[420px] overflow-y-auto pr-1">
                    <ul className="space-y-2">
                      {filteredResults.slice(0, displayedCount).map((pc) => (
                        <li
                          key={pc.conversationSid}
                          className="rounded-lg border border-border bg-card px-4 py-3"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <h2 className="text-sm font-semibold break-all text-foreground">
                                {pc.conversationSid}
                              </h2>
                              {pc.conversationFriendlyName && (
                                <p className="mt-0.5 text-sm font-medium">
                                  {pc.conversationFriendlyName}
                                </p>
                              )}
                            </div>
                            <Badge variant={stateVariant(pc.conversationState)}>
                              {pc.conversationState}
                            </Badge>
                          </div>
                          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                            <span>
                              {
                                strings.conversations.fetchByParticipant.results
                                  .dateCreated
                              }{" "}
                              {formatDate(pc.conversationDateCreated)}
                            </span>
                            <span>
                              {
                                strings.conversations.fetchByParticipant.results
                                  .dateUpdated
                              }{" "}
                              {formatDate(pc.conversationDateUpdated)}
                            </span>
                          </div>
                          {pc.participantIdentity && (
                            <p className="mt-1 text-xs text-muted-foreground">
                              {
                                strings.conversations.fetchByParticipant.results
                                  .identity
                              }{" "}
                              <span className="font-mono break-all">
                                {pc.participantIdentity}
                              </span>
                            </p>
                          )}
                          <div className="mt-3 flex flex-wrap items-center gap-2">
                            <Button asChild variant="outline" size="xs">
                              <Link
                                href={{
                                  pathname: "/conversations/consultar-conversation",
                                  query: {
                                    sid: pc.conversationSid,
                                    tab: "details",
                                    environmentId: activeEnvironment?.id,
                                  },
                                }}
                              >
                                <FileSearch2 />
                                {
                                  strings.conversations.fetchByParticipant
                                    .results.consultConversation
                                }
                              </Link>
                            </Button>
                            <CloseConversationButton
                              sid={pc.conversationSid}
                              state={pc.conversationState}
                              disabled={loading}
                              onUpdated={updateConversation}
                            />
                          </div>
                        </li>
                      ))}
                    </ul>
                    {loadMoreButton}
                  </div>
                </div>
              )}
            </div>
          )}
      </ResultSheet>

      {/* History */}
      {history.length > 0 && (
        <RecentHistory onClear={clearHistory}>
          {history.map((h, i) => (
            <RecentHistoryItem
              key={i}
              title={h.phone}
              date={fmtTs(h.ts)}
              detail={[
                h.stateFilter !== "all" ? h.stateFilter : null,
                strings.conversations.fetchByParticipant.history.item(h.count),
              ]
                .filter(Boolean)
                .join(" · ")}
              onSelect={() => {
                setPhone(h.phone)
                setStateFilter(h.stateFilter)
                void runSearch(h.phone, h.stateFilter)
              }}
              ariaLabel={strings.common.recentHistory.reuse}
            />
          ))}
        </RecentHistory>
      )}
    </div>
  )
}
